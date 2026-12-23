# -*- coding: utf-8 -*-
"""Resmî Gazete'nin son günlerini okur, şifreleyip site/veri klasörüne yazar.
GitHub Actions günde iki kez çalıştırır. Şifre: SAYFA_SIFRESI ortam değişkeni."""
import base64
import collections
import datetime as dt
import glob
import gzip
import hashlib
import json
import os
import re
import shutil
import sys
import time

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

import ocr
import okuyucu as o

SITE_VERI = os.path.join(o.KLASOR, "site", "veri")
DIZIN = os.path.join(SITE_VERI, "dizin.json")
TUR = 600000  # PBKDF2 tur sayısı
TEKRAR, BEKLE, SURE = 6, 60, 60 * 60  # en çok tur, turlar arası saniye, yeniden deneme için üst süre


def anahtar_uret(sifre, tuz):
    return hashlib.pbkdf2_hmac("sha256", sifre.encode("utf-8"), tuz, TUR, 32)


def sifrele(aes, ad, nesne):
    acik = gzip.compress(json.dumps(nesne, ensure_ascii=False, sort_keys=True).encode("utf-8"), 9, mtime=0)
    iv = os.urandom(12)
    return iv + aes.encrypt(iv, acik, ad.encode())


def coz(aes, ad, veri):
    return json.loads(gzip.decompress(aes.decrypt(veri[:12], veri[12:], ad.encode())))


def kalite_yaz(kayitlar):
    """Görüntüden okunan ilanlardaki kelimelerin ne kadarı, düz yazı ilanlarda da geçen gerçek kelimeler?"""
    def kelimeler(x):
        return [k for k in re.findall(r"[^\W\d_]{4,}", o.norm(x.get("metin") or ""))]
    ilanlar = [x for k in kayitlar for x in k.get("ilanlar", [])]
    sozluk = {k[:6] for x in ilanlar if not x.get("ocr") for k in kelimeler(x)}
    puanlar = []
    for x in ilanlar:
        if x.get("ocr"):
            k = kelimeler(x)
            puanlar.append((round(100 * sum(1 for w in k if w[:6] in sozluk) / len(k)) if k else 0, len(k), x["url"]))
    if puanlar:
        puanlar.sort()
        print("Görüntü okuma kalitesi: ortanca %%%d (%d ilan). En düşükler:" % (puanlar[len(puanlar) // 2][0], len(puanlar)))
        for p, n, u in puanlar[:12]:
            print("  %%%d  %d kelime  %s" % (p, n, u))


def main():
    sifre = os.environ.get("SAYFA_SIFRESI", "").strip()
    if len(sifre) < 10:
        sys.exit("SAYFA_SIFRESI yok ya da çok kısa. GitHub'da Settings > Secrets and variables > Actions "
                 "bölümünden en az 10 karakterlik bir şifre ekle.")
    gun = int(os.environ.get("GUN") or 7)  # her seferinde bakılan gün
    sakla = max(gun, 30)  # taranmış günler bu kadar süre sayfada kalır
    os.makedirs(SITE_VERI, exist_ok=True)
    shutil.rmtree(o.ONBELLEK, ignore_errors=True)
    os.makedirs(o.ONBELLEK)

    # önceki taramaları aç; şifre değiştiyse baştan başla
    dizin = o.json_oku(DIZIN, {})
    tuz = base64.b64decode(dizin["tuz"]) if dizin.get("tuz") else os.urandom(16)
    aes, eski = AESGCM(anahtar_uret(sifre, tuz)), {}
    try:
        for d in dizin.get("dosyalar", []):
            with open(os.path.join(SITE_VERI, d["ad"] + ".bin"), "rb") as f:
                eski[d["ad"]] = coz(aes, d["ad"], f.read())
    except (InvalidTag, OSError, ValueError):
        print("Önceki veri bu şifreyle açılamadı; baştan taranıyor.")
        tuz, eski = os.urandom(16), {}
        aes = AESGCM(anahtar_uret(sifre, tuz))
    for ad, kayit in eski.items():
        o.json_yaz(os.path.join(o.ONBELLEK, ad + ".json"), kayit)

    # Türkiye saatiyle bugün
    bugun = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=3)).date()
    ilk = bugun - dt.timedelta(days=gun - 1)
    en_eski = bugun - dt.timedelta(days=sakla - 1)
    print("Yazı tanıma:", ocr.durum(), flush=True)
    bas = time.monotonic()
    bekleyen = [bugun - dt.timedelta(days=i) for i in range(gun)] + ["mükerrer"]
    okunan, sorun = set(), []
    # Site zaman zaman yanıt vermiyor: eksik kalanlar aralıklarla ve daha yavaş yeniden denenir
    for tur in range(1, TEKRAR + 1):
        if tur > 1:
            if time.monotonic() - bas > SURE:
                print("Süre doldu; kalanlar bir sonraki taramada denenir.", flush=True)
                break
            print("--- %d. tur: %s" % (tur, ", ".join(map(str, bekleyen))), flush=True)
            time.sleep(BEKLE)
            o.ISCI = 2
        kalan = []
        for t in bekleyen:
            try:
                if t == "mükerrer":
                    kayitlar = [(k["dosya"], k) for k in o.mukerrerleri_oku(ilk, bugun)]
                else:
                    k = o.gunu_oku(t, bugun)
                    if k.get("yok"):
                        print(t, "sayı yok", flush=True)
                        continue
                    kayitlar = [(o.gun_dosyasi(t), k)]
                eksik = False
                for yol, k in kayitlar:
                    o.metinleri_tamamla(yol, k, list(o.BOLUMLER), lambda a, b: None)
                    okunan.add(yol)
                    hatalar = collections.Counter(x["hata"] for x in k["ilanlar"] if x.get("hata"))
                    eksik = eksik or bool(hatalar)
                    print(t, len(k["ilanlar"]), "metin,", sum(1 for x in k["ilanlar"] if x.get("ocr")),
                          "görüntüden okundu,", sum(1 for x in k["ilanlar"] if x.get("okunmayan")),
                          "görüntüsü okunamadı,", sum(hatalar.values()), "indirilemedi", dict(hatalar) or "", flush=True)
                if eksik:
                    kalan.append(t)
            except Exception as e:
                o.hata_yaz(str(t))
                print(t, "OKUNAMADI:", e, flush=True)
                kalan.append(t)
        bekleyen = kalan
        if not bekleyen:
            break
    sorun = [str(t) for t in bekleyen]
    if not okunan:
        sys.exit("Hiçbir gün okunamadı; sayfadaki veri değiştirilmedi.")

    kalite_yaz([o.json_oku(y, {}) for y in glob.glob(os.path.join(o.ONBELLEK, "*.json"))])

    # şifreleyip siteye yaz; değişmeyen dosyaya dokunma, eski günleri at
    dosyalar = []
    eski_ozet = {d["ad"]: d for d in dizin.get("dosyalar", [])}
    for yol in sorted(glob.glob(os.path.join(o.ONBELLEK, "*.json")), reverse=True):
        ad = os.path.basename(yol)[:-5]
        if not re.fullmatch(r"\d{8}(M\d+)?", ad) or ad[:8] < en_eski.strftime("%Y%m%d"):
            continue
        kayit = o.json_oku(yol, None)
        kayit.pop("dosya", None)
        if ad in eski and eski[ad] == kayit:
            dosyalar.append(eski_ozet[ad])
            continue
        veri = sifrele(aes, ad, kayit)
        with open(os.path.join(SITE_VERI, ad + ".bin"), "wb") as f:
            f.write(veri)
        dosyalar.append({"ad": ad, "ozet": hashlib.sha256(veri).hexdigest()[:12]})
    kalan = {d["ad"] + ".bin" for d in dosyalar}
    for yol in glob.glob(os.path.join(SITE_VERI, "*.bin")):
        if os.path.basename(yol) not in kalan:
            os.remove(yol)
    o.json_yaz(DIZIN, {"tuz": base64.b64encode(tuz).decode(), "tur": TUR, "dosyalar": dosyalar, "sorun": sorun,
                       "guncelleme": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")})
    shutil.rmtree(o.ONBELLEK, ignore_errors=True)
    print("Bitti:", len(dosyalar), "sayı")


if __name__ == "__main__":
    main()
