# İlan Takip

Resmî Gazete ilanlarını günde iki kez okuyan, şifreli, kişisel arama sayfası.
Mac, Windows, telefon ve tablette tarayıcıdan açılır. Resmî bir site değildir.

## Nasıl çalışır
1. GitHub Actions 07:23 ve 20:41'de (Türkiye saati; birkaç dakika gecikebilir) `tara.py` programını çalıştırır.
2. Son 7 günün ilanları ve mevzuatı okunur; taranan günler 30 gün boyunca sayfada kalır. Görüntü olan ilanlar Tesseract ile yazıya çevrilir.
3. Metinler şifrelenip `site/veri` klasörüne yazılır ve sayfa yayımlanır.
4. Sayfa şifreyle açılır. Arama senin cihazında yapılır; aradığın kelimeler hiçbir yere gitmez.

## Kurulum (bir kere)
1. **Şifre:** Settings > Secrets and variables > Actions > New repository secret.
   Ad: `SAYFA_SIFRESI`, değer: en az 10 karakter, başka yerde kullanmadığın bir şifre.
2. **Yayın:** Settings > Pages > Source: **GitHub Actions**.
3. **İlk tarama:** Actions > Resmî Gazete taraması > Run workflow. İlki en uzunudur.
4. Bitince sayfanın adresi Settings > Pages bölümünde yazar.

## Bilmen gerekenler
- Depo herkese açıksa kodu ve şifreli dosyaları herkes görebilir, ama ilanları şifresiz okuyamaz.
- Şifreyi değiştirmek için aynı secret'ı güncelle; bir sonraki tarama her şeyi yeni şifreyle baştan hazırlar.
- Görüntüden okunan ilanlarda harf ve rakam hatası olabilir. Tarih ve şartları asıl ilandan doğrula.
