
"use strict";
const AYLAR = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const $ = id => document.getElementById(id);

function el(ad, sinif, yazi) {
  const e = document.createElement(ad);
  if (sinif) e.className = sinif;
  if (yazi != null) e.textContent = yazi;
  return e;
}
function tarihYaz(iso) {
  const [y, a, g] = iso.split("-").map(Number);
  return g + " " + AYLAR[a - 1] + " " + y;
}
function vurgulu(hedef, parcalar) {
  for (const [yazi, isaretli] of parcalar) hedef.appendChild(isaretli ? el("mark", "", yazi) : document.createTextNode(yazi));
}
function formuOku() {
  return {
    kelimeler: $("kelimeler").value, ifade: $("ifade").value, hepsi: $("hepsi").value,
    haric: $("haric").value, kurum: $("kurum").value, gun: Number($("gun").value),
    bolumler: [...document.querySelectorAll("input[name=bolum]:checked")].map(x => x.value)
  };
}
function formuDoldur(a) {
  for (const k of ["kelimeler", "ifade", "hepsi", "haric", "kurum"]) $(k).value = a[k] || "";
  $("gun").value = [...$("gun").options].some(o => Number(o.value) === a.gun) ? a.gun : 7;
  const b = a.bolumler && a.bolumler.length ? a.bolumler : ["ihale", "cesitli", "yargi", "mevzuat"];
  document.querySelectorAll("input[name=bolum]").forEach(x => x.checked = b.includes(x.value));
}

// Bu cihazda saklananlar (gizli pencerede saklanamayabilir; sayfa yine çalışır)
const sakla = (k, v) => { try { localStorage.setItem("ilantakip." + k, JSON.stringify(v)); } catch (e) {} };
const oku = k => { try { return JSON.parse(localStorage.getItem("ilantakip." + k)); } catch (e) { return null; } };

function kart(s, gunYaz) {
  Object.assign(s, ayrinti(s));
  const k = el("article", "kart");
  const ust = el("div", "ust");
  if (s.yeni) ust.appendChild(el("span", "yeni", "Yeni"));
  ust.appendChild(el("span", "", s.bolum));
  for (const e of s.eslesen) ust.appendChild(el("span", "kelime", e));
  if (s.olmayan.length) ust.appendChild(el("span", "", "geçmeyen: " + s.olmayan.join(", ")));
  if (gunYaz) ust.appendChild(el("span", "", tarihYaz(s.tarih)));
  k.appendChild(ust);
  k.appendChild(el("h3", "", s.baslik || s.kurum));
  if (s.baslik && s.kurum) k.appendChild(el("p", "kurum", s.kurum));

  if (s.hata) k.appendChild(el("p", "not hata", "Bu ilanın metni indirilemedi. Bir sonraki taramada yeniden denenir."));
  if (s.taranmis) k.appendChild(el("p", "not", "Bu ilanın bazı sayfaları görüntü olarak yayımlanmış ve okunamadı. Asıl metne aşağıdaki bağlantıdan bak."));
  else if (s.ocr) k.appendChild(el("p", "not", "Bu ilan görüntüden okundu; bazı harfler ve rakamlar yanlış çıkmış olabilir. Tarih ve şartları asıl ilandan doğrula."));

  if (s.tarihler.length) {
    const b = el("div", "bolum tarihler");
    b.appendChild(el("span", "etiket", "Son başvuru ve tarihle ilgili satırlar"));
    const ul = el("ul"); s.tarihler.forEach(t => ul.appendChild(el("li", "", t))); b.appendChild(ul);
    k.appendChild(b);
  }
  if (s.ornekler.length) {
    const b = el("div", "bolum");
    b.appendChild(el("span", "etiket", "Kelimenin geçtiği yerler"));
    for (const o of s.ornekler) { const p = el("p", "ornek"); p.append("… "); vurgulu(p, o); p.append(" …"); b.appendChild(p); }
    k.appendChild(b);
  }
  if (s.sartlar.length) {
    const b = el("div", "bolum");
    b.appendChild(el("span", "etiket", "Şart ve başvuruyla ilgili satırlar"));
    const ul = el("ul"); s.sartlar.forEach(t => ul.appendChild(el("li", "", t))); b.appendChild(ul);
    b.appendChild(el("p", "not", "Bu satırlar otomatik seçildi, eksik olabilir. Karar vermeden önce asıl metni oku."));
    k.appendChild(b);
  }
  const metin = s.x.metin || "";
  if (metin) {
    const d = el("details");
    d.appendChild(el("summary", "", "İlanın tam metni"));
    const p = el("div", "tam"); d.appendChild(p);
    d.addEventListener("toggle", () => {
      if (!d.open || p.firstChild) return;
      const son = Math.min(metin.length, 60000);
      vurgulu(p, parcala(metin, s.ar, 0, son));
      if (metin.length > son) p.append("\n\n… (metin uzun, devamı asıl ilanda)");
    });
    k.appendChild(d);
  }
  const a = el("a", "kaynak", "Asıl ilanı Resmî Gazete’de aç");
  a.href = s.url; a.target = "_blank"; a.rel = "noopener noreferrer";
  k.appendChild(a);
  return k;
}

function sonucGoster(r, gunSayisi, mukerrer) {
  const d = {sonuc: r.tam, kismi: r.kismi.slice(0, 100)}, o = {kismi_adet: r.kismi.length, okunmayan: r.okunmayan};
  const kap = $("sonuc"); kap.textContent = "";
  const durum = $("durum"); durum.textContent = "";
  const satir = (yazi, sinif) => durum.appendChild(el("p", sinif || "ozet", yazi));
  satir(r.tam.length + " tam uyan, " + r.kismi.length + " kısmen uyan · " + gunSayisi + " günlük sayı" +
    (mukerrer ? " ve " + mukerrer + " mükerrer sayı" : "") + ", " + r.metin + " metin arandı (" + r.ocrOkunan + " tanesi görüntüden okundu).");
  if (r.terimler.length) satir("Kaç metinde geçiyor: " + r.terimler.map(t => "“" + t.yazi + "” " + t.adet).join(", ") + ".");
  for (const t of r.terimler) if (t.duzeltme) satir("“" + t.yazi + "” hiç geçmiyor; yerine en yakın kelime “" + t.duzeltme + "” arandı.");
  if (r.gizlenen) satir(r.gizlenen + " ilan, “Başlıkta bunlar geçmesin” kutusu yüzünden gizlendi.");
  if (dizin.sorun && dizin.sorun.length) satir("Şu günlerde siteden indirilemeyen ilanlar var: " + dizin.sorun.map(x => /^\d/.test(x) ? tarihYaz(x) : x).join(", ") + ". Bir sonraki taramada yeniden denenir.", "ozet hata");

  if (!d.sonuc.length) kap.appendChild(el("p", "bos", o.kismi_adet
    ? "Aradıklarının hepsinin birlikte geçtiği ilan yok. En yakın olanlar aşağıda."
    : "Taranan sayılarda aramana uyan ilan yok."));
  let gun = "";
  for (const s of d.sonuc) {
    if (s.tarih !== gun) {
      gun = s.tarih;
      const h = el("h2", "gun", tarihYaz(s.tarih));
      if (s.sayi) h.appendChild(el("small", "", "Sayı " + s.sayi));
      kap.appendChild(h);
    }
    kap.appendChild(kart(s));
  }
  if (d.kismi.length) {
    const h = el("h2", "gun", "Bir kısmı geçenler");
    h.appendChild(el("small", "", o.kismi_adet > d.kismi.length ? "en yakın " + d.kismi.length + " tanesi" : o.kismi_adet + " ilan"));
    kap.appendChild(h);
    let i = 0;
    const dugme = el("button", "ikincil");
    dugme.type = "button";
    const ekle = () => {
      d.kismi.slice(i, i + 10).forEach(s => kap.insertBefore(kart(s, true), dugme));
      i += 10;
      if (i >= d.kismi.length) dugme.remove(); else dugme.textContent = "Daha fazla göster (" + (d.kismi.length - i) + ")";
    };
    dugme.addEventListener("click", ekle);
    kap.appendChild(dugme); ekle();
  }
  const listeYaz = (liste, baslik, aciklama) => {
    if (!liste.length) return;
    const kutu = el("details", "kart okunmayan");
    kutu.appendChild(el("summary", "", baslik));
    kutu.appendChild(el("p", "not", aciklama));
    const ul = el("ul");
    for (const x of liste) {
      const li = el("li"), a = el("a", "", x.kurum + (x.baslik ? " — " + x.baslik : ""));
      a.href = x.url; a.target = "_blank"; a.rel = "noopener noreferrer";
      li.appendChild(el("span", "ozet", tarihYaz(x.tarih) + " · ")); li.appendChild(a); ul.appendChild(li);
    }
    kutu.appendChild(ul); kap.appendChild(kutu);
  };
  const inmeyen = o.okunmayan.filter(x => x.inmedi), gorsel = o.okunmayan.filter(x => !x.inmedi);
  listeYaz(inmeyen, "Henüz indirilemeyen " + inmeyen.length + " metin", "Resmî Gazete sitesi tarama sırasında yanıt vermedi. Bir sonraki taramada kendiliğinden yeniden denenir. Acelen varsa adına tıklayıp aslını aç.");
  listeYaz(gorsel, "Görüntüsü tam okunamayan " + gorsel.length + " metin", "Görüntü olarak yayımlanmış ve bazı sayfaları yazıya çevrilememiş. Aradığın şey bunların içinde olabilir; kurum adına bakıp ilgini çekeni aç.");
}

// ---- şifreli veriyi indirme ve açma
let dizin = null, anahtar = null;
const gunler = new Map();
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const onalti = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");

async function anahtarUret(sifre) {
  const ham = await crypto.subtle.importKey("raw", new TextEncoder().encode(sifre.trim()), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({name: "PBKDF2", hash: "SHA-256", salt: b64(dizin.tuz), iterations: dizin.tur}, ham, 256));
}
const anahtarAl = bayt => crypto.subtle.importKey("raw", bayt, "AES-GCM", false, ["decrypt"]);
async function gunuAc(d) {
  if (gunler.has(d.ad)) return gunler.get(d.ad);
  const r = await fetch("veri/" + d.ad + ".bin?o=" + d.ozet);
  if (!r.ok) throw new Error("indirilemedi");
  const v = new Uint8Array(await r.arrayBuffer());
  const acik = await crypto.subtle.decrypt({name: "AES-GCM", iv: v.slice(0, 12), additionalData: new TextEncoder().encode(d.ad)}, anahtar, v.slice(12));
  const g = JSON.parse(await new Response(new Blob([acik]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  gunler.set(d.ad, g);
  return g;
}
function hataGoster(yazi) { $("durum").textContent = ""; $("durum").appendChild(el("p", "hata", yazi)); }

let sira = 0;
async function araVeGoster() {
  const a = formuOku(), no = ++sira;
  if (!a.bolumler.length) return hataGoster("En az bir bölüm seç.");
  if (!(a.kelimeler + a.ifade + a.hepsi + a.kurum).trim()) { $("sonuc").textContent = ""; return hataGoster("Aradığını yaz."); }
  sakla("ayar", a);
  $("dugme").disabled = true;
  hataGoster(""); $("durum").firstChild.className = "ozet"; $("durum").firstChild.textContent = "İlanlar açılıyor…";
  try {
    // Türkiye saatiyle bugünden geriye doğru
    const ilk = new Date(Date.now() + 3 * 3600e3 - (a.gun - 1) * 864e5).toISOString().slice(0, 10).replace(/-/g, "");
    const sec = dizin.dosyalar.filter(d => d.ad.slice(0, 8) >= ilk);
    const g = await Promise.all(sec.map(gunuAc));
    if (no !== sira) return;
    const r = ara(a, g);
    // "Yeni": bu cihazda daha önce çıkmamış ilan (gün boyunca yeni kalır)
    const gorulen = oku("gorulen") || {}, bugun = new Date().toISOString().slice(0, 10);
    for (const s of [...r.tam, ...r.kismi.slice(0, 100)]) s.yeni = (gorulen[s.url] = gorulen[s.url] || bugun) === bugun;
    const sinir = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
    for (const u in gorulen) if (gorulen[u] < sinir) delete gorulen[u];
    sakla("gorulen", gorulen);
    sonucGoster(r, sec.filter(d => !d.ad.includes("M")).length, sec.filter(d => d.ad.includes("M")).length);
  } catch (e) {
    if (no === sira) hataGoster("İlanlar açılamadı. İnternetini kontrol edip sayfayı yenile. (" + (e.message || e.name) + ")");
  } finally { if (no === sira) $("dugme").disabled = false; }
}

function ac() {
  $("giris").hidden = true; $("form").hidden = false; $("cikis").hidden = false;
  const a = oku("ayar");
  formuDoldur(a || {});
  if (a) araVeGoster();
  else { hataGoster("Aradığını yaz ve “Ara” düğmesine bas."); $("durum").firstChild.className = "ozet"; }
}
$("form").addEventListener("submit", e => { e.preventDefault(); araVeGoster(); });
$("cikis").addEventListener("click", () => {
  try { Object.keys(localStorage).filter(k => k.startsWith("ilantakip.")).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  location.reload();
});
$("giris").addEventListener("submit", async e => {
  e.preventDefault();
  const d = e.submitter || $("giris").querySelector("button");
  d.disabled = true; $("girisHata").textContent = "";
  try {
    const bayt = await anahtarUret($("sifre").value);
    anahtar = await anahtarAl(bayt);
    await gunuAc(dizin.dosyalar[0]);
    sakla("anahtar", onalti(bayt)); $("sifre").value = "";
    ac();
  } catch (h) {
    $("girisHata").textContent = h.name === "OperationError" ? "Şifre yanlış." : "Açılamadı: " + (h.message || h.name);
  } finally { d.disabled = false; }
});

(async function basla() {
  if (!window.crypto || !crypto.subtle || typeof DecompressionStream === "undefined")
    return hataGoster("Tarayıcın bu sayfa için eski. Safari 16.4, Chrome 80, Firefox 113 ya da daha yenisi gerekiyor.");
  try {
    const r = await fetch("veri/dizin.json", {cache: "no-cache"});
    if (!r.ok) throw 0;
    dizin = await r.json();
    if (!dizin.dosyalar.length) throw 0;
  } catch (e) { return hataGoster("Henüz tarama verisi yok ya da internete ulaşılamıyor."); }
  // henüz taranmamış kadar eski günleri seçenek olarak gösterme
  const gunSayisi = dizin.dosyalar.filter(d => !d.ad.includes("M")).length;
  for (const o of [...$("gun").options]) if (Number(o.value) > Math.max(7, gunSayisi)) o.remove();
  const t = new Date(dizin.guncelleme);
  $("guncel").textContent = "Son tarama: " + t.toLocaleString("tr-TR", {dateStyle: "long", timeStyle: "short"}) + ".";
  if (Date.now() - t > 2.5 * 864e5) { $("guncel").className = "hata"; $("guncel").textContent += " Tarama durmuş olabilir; GitHub’daki Actions sayfasına bak."; }
  const kayitli = oku("anahtar");
  if (kayitli) {
    try {
      anahtar = await anahtarAl(Uint8Array.from(kayitli.match(/../g), x => parseInt(x, 16)));
      await gunuAc(dizin.dosyalar[0]);
      return ac();
    } catch (e) { if (e.name !== "OperationError") return hataGoster("İlanlar indirilemedi. Sayfayı yenile."); }
  }
  $("giris").hidden = false; $("sifre").focus();
})();
