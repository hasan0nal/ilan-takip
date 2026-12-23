# -*- coding: utf-8 -*-
"""Resmî Gazete sitesini okur: günlük sayılar, mükerrerler, ilan metinleri."""
import datetime as dt
import html
import http.client
import json
import os
import re
import threading
import time
import traceback
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import parse_qs, quote, urljoin, urlparse
from urllib.request import getproxies

try:
    import pypdfium2 as pdfium
except ImportError:  # Baslat.bat bunu kurar
    pdfium = None

import ocr

SITE = "www.resmigazete.gov.tr"
KLASOR = os.path.dirname(os.path.abspath(__file__))
VERI = os.path.join(KLASOR, "veri")
ONBELLEK = os.path.join(VERI, "onbellek2")
HATA_DOSYA = os.path.join(VERI, "hata.txt")
TARAYICI_KIMLIK = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) RGTakip/2.0"
BOLUMLER = {"yargi": "Yargı İlânları", "ihale": "Artırma, Eksiltme ve İhale İlânları",
            "cesitli": "Çeşitli İlânlar", "mevzuat": "Mevzuat (yönetmelik, karar, tebliğ)"}
ISCI = 4  # aynı anda indirilen metin sayısı
PDF_KILIT = threading.Lock()  # pdfium aynı anda tek iş yapabilir; kilitsiz program çökebilir


# ---------------------------------------------------------------- dosyalar

def json_oku(yol, varsayilan):
    try:
        with open(yol, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return varsayilan


def json_yaz(yol, veri):
    os.makedirs(os.path.dirname(yol), exist_ok=True)
    gecici = yol + ".tmp"
    with open(gecici, "w", encoding="utf-8") as f:
        json.dump(veri, f, ensure_ascii=False)
    os.replace(gecici, yol)


def hata_yaz(nerede):
    """Ayrıntılı hatayı veri/hata.txt dosyasına ekler (sorun olursa bakmak için)."""
    try:
        os.makedirs(VERI, exist_ok=True)
        with open(HATA_DOSYA, "a", encoding="utf-8") as f:
            f.write("%s  %s\n%s\n" % (dt.datetime.now().isoformat(" ", "seconds"), nerede, traceback.format_exc()))
    except OSError:
        pass


# ---------------------------------------------------------------- internet

_yerel = threading.local()


def _baglan():
    """Siteye bağlantı. Her iş parçacığı kendininkini açık tutar: site çok sayıda yeni bağlantıya yanıt vermiyor."""
    vekil = getproxies().get("https")
    if vekil:
        v = urlparse(vekil)
        b = http.client.HTTPSConnection(v.hostname, v.port, timeout=25)
        b.set_tunnel(SITE, 443)
    else:
        b = http.client.HTTPSConnection(SITE, timeout=25)
    return b


def _bir_kere(url):
    for _ in range(4):  # yönlendirmeler
        p = urlparse(url)
        if p.scheme != "https" or p.hostname != SITE:
            raise ValueError("İzin verilmeyen adres: " + url)
        if getattr(_yerel, "b", None) is None:
            _yerel.b = _baglan()
        yol = quote(p.path or "/", safe="/%") + ("?" + p.query if p.query else "")
        _yerel.b.request("GET", yol, headers={"User-Agent": TARAYICI_KIMLIK, "Connection": "keep-alive"})
        yanit = _yerel.b.getresponse()
        veri = yanit.read()
        if yanit.status in (301, 302, 303, 307, 308):
            url = urljoin(url, yanit.getheader("Location") or "")
            continue
        if yanit.status != 200:
            raise OSError("HTTP %d" % yanit.status)
        return veri
    raise OSError("çok fazla yönlendirme")


def indir(url):
    """Yalnızca Resmî Gazete sitesinden, https ile indirir."""
    for deneme in range(4):
        try:
            return _bir_kere(url)
        except ValueError:
            raise
        except Exception:  # ağ hatası: bağlantıyı kapat, bekle, yeniden dene
            if getattr(_yerel, "b", None) is not None:
                _yerel.b.close()
            _yerel.b = None
            if deneme == 3:
                raise
            time.sleep(2 * (deneme + 1))


# ---------------------------------------------------------------- metin

def etiket_sil(s):
    s = re.sub(r"(?is)<(script|style|xml)\b.*?</\1>", " ", s)
    s = re.sub(r"(?s)<!--.*?-->", " ", s)
    s = re.sub(r"(?s)<[^>]+>", " ", s)
    s = html.unescape(s).replace(" ", " ")
    return re.sub(r"\s+", " ", s).strip()


def satirlari_temizle(metin):
    satirlar = [re.sub(r"[ \t ]+", " ", x).strip() for x in metin.replace("\r", "").split("\n")]
    return "\n".join(x for x in satirlar if x)


def resim_payi(sayfa):
    """Sayfanın ne kadarını resimler kaplıyor (0-1)."""
    try:
        en, boy = sayfa.get_size()
        alan = 0.0
        for o in sayfa.get_objects(max_depth=3):
            if o.type == 3:
                sol, alt, sag, ust = o.get_bounds() if hasattr(o, "get_bounds") else o.get_pos()
                alan += max(0, sag - sol) * max(0, ust - alt)
        return min(1.0, alan / max(1.0, en * boy))
    except Exception:
        return 0.0


def pdf_metni(veri):
    """PDF'in yazısını çıkarır; görüntü olan sayfaları Tesseract ile okur.
    (metin, okunamayan görüntü sayfası sayısı, yazı tanımayla okunan sayfa sayısı) döndürür."""
    if pdfium is None:
        raise RuntimeError("pypdfium2 kurulu değil. pip install pypdfium2")
    parcalar, okunmayan, okunan = [], 0, 0
    with PDF_KILIT:
        belge = pdfium.PdfDocument(veri)
        sayfa_sayisi = len(belge)
    try:
        for i in range(sayfa_sayisi):
            resim = None
            with PDF_KILIT:
                sayfa = belge[i]
                ts = sayfa.get_textpage()
                yazi = ts.get_text_range()
                ts.close()
                # az yazı + büyük resim (ya da hiç yazı yok) = taranmış sayfa
                uzunluk = len(yazi.strip())
                pay = resim_payi(sayfa) if uzunluk < 1200 else 0
                gorsel = pay > 0.15 or (uzunluk < 200 and pay > 0.02)
                gorsel = gorsel or (uzunluk < 5 and any(True for _ in sayfa.get_objects(max_depth=1)))
                if gorsel and ocr.durum()["hazir"]:
                    en, boy = sayfa.get_size()
                    olcek = min(300 / 72, (ocr.en_buyuk() - 10) / max(en, boy, 1))
                    resim = sayfa.render(scale=olcek, prefer_bgrx=True)
                    resim = (bytes(resim.buffer), resim.width, resim.height, resim.stride)
                sayfa.close()
            if resim:
                try:
                    ek = ocr.oku(*resim)
                    okunan += 1
                    yazi = yazi + "\n" + ek
                except Exception:
                    hata_yaz("yazı tanıma")
                    okunmayan += 1
            elif gorsel:
                okunmayan += 1
            parcalar.append(yazi)
    finally:
        with PDF_KILIT:
            belge.close()
    metin = satirlari_temizle("\n".join(parcalar).replace("\ufffe", "-").replace("\u00ad", ""))
    # satır sonunda bölünmüş kelimeleri birleştir: "görev-\nlisi" -> "görevlisi"
    metin = re.sub(r"(?<=[a-zçğıöşü])-\n(?=[a-zçğıöşü])", "", metin)
    return metin, okunmayan, okunan


_CEVIR = str.maketrans({"İ": "i", "I": "i", "ı": "i", "Ş": "s", "ş": "s", "Ğ": "g", "ğ": "g", "Ç": "c", "ç": "c",
                        "Ö": "o", "ö": "o", "Ü": "u", "ü": "u", "Â": "a", "â": "a", "Î": "i", "î": "i", "Û": "u",
                        "û": "u", "\n": " ", "\t": " ", "\u00a0": " ", "’": "'", "‘": "'", "“": '"', "”": '"'})


def norm(s):
    """Küçük harfe çevirir ve Türkçe harfleri sadeleştirir (ş -> s). Uzunluk değişmez."""
    s = (s or "").translate(_CEVIR)
    return "".join(c.lower() if len(c.lower()) == 1 else c for c in s)


def buyuk_harfli(satir):
    harfler = [c for c in satir if c.isalpha()]
    return len(harfler) >= 4 and not any(c.islower() for c in harfler)


def basliktan_cikar(metin):
    """Listede başlığı olmayan ilanlar için: kurum satırından sonraki büyük harfli satırlar."""
    satirlar = metin.split("\n")
    i = 0
    for k, s in enumerate(satirlar[:14]):
        if s.endswith(":"):
            i = k + 1
            break
    secilen = []
    for s in satirlar[i:i + 5]:
        if re.search(r"\d{1,2}\.\d{1,2}\.\d{4}", s) or (len(s) < 32 and re.search("[“”]", s)):  # sayfa üstüne basılmış tarih/isim
            continue
        if buyuk_harfli(s):
            secilen.append(s)
        else:
            break
    return " ".join(secilen)[:240]


# ---------------------------------------------------------------- günlük sayı

def gun_dosyasi(tarih):
    return os.path.join(ONBELLEK, tarih.strftime("%Y%m%d") + ".json")


def bolum_kodu(etiket):
    e = norm(etiket)
    if "yargi" in e:
        return "yargi"
    if "ihale" in e or "artirma" in e:
        return "ihale"
    if "merkez bankas" in e or "doviz kur" in e:
        return None  # günlük kur tablosu, ilan değil
    return "cesitli"  # tanınmayan yeni bir bölüm çıkarsa atlanmasın


def ilan_listesi_oku(url):
    """Bir ilan bölümü sayfasındaki ilanları (kurum, başlık, adres) çıkarır."""
    ham = indir(url)
    m = re.search(rb"charset=([\w-]+)", ham[:3000])
    kod = m.group(1).decode("ascii", "replace") if m else "windows-1254"
    try:
        sayfa = ham.decode(kod, "replace")
    except LookupError:
        sayfa = ham.decode("windows-1254", "replace")
    govde = sayfa[sayfa.find("<body"):] if "<body" in sayfa else sayfa
    # ilk iki tablo satırı tarih / sayı / bölüm adıdır
    satir_baslari = [x.start() for x in re.finditer(r"(?i)<tr\b", govde)]
    ilk_ilan = re.search(r'(?i)href="[^"]+\.(?:pdf|htm)"', govde)
    if len(satir_baslari) >= 3 and ilk_ilan and satir_baslari[2] < ilk_ilan.start():
        govde = govde[satir_baslari[2]:]
    ilanlar, bekleyen = [], []
    for p in re.finditer(r"(?is)<p\b.*?</p>", govde):
        blok = p.group(0)
        yazi = etiket_sil(blok)
        baglar = [h for h in re.findall(r'(?i)href="([^"#]+\.(?:pdf|htm|html))"', blok) if "_dosyalar" not in h]
        if baglar:
            ilanlar.append({"kurum": yazi.rstrip(": ").strip(), "baslik": " ".join(bekleyen)[:240],
                            "url": urljoin(url, baglar[0]), "metin": None, "taranmis": False})
            bekleyen = []
        elif yazi:
            bekleyen.append(yazi)
    return ilanlar


def gunu_oku(tarih, bugun):
    """Bir günün içindekiler sayfasını okur. Sayı yoksa {'yok': True} döner."""
    yol = gun_dosyasi(tarih)
    kayit = json_oku(yol, None)
    if kayit is not None:
        return kayit
    sayfa = indir("https://%s/%s" % (SITE, tarih.strftime("%d.%m.%Y"))).decode("utf-8", "replace")
    damga = tarih.strftime("%Y%m%d")
    a = sayfa.find('id="html-content"')
    b = sayfa.find('id="filter-content"', a)
    icerik = sayfa[a:b] if a >= 0 and b > a else ""
    if damga not in icerik:
        # o tarihte sayı yok (site başka günün sayfasını gösteriyor)
        kayit = {"yok": True}
        if tarih < bugun:
            json_yaz(yol, kayit)
        return kayit
    sayi = ""
    m = re.search(r'id="spanGazeteTarih"[^>]*>([^<]*)', sayfa)
    if m:
        m2 = re.search(r"(\d{4,6})\s*Say", html.unescape(m.group(1)))
        sayi = m2.group(1) if m2 else ""
    kayit = {"tarih": tarih.isoformat(), "sayi": sayi, "ilanlar": []}
    icindekileri_ekle(kayit, icerik, damga, "")
    json_yaz(yol, kayit)
    return kayit


def icindekileri_ekle(kayit, icerik, damga, ek):
    """İçindekiler bölümündeki mevzuat ve ilanları kayda ekler. ek: 'Mükerrer' gibi."""
    ust = alt = ""
    bolum_sayfalari = []
    kalip = (r'(?is)<div class="card-title html-title"[^>]*>(.*?)</div>'
             r'|<div class="html-subtitle"[^>]*>(.*?)</div>'
             r'|<div class="fihrist-item[^"]*">\s*<a href="([^"]+)"[^>]*>(.*?)</a>')
    for m in re.finditer(kalip, icerik):
        if m.group(1) is not None:
            ust, alt = etiket_sil(m.group(1)), ""
        elif m.group(2) is not None:
            alt = etiket_sil(m.group(2))
        else:
            adres = urljoin("https://%s/" % SITE, html.unescape(m.group(3)))
            etiket = etiket_sil(m.group(4))
            if urlparse(adres).hostname != SITE or damga not in adres:
                continue
            if "/ilanlar/" in adres:
                kod = bolum_kodu(etiket)
                if kod:
                    bolum_sayfalari.append((kod, adres))
            else:
                kurum = " · ".join(x for x in (ek, baslik_yaz(ust), baslik_yaz(alt)) if x)
                kayit["ilanlar"].append({"kurum": kurum, "baslik": etiket.lstrip("–- ").strip(), "url": adres,
                                         "metin": None, "bolum": "mevzuat"})
    for kod, adres in bolum_sayfalari:
        for ilan in ilan_listesi_oku(adres):
            ilan["bolum"] = kod
            if ek:
                ilan["kurum"] += " (%s)" % ek
            kayit["ilanlar"].append(ilan)


def baslik_yaz(s):
    return " ".join(k[:1] + k[1:].replace("I", "ı").replace("İ", "i").lower() for k in s.split())


def mukerrerleri_oku(ilk, son):
    """[ilk, son] arasındaki mükerrer (ek) sayıları okur. Site her sayfada bir öncekine bağlantı verir."""
    def baglar(sayfa):
        for h in re.findall(r'href="(/fihrist\?[^"]*mukerrer=[^"]*)"', sayfa):
            q = parse_qs(urlparse(html.unescape(h)).query)
            try:
                yield dt.date.fromisoformat(q["tarih"][0]), int(q["mukerrer"][0])
            except (KeyError, ValueError):
                pass

    cikti, bakilan = [], set()
    kuyruk = list(baglar(indir("https://%s/" % SITE).decode("utf-8", "replace")))
    while kuyruk and len(bakilan) < 40:
        tarih, no = kuyruk.pop(0)
        if (tarih, no) in bakilan or tarih < ilk:
            continue
        bakilan.add((tarih, no))
        damga = "%sM%d" % (tarih.strftime("%Y%m%d"), no)
        yol = os.path.join(ONBELLEK, damga + ".json")
        kayit = json_oku(yol, None)
        if kayit is None:
            sayfa = indir("https://%s/fihrist?tarih=%s&mukerrer=%d" % (SITE, tarih.isoformat(), no)).decode("utf-8", "replace")
            a = sayfa.find('id="html-content"')
            icerik = sayfa[a:sayfa.find('id="filter-content"', a)] if a >= 0 else ""
            if damga not in icerik:
                continue
            kayit = {"tarih": tarih.isoformat(), "sayi": "", "ilanlar": [], "dosya": yol,
                     "onceki": [[t.isoformat(), n] for t, n in baglar(sayfa)]}
            icindekileri_ekle(kayit, icerik, damga, "Mükerrer sayı" if no == 1 else "%d. mükerrer sayı" % no)
            json_yaz(yol, kayit)
        kayit["dosya"] = yol
        kuyruk += [(dt.date.fromisoformat(t), n) for t, n in kayit["onceki"]]
        if tarih <= son:
            cikti.append(kayit)
    return cikti


def ilan_metni_getir(ilan):
    try:
        ham = indir(ilan["url"])
        if ham[:5] == b"%PDF-" or ilan["url"].lower().endswith(".pdf"):
            metin, okunmayan, okunan = pdf_metni(ham)
        else:
            m = re.search(rb"charset=([\w-]+)", ham[:3000])
            try:
                yazi = ham.decode(m.group(1).decode("ascii") if m else "windows-1254", "replace")
            except LookupError:
                yazi = ham.decode("windows-1254", "replace")
            yazi = re.sub(r"(?is)<(script|style|xml|head)\b.*?</\1>|<!--.*?-->", " ", yazi)
            yazi = re.sub(r"\s+", " ", yazi)
            yazi = re.sub(r"(?i)</p>|<br\s*/?>|</tr>", "\n", yazi)
            metin, okunmayan, okunan = satirlari_temizle(html.unescape(re.sub(r"<[^>]+>", " ", yazi))), 0, 0
        ilan.update(metin=metin, okunmayan=okunmayan, ocr=okunan, sv=2)
        ilan.pop("hata", None)
        if not ilan.get("baslik"):
            ilan["baslik"] = basliktan_cikar(metin)
    except Exception as e:
        ilan["hata"] = str(e)[:200] or type(e).__name__
        hata_yaz(ilan["url"])


def metinleri_tamamla(yol, kayit, bolumler, ilerleme):
    ocr_var = ocr.durum()["hazir"]
    eksik = [i for i in kayit["ilanlar"] if i["bolum"] in bolumler
             and (i.get("metin") is None or (i.get("okunmayan") and ocr_var)
                  # önceki sürüm küçük resimli ilanları boş sanıyordu: kısa kalanlara bir kez daha bak
                  or (len(i["metin"]) < 200 and i.get("sv") != 2))]
    if not eksik:
        return
    yapilan = [0]
    kilit = threading.Lock()

    def calis(ilan):
        ilan_metni_getir(ilan)
        with kilit:
            yapilan[0] += 1
            ilerleme(yapilan[0], len(eksik))

    with ThreadPoolExecutor(max_workers=ISCI) as havuz:
        list(havuz.map(calis, eksik))
    json_yaz(yol, kayit)
