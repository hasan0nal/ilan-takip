// Arama motoru: masaüstü programdakiyle aynı kurallar, tarayıcıda çalışır.
"use strict";
const S = {
 "KALIPLAR": {
  "arastirma gorevlisi": [
   "ara?s\\.?\\s*gor\\b"
  ],
  "ogretim gorevlisi": [
   "ogr\\.?\\s*gor\\b"
  ],
  "doktor ogretim uyesi": [
   "dr\\.?\\s*ogr\\.?\\s*uye"
  ],
  "ogretim uyesi": [
   "ogr\\.?\\s*uye"
  ],
  "ogretim elemani": [
   "ogr\\.?\\s*elemani"
  ],
  "sozlesmeli personel": [
   "4\\s*/\\s*b\\b"
  ],
  "surekli isci": [],
  "uzman yardimcisi": [
   "uzman yardimciligi"
  ],
  "mufettis yardimcisi": [
   "mufettis yardimciligi"
  ],
  "yuksek lisans": [],
  "bilgisayar isletmeni": [],
  "saglik personeli": [],
  "buro personeli": [],
  "guvenlik gorevlisi": [],
  "koruma ve guvenlik": [],
  "destek personeli": [],
  "tip fakultesi": [],
  "hukuk musaviri": [],
  "zabit katibi": [],
  "engelli personel": [],
  "eski hukumlu": []
 },
 "KISALAR": {
  "profesor": [
   "prof\\."
  ],
  "docent": [
   "doc\\."
  ],
  "universite": [
   "univ\\."
  ]
 },
 "BOS_SOZ": [
  "alimi",
  "alimlari",
  "alinacak",
  "alinacaktir",
  "ara",
  "ariyorum",
  "bana",
  "bir",
  "bu",
  "bul",
  "da",
  "de",
  "gecen",
  "goster",
  "icin",
  "icinde",
  "ilan",
  "ilani",
  "ilanlar",
  "ilanlari",
  "ilanlarini",
  "ile",
  "mi",
  "mu",
  "olan",
  "ve",
  "veya",
  "ya"
 ],
 "EKLER": [
  "larinin",
  "lerinin",
  "larina",
  "lerine",
  "larin",
  "lerin",
  "lari",
  "leri",
  "daki",
  "deki",
  "taki",
  "teki",
  "lar",
  "ler",
  "dan",
  "den",
  "tan",
  "ten",
  "nin",
  "nun",
  "da",
  "de",
  "ta",
  "te",
  "si",
  "su"
 ],
 "IL_KURUM": {
  "ankara": "hacettepe|gazi universitesi|orta dogu teknik|atilim universitesi|baskent universitesi|bilkent|cankaya universitesi|tobb ekonomi|ted universitesi|ufuk universitesi|yildirim beyazit|yuksek ihtisas|ostim teknik|lokman hekim|turk hava kurumu universitesi|jandarma ve sahil guvenlik|polis akademisi",
  "istanbul": "bogazici|marmara universitesi|yildiz teknik|galatasaray universitesi|mimar sinan|turk-alman|saglik bilimleri universitesi|acibadem|altinbas|bahcesehir|beykent|beykoz|bezmialem|biruni|dogus universitesi|fatih sultan mehmet|fenerbahce universitesi|halic universitesi|isik universitesi|ibn haldun|kadir has|koc universitesi|maltepe|mef universitesi|nisantasi|ozyegin|piri reis|sabanci|uskudar|yeditepe|demiroglu",
  "izmir": "ege universitesi|dokuz eylul|yasar universitesi",
  "konya": "selcuk universitesi|necmettin erbakan|kto karatay",
  "antalya": "akdeniz universitesi|alanya",
  "bursa": "uludag",
  "eskisehir": "anadolu universitesi",
  "adana": "cukurova|alparslan turkes",
  "trabzon": "karadeniz teknik",
  "erzurum": "ataturk universitesi",
  "kayseri": "erciyes|abdullah gul|nuh naci yazgan",
  "elazig": "firat universitesi",
  "malatya": "inonu universitesi|turgut ozal",
  "diyarbakir": "dicle universitesi",
  "samsun": "ondokuz mayis",
  "gaziantep": "hasan kalyoncu|sanko",
  "kocaeli": "gebze",
  "mersin": "tarsus|toros universitesi|cag universitesi",
  "edirne": "trakya universitesi",
  "isparta": "suleyman demirel",
  "denizli": "pamukkale",
  "aydin": "adnan menderes",
  "hatay": "iskenderun|mustafa kemal",
  "van": "yuzuncu yil",
  "sanliurfa": "harran"
 },
 "TARIH_SOZ": [
  "son basvuru",
  "son muracaat",
  "basvuru tarih",
  "muracaat tarih",
  "basvuru sure",
  "ihale tarih",
  "ihalenin tarih",
  "tarih ve saat",
  "tarihi ve saat",
  "son teklif",
  "teklif verme",
  "son gun",
  "tarihine kadar",
  "gun icinde",
  "gunu saat",
  "sinav tarih"
 ],
 "SART_SOZ": [
  "sart",
  "kosul",
  "nitelik",
  "gerekli belge",
  "istenen belge",
  "istenilen belge",
  "teminat",
  "muhammen bedel",
  "tahmini bedel",
  "yaklasik maliyet",
  "kpss",
  "ales",
  "yds",
  "yokdil",
  "mezun",
  "deneyim",
  "tecrube",
  "yasini",
  "kadro",
  "basvuru yeri",
  "basvuru sekli",
  "sartname"
 ],
 "TARIH_KALIP": "\\d{1,2}\\s*[./]\\s*\\d{1,2}\\s*[./]\\s*\\d{4}|\\d{1,2}\\s+(?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)\\s+\\d{4}|\\d+\\s*\\(?[a-z]*\\)?\\s*gun",
 "BOLUMLER": {
  "yargi": "Yargı İlânları",
  "ihale": "Artırma, Eksiltme ve İhale İlânları",
  "cesitli": "Çeşitli İlânlar",
  "mevzuat": "Mevzuat (yönetmelik, karar, tebliğ)"
 }
};
const BOS = new Set(S.BOS_SOZ), TARIH_KALIP = new RegExp(S.TARIH_KALIP);
const CEVIR = {"İ":"i","I":"i","ı":"i","Ş":"s","ş":"s","Ğ":"g","ğ":"g","Ç":"c","ç":"c","Ö":"o","ö":"o","Ü":"u","ü":"u",
  "Â":"a","â":"a","Î":"i","î":"i","Û":"u","û":"u","\n":" ","\t":" ","\u00a0":" ","’":"'","‘":"'","“":'"',"”":'"'};
const kacir = s => s.replace(/[.*+?^${}()|[\]\\\/-]/g, "\\$&");

// Küçük harfe çevirir, Türkçe harfleri sadeleştirir. Uzunluk değişmez.
function norm(s) {
  const t = (s || "").replace(/[İIıŞşĞğÇçÖöÜüÂâÎîÛû\n\t\u00a0’‘“”]/g, c => CEVIR[c]);
  const k = t.toLowerCase();
  return k.length === t.length ? k : t.split("").map(c => c.toLowerCase().length === 1 ? c.toLowerCase() : c).join("");
}
function kok(k) {
  for (const ek of S.EKLER) if (k.endsWith(ek) && k.length - ek.length >= 5) return k.slice(0, -ek.length);
  return k;
}
function kelimeKalibi(k) {
  if (k.length <= 3) return kacir(k) + "(?![0-9a-z])";
  const g = kok(k), son = {k:"[kg]", g:"[gk]", p:"[pb]", b:"[bp]", t:"[td]", d:"[dt]"}[g.slice(-1)];
  return son && g.length >= 5 ? kacir(g.slice(0, -1)) + son : kacir(g);
}
const ayni = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const kokler = s => s.split(" ").map(kok);

function benzer(h, soz) {
  if (Math.abs(soz.length - h.length) > 6 || soz.length < h.length - 1) return false;
  let i = 0;
  while (i < h.length && i < soz.length && h[i] === soz[i]) i++;
  return i === h.length || soz.slice(i + 1).startsWith(h.slice(i + 1)) || soz.slice(i).startsWith(h.slice(i + 1)) ||
    soz.slice(i + 1).startsWith(h.slice(i));
}

class Kavram {
  constructor(yazi, tam = false) {
    this.yazi = yazi.trim().split(/\s+/).join(" ");
    this.n = norm(yazi).replace(/[^0-9a-z\/.+-]+/g, " ").trim().replace(/^[.-]+|[.-]+$/g, "");
    this.tam = tam; this.duzeltme = ""; this.kur();
  }
  kur() {
    const kel = this.n.split(" ").filter(Boolean);
    let sec;
    if (this.tam) sec = [kel.map(kacir).join("\\s+")];
    else {
      sec = [kel.map(kelimeKalibi).join("[0-9a-z]*[\\s'.,()\\/-]+")];
      for (const [kalip, kisa] of [...Object.entries(S.KALIPLAR), ...Object.entries(S.KISALAR)])
        if (ayni(kokler(kalip), kel.map(kok))) sec.push(...kisa);
    }
    this.kalip = kel.length ? new RegExp("(?<![0-9a-z])(?:" + sec.join("|") + ")", "g") : null;
    const il = S.IL_KURUM[kok(this.n)] || S.IL_KURUM[this.n];
    this.ilKalip = il ? new RegExp("(?<![0-9a-z])(?:" + il + ")") : null;
  }
  gecer(n) { this.kalip.lastIndex = 0; return this.kalip.test(n); }
  yerler(n, gorsel = false) {
    if (!this.kalip) return [];
    const y = [];
    this.kalip.lastIndex = 0; // matchAll kaldığı yerden başlamasın
    for (const m of n.matchAll(this.kalip)) {
      let b = m.index + m[0].length;
      while (!this.tam && b < n.length && /[\p{L}\p{N}]/u.test(n[b])) b++;
      y.push([m.index, b]);
    }
    return !y.length && gorsel && !this.tam ? this.yaklasik(n) : y;
  }
  yaklasik(n) { // görüntüden okunan metinde bir harf farkı kabul edilir
    const h = this.n.split(" ").map(kok);
    if (h.some(x => x.length < 6)) return [];
    const soz = [...n.matchAll(/[0-9a-z]+/g)], c = [];
    for (let i = 0; i + h.length <= soz.length; i++)
      if (h.every((x, j) => benzer(x, soz[i + j][0]))) {
        const s = soz[i + h.length - 1];
        c.push([soz[i].index, s.index + s[0].length]);
      }
    return c;
  }
  ilde(k) { return !!(this.ilKalip && this.ilKalip.test(k)); }
}

function cumleyiAyir(yazi) {
  const kav = [...yazi.matchAll(/["“”]([^"“”]+)["“”]/g)].map(m => new Kavram(m[1], true));
  const kalan = yazi.replace(/["“”][^"“”]*["“”]/g, ","), virgullu = /[,;\n]/.test(kalan);
  const kal = Object.keys(S.KALIPLAR).map(kokler).sort((a, b) => b.length - a.length);
  for (const parca of kalan.split(/[,;\n]/)) {
    const ham = parca.split(/\s+/).filter(Boolean), n = ham.map(h => norm(h).replace(/[^0-9a-z\/+-]/g, "")), k = n.map(kok);
    let i = 0, bul = [], kalipli = false;
    while (i < ham.length) {
      const u = kal.find(x => ayni(k.slice(i, i + x.length), x));
      if (u) { bul.push(ham.slice(i, i + u.length).join(" ")); i += u.length; kalipli = true; continue; }
      if (n[i] && !BOS.has(n[i]) && (n[i].length > 1 || /^\d$/.test(n[i]))) bul.push(ham[i]);
      i++;
    }
    if (virgullu && !kalipli && bul.length >= 2 && bul.length <= 3) bul = [bul.join(" ")];
    kav.push(...bul.map(b => new Kavram(b)));
  }
  const g = new Set();
  return kav.filter(k => k.kalip && !g.has(k.n) && g.add(k.n)).slice(0, 20);
}

function uzaklik(a, b) { // iki kelime arasındaki harf farkı
  let o = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const y = [i];
    for (let j = 1; j <= b.length; j++) y[j] = Math.min(o[j] + 1, y[j - 1] + 1, o[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    o = y;
  }
  return o[b.length];
}
function yazimDuzelt(kav, metinler) {
  const bos = kav.filter(k => !k.tam && !metinler.some(n => k.gecer(n)));
  if (!bos.length) return;
  const soz = new Map();
  for (const n of metinler) for (const x of new Set(n.match(/[a-z]{4,}/g) || [])) soz.set(x, (soz.get(x) || 0) + 1);
  for (const kv of bos) {
    let degisti = false;
    const yeni = kv.n.split(" ").map(k => {
      const kal = new RegExp("^(?:" + kelimeKalibi(k) + ")");
      if (k.length < 5 || [...soz.keys()].some(x => kal.test(x))) return k;
      const sinir = k.length >= 8 ? 2 : 1;
      let iyi = null, puan = [9, 0];
      for (const [x, a] of soz) {
        if (x[0] !== k[0] || Math.abs(x.length - k.length) > sinir) continue;
        const u = uzaklik(k, x);
        if (u <= sinir && (u < puan[0] || (u === puan[0] && a > puan[1]))) { iyi = x; puan = [u, a]; }
      }
      if (!iyi) return k;
      degisti = true; return iyi;
    });
    if (degisti) { kv.n = kv.duzeltme = yeni.join(" "); kv.kur(); }
  }
}

function ilgiliSatirlar(metin, sozler, enCok, tarihSart) {
  const st = metin.split("\n"), c = [];
  let son = -9;
  for (let i = 0; i < st.length && c.length < enCok; i++) {
    const s = st[i], n = norm(s);
    if (!sozler.some(x => n.includes(x))) continue;
    const p = /[.:;]$/.test(s) || i + 1 >= st.length ? s : s + " " + st[i + 1];
    if (tarihSart && !TARIH_KALIP.test(norm(p))) continue;
    if (i - son > 1) c.push(p.slice(0, 320));
    son = i;
  }
  return c;
}
function parcala(metin, ar, bas, son) {
  const c = []; let k = bas;
  for (let [a, b] of ar) {
    if (b <= bas || a >= son) continue;
    a = Math.max(a, k); b = Math.min(b, son);
    if (b <= a) continue;
    if (a > k) c.push([metin.slice(k, a), 0]);
    c.push([metin.slice(a, b), 1]); k = b;
  }
  if (k < son) c.push([metin.slice(k, son), 0]);
  return c;
}
const listele = s => (s || "").split(/[,;\n]/).map(x => x.trim()).filter(Boolean);

function ara(ayar, gunler) {
  const kav = cumleyiAyir(ayar.kelimeler || ""), zor = listele(ayar.hepsi).map(k => new Kavram(k));
  if (ayar.ifade) zor.push(new Kavram(ayar.ifade, true));
  const zorunlu = zor.filter(k => k.kalip), haric = listele(ayar.haric).map(k => new Kavram(k)).filter(k => k.kalip);
  let kurumK = ayar.kurum ? new Kavram(ayar.kurum) : null;
  if (kurumK && !kurumK.kalip) kurumK = null;
  const sat = [];
  for (const g of gunler) for (const x of g.ilanlar) if (ayar.bolumler.includes(x.bolum)) {
    if (x._n === undefined) {
      x._on = [x.kurum, x.baslik].filter(Boolean).join("\n") + "\n";
      x._n = norm(x._on + (x.metin || "")); x._k = norm(x.kurum);
    }
    sat.push([g, x]);
  }
  const hepsi = [...kav, ...zorunlu];
  yazimDuzelt(kurumK ? [...hepsi, kurumK] : hepsi, sat.map(s => s[1]._n));
  const kurumUyar = x => !kurumK || kurumK.yerler(x._k).length > 0 || kurumK.ilde(x._k);
  const sayim = hepsi.map(() => 0), aday = []; let gizlenen = 0;
  for (const [g, x] of sat) {
    const du = hepsi.map((kv, i) => {
      const y = kv.yerler(x._n, !!x.ocr), il = !y.length && kv.ilde(x._k), var_ = y.length > 0 || il;
      if (var_) sayim[i]++;
      return {kv, y, il, var: var_};
    });
    if (!kurumUyar(x) || du.slice(kav.length).some(d => !d.var)) continue;
    const uyan = du.slice(0, kav.length).map((d, i) => [i, d]).filter(([, d]) => d.var);
    if (kav.length ? !uyan.length : !zorunlu.length && !kurumK) continue;
    const onN = x._n.slice(0, x._on.length);
    // "geçmesin" yalnızca kurum ve başlığa bakar
    if (haric.some(h => h.yerler(onN).length)) { gizlenen++; continue; }
    aday.push({g, x, du, uyan, onN});
  }
  const tam = [], kismi = [];
  for (const {g, x, du, uyan, onN} of aday) {
    const hv = uyan.length === kav.length, metin = x.metin || "", on = x._on.length;
    const puan = uyan.reduce((t, [i, d]) => t + 1 / Math.sqrt(1 + sayim[i]) + (d.il || d.kv.yerler(onN).length ? 0.3 : 0), 0);
    const adi = d => d.kv.duzeltme || d.kv.yazi;
    (hv ? tam : kismi).push({g, x, puan, tarih: g.tarih, sayi: g.sayi, bolum: S.BOLUMLER[x.bolum], kurum: x.kurum,
      baslik: x.baslik || "", url: x.url, eslesen: du.filter(d => d.var).map(d => adi(d) + (d.il ? " (kurumun ili)" : "")),
      olmayan: du.slice(0, kav.length).filter(d => !d.var).map(adi), taranmis: !!x.okunmayan, ocr: !!x.ocr, hata: x.hata || "",
      ar: du.flatMap(d => d.y).filter(([a]) => a >= on).map(([a, b]) => [a - on, b - on]).sort((p, q) => p[0] - q[0] || p[1] - q[1])});
  }
  const kiyas = (a, b) => a < b ? 1 : a > b ? -1 : 0;
  tam.sort((a, b) => kiyas(a.tarih, b.tarih) || b.puan - a.puan);
  kismi.sort((a, b) => b.eslesen.length - a.eslesen.length || b.puan - a.puan || kiyas(a.tarih, b.tarih));
  const tamKume = new Set(tam.map(t => t.x));
  return {tam, kismi, gizlenen, metin: sat.length, ocrOkunan: sat.filter(s => s[1].ocr).length,
    terimler: hepsi.map((k, i) => ({yazi: k.yazi, adet: sayim[i], duzeltme: k.duzeltme})),
    okunmayan: sat.filter(([, x]) => (x.okunmayan || x.hata) && !tamKume.has(x) && kurumUyar(x))
      .map(([g, x]) => ({tarih: g.tarih, kurum: x.kurum, baslik: x.baslik || "", url: x.url, inmedi: !!x.hata && !x.metin}))};
}
// Kart açılırken hesaplanan ayrıntılar (yalnızca gösterilen ilanlar için)
function ayrinti(s) {
  const metin = s.x.metin || "", ornekler = []; let son = -999;
  for (const [a, b] of s.ar) {
    if (a - son < 260) continue;
    let p = Math.max(0, a - 150), q = Math.min(metin.length, b + 230);
    while (p > 0 && !/\s/.test(metin[p - 1])) p--;
    while (q < metin.length && !/\s/.test(metin[q])) q++;
    ornekler.push(parcala(metin, s.ar, p, q)); son = a;
    if (ornekler.length >= 3) break;
  }
  return {ornekler, tarihler: ilgiliSatirlar(metin, S.TARIH_SOZ, 5, true),
    sartlar: s.x.bolum === "mevzuat" ? [] : ilgiliSatirlar(metin, S.SART_SOZ, 8, false)};
}
if (typeof module !== "undefined") module.exports = {norm, Kavram, cumleyiAyir, ara, ayrinti, parcala, S};
