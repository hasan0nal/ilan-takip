# -*- coding: utf-8 -*-
"""Görüntü olarak yayımlanan sayfaları Tesseract ile (Türkçe) okur."""
import os
import shutil
import subprocess
import tempfile

_durum = None


def durum():
    global _durum
    if _durum is None:
        _durum = {"hazir": False, "dil": "", "neden": "tesseract kurulu değil"}
        if shutil.which("tesseract"):
            diller = subprocess.run(["tesseract", "--list-langs"], capture_output=True, text=True).stdout.split()
            if "tur" in diller:
                _durum = {"hazir": True, "dil": "tur", "neden": ""}
            else:
                _durum["neden"] = "tesseract Türkçe dil dosyası yok"
    return dict(_durum)


def en_buyuk():
    return 5000


def gri_resim(veri, en, boy, satir_boyu):
    """BGRX görüntüyü gri PGM dosyasına çevirir (yeşil kanal yeterli)."""
    satirlar = (veri[i * satir_boyu:i * satir_boyu + en * 4][1::4] for i in range(boy))
    return b"P5\n%d %d\n255\n" % (en, boy) + b"".join(satirlar)


def oku(veri, en, boy, satir_boyu):
    with tempfile.TemporaryDirectory() as k:
        yol = os.path.join(k, "sayfa.pgm")
        with open(yol, "wb") as f:
            f.write(gri_resim(veri, en, boy, satir_boyu))
        r = subprocess.run(["tesseract", yol, "stdout", "-l", "tur", "--dpi", "300"], capture_output=True,
                           timeout=180, env=dict(os.environ, OMP_THREAD_LIMIT="1"))
    if r.returncode:
        raise RuntimeError(r.stderr.decode("utf-8", "replace")[:200])
    return r.stdout.decode("utf-8", "replace").replace("\x0c", "")
