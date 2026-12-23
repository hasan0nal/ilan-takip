# -*- coding: utf-8 -*-
"""Resmî Gazete'nin son günlerini okur, şifreleyip site/veri klasörüne yazar.
GitHub Actions günde iki kez çalıştırır. Şifre: SAYFA_SIFRESI ortam değişkeni."""
import base64
import datetime as dt
import glob
import gzip
import hashlib
import json
import os
import re
import shutil
import sys

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

import ocr
import okuyucu as o

SITE_VERI = os.path.join(o.KLASOR, "site", "veri")
DIZIN = os.path.join(SITE_VERI, "dizin.json")
TUR = 600000  # PBKDF2 tur sayısı


def anahtar_uret(sifre, tuz):
    return hashlib.pbkdf2_hmac("sha256", sifre.encode("utf-8"), tuz, TUR, 32)


def sifrele(aes, ad, nesne):
    acik = gzip.compress(json.dumps(nesne, ensure_ascii=False, sort_keys=True).encode("utf-8"), 9, mtime=0)
    iv = os.urandom(12)
    return iv + aes.encrypt(iv, acik, ad.encode())


def coz(aes, ad, veri):
    return json.loads(gzip.decompress(aes.decrypt(veri[:12], veri[12:], ad.encode())))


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
    sorun, okunan = [], 0
    print("Yazı tanıma:", ocr.durum(), flush=True)
    for i in range(gun):
        tarih = bugun - dt.timedelta(days=i)
        try:
            kayit = o.gunu_oku(tarih, bugun)
            if kayit.get("yok"):
                print(tarih, "sayı yok", flush=True)
                continue
            o.metinleri_tamamla(o.gun_dosyasi(tarih), kayit, list(o.BOLUMLER), lambda a, b: None)
            okunan += 1
            print(tarih, len(kayit["ilanlar"]), "metin,", sum(1 for x in kayit["ilanlar"] if x.get("ocr")),
                  "görüntüden okundu,", sum(1 for x in kayit["ilanlar"] if x.get("okunmayan") or x.get("hata")),
                  "okunamadı", flush=True)
        except Exception as e:
            o.hata_yaz(str(tarih))
            print(tarih, "OKUNAMADI:", e, flush=True)
            sorun.append(tarih.isoformat())
    try:
        for kayit in o.mukerrerleri_oku(ilk, bugun):
            o.metinleri_tamamla(kayit["dosya"], kayit, list(o.BOLUMLER), lambda a, b: None)
            print(kayit["tarih"], "mükerrer,", len(kayit["ilanlar"]), "metin", flush=True)
    except Exception as e:
        o.hata_yaz("mükerrer")
        print("Mükerrer sayılar OKUNAMADI:", e, flush=True)
        sorun.append("mükerrer")
    if not okunan:
        sys.exit("Hiçbir gün okunamadı; sayfadaki veri değiştirilmedi.")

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
