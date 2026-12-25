import './fonts.css';
import './style.css';
import { Ses } from './audio/ses.ts';
import { cihazDili, dil, dilAyarla, m, sayi } from './dil.ts';
import { defterOku, defterYaz, oyunOku, oyunYaz } from './kayit.ts';
import { kontrolBagla } from './kontrol.ts';
import { canTilt, drop, moveTo, newGame, placements, preview, rotate, tilt, type TurnResult } from './logic/game.ts';
import type { BoxRecord, Dir, GameState, ScriptPiece } from './logic/types.ts';
import { lokumAdi } from './lokumlar.ts';
import { ArkaPlan } from './render/arkaplan.ts';
import { Sahne } from './render/sahne.ts';
import { KURAL } from './rules.ts';
import { Ekranlar, seviyeYaz } from './ui/ekranlar.ts';
import { vakitBul } from './vakit.ts';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/** İlk üç parça: bırak, birleştir, döndür. */
const OGRETICI: ScriptPiece[] = [{ shape: 'tek', levels: [2] }, { shape: 'tek', levels: [2] }, { shape: 'iki', levels: [1, 3] }];

const defter = defterOku();
const kayitli = oyunOku();
let durum: GameState = kayitli?.durum ?? newGame(tohum(), defter.acildi ? [] : OGRETICI);
let raf: BoxRecord[] = kayitli?.raf ?? [];
const ses = new Ses();
const ekran = new Ekranlar();
const sahne = new Sahne($<HTMLCanvasElement>('sahne'));
const arka = new ArkaPlan($<HTMLCanvasElement>('isik'), $<HTMLCanvasElement>('raf'));

let mesgul = false;
let dondu = false;
let bildirim = '';
const kuyruk: (() => void)[] = [];

function tohum(): number { return (Date.now() ^ (Math.random() * 2 ** 31)) | 0; }
const kaydet = (): void => { oyunYaz({ durum, raf }); defterYaz(defter); };

sahne.anlar = {
  inis: (n) => ses.ver((g) => g.inis(n)),
  nota: (lv, x) => ses.ver((g) => g.nota(lv, 0.4, { pan: (x - 2) * 0.14 })),
  birlesme: (lv, z, x) => ses.ver((g) => g.birlesme(lv, z, (x - 2) * 0.12)),
  solen: () => ses.ver((g) => g.solen()),
  kurdele: () => ses.ver((g) => g.kurdele()),
  kutuGitti: (levels, hak) => { arka.ekle(levels); if (hak) ses.ver((g) => g.hak()); },
  tas: (k) => ses.ver((g) => g.tas(k)),
  egme: (y) => { arka.es(y); ses.ver((g) => g.egme(y)); },
  yenile: () => ses.ver((g) => g.kapanis()),
};

// ---------- ipuçları: ilk üç hamle ve iki ilk an; başka öğretici yok ----------

const dokunmatik = matchMedia('(pointer: coarse)').matches;
const gorulmedi = (k: string): boolean => !defter.goruldu.includes(k);
const gor = (k: string): void => { if (gorulmedi(k)) defter.goruldu.push(k); };
function ipucu(): string {
  if (durum.status === 'lastChance') return m().sonEgme;
  if (mesgul) return '';
  if (bildirim) return bildirim;
  if (gorulmedi('ders')) {
    if (durum.turn === 1) return m().ipucuBirak(dokunmatik);
    if (durum.turn === 2) return m().ipucuBirles;
    if (durum.turn === 3) return dondu ? m().ipucuYanina : m().ipucuDondur(dokunmatik);
  }
  if (durum.turn < 5) return '';
  if (gorulmedi('kutu') && [...placements(durum)].some((p) => drop(p).state.boxes > durum.boxes)) return m().ipucuKutu;
  if (gorulmedi('egme') && ([-1, 1] as const).some((d) => canTilt(durum, d) && tilt(durum, d).events.some((e) => e.t === 'merge'))) return m().ipucuEg;
  return '';
}

function tazele(): void {
  $('puan').textContent = sayi(durum.score);
  $('buyuk').textContent = seviyeYaz(durum.maxLv);
  $('haklar').innerHTML = Array.from({ length: KURAL.egme.enFazla }, (_, i) => `<i class="${i < durum.tilts ? 'dolu' : ''}"></i>`).join('');
  $('haklar').setAttribute('aria-label', m().egmeHakki(durum.tilts));
  $<HTMLButtonElement>('sol').disabled = !mesgul && !canTilt(durum, -1);
  $<HTMLButtonElement>('sag').disabled = !mesgul && !canTilt(durum, 1);
  const oynuyor = durum.status === 'play';
  sahne.parcaVer(oynuyor ? durum.piece : null, durum.col);
  sahne.sirada = oynuyor ? durum.next : null;
  sahne.onizleme = oynuyor && !mesgul ? preview(durum) : null;
  const yazi = ekran.acik ? '' : ipucu();
  if (yazi) $('ipucu').textContent = yazi;
  $('ipucu').classList.toggle('var', !!yazi);
}

// ---------- tur ----------

async function tur(f: (s: GameState) => TurnResult): Promise<void> {
  const once = durum, r = f(durum);
  if (!r.events.length) return;
  mesgul = true;
  bildirim = '';
  // Kayıt, animasyondan önce: tam o anda kapatılsa bile tur kaybolmaz.
  durum = r.state;
  let dolan: BoxRecord[] | null = null;
  const yeni: number[] = [];
  const bul = (lv: number): void => { if (lv > 0 && !defter.kesif.includes(lv)) { defter.kesif.push(lv); yeni.push(lv); } };
  for (const e of r.events) {
    if (e.t === 'land') e.cells.forEach((c) => bul(c.cell.lv));
    else if (e.t === 'merge') e.groups.forEach((g) => bul(g.to));
    else if (e.t === 'box') {
      if (gorulmedi('kutu')) bildirim = m().kutuCikti;
      gor('kutu');
      raf = [...raf, { levels: e.cells.map((c) => c.cell.lv), score: e.score }];
    } else if (e.t === 'tilt') gor('egme');
    else if (e.t === 'renew') {
      dolan = raf;
      if (dolan.length) defter.sarkilar = [{ vitrin: once.vitrin, kutular: dolan.map((k) => k.levels) }, ...defter.sarkilar].slice(0, 6);
      raf = [];
    }
  }
  if (once.turn >= 3) gor('ders');
  const buyukYeni = yeni.filter((l) => l > 3).sort((a, b) => b - a)[0];
  if (buyukYeni && !bildirim) bildirim = m().yeniLokum(lokumAdi(buyukYeni), seviyeYaz(buyukYeni));
  defter.rekor = Math.max(defter.rekor, durum.score);
  kaydet();

  sahne.onizleme = null;
  if (durum.maxLv >= sahne.enCok && durum.maxLv >= 11) { sahne.enCok = durum.maxLv + 1; void sahne.boya(); }
  $('ipucu').classList.remove('var');
  const bitti = sahne.oynat(r.events);
  // Mantık çoktan sonuçlandı: sıradaki parça animasyon sürerken bile taşınıp döndürülebilir.
  tazele();
  await bitti;
  mesgul = false;
  sahne.esitle(durum);
  if (dolan) { kuyruk.length = 0; await vitrinDoldu(once.vitrin, dolan); }
  if (durum.status === 'lastChance') kuyruk.length = 0;
  tazele();
  if (bildirim) { const b = bildirim; setTimeout(() => { if (bildirim === b) { bildirim = ''; tazele(); } }, 2600); }
  while (!mesgul && kuyruk.length) kuyruk.shift()!();
  if (!kuyruk.length) sahne.hiz = 1;
  if (ayarIste && !mesgul && !kuyruk.length) { ayarIste = false; ayarlar(); }
}

/** Vitrinin şarkısı: kutular rafta sırayla hoplayarak kendi ezgilerini çalar. */
const SARKI_SINIRI = 24;
function rafSarkisi(kutular: BoxRecord[], bitti: () => void): () => void {
  const n = Math.min(SARKI_SINIRI, arka.sigan(), kutular.length), ilk = kutular.length - n;
  return ses.sarki(kutular.slice(ilk).map((k) => k.levels), (i) => arka.zipla(ilk + i), bitti);
}

function vitrinDoldu(vitrin: number, kutular: BoxRecord[]): Promise<void> {
  return new Promise((ok) => {
    const enIyi = kutular.reduce<BoxRecord | null>((a, b) => (!a || b.score > a.score ? b : a), null);
    let dur: (() => void) | null = null;
    ekran.vitrinDoldu({ vitrin, puan: durum.score, kutular: kutular.map((k) => k.levels), enIyi: enIyi?.levels ?? null, buyuk: durum.maxLv }, (i, el) => {
      const caliyor = dur && el.textContent === m().durdur;
      dur?.(); dur = null;
      if (i === 'devam') { ekran.kapat(); arka.ayarla(raf.map((k) => k.levels)); ok(); return; }
      if (caliyor) return;
      const et = el.textContent!, bitti = () => { el.textContent = et; dur = null; };
      el.textContent = m().durdur;
      dur = i === 'sarki' ? rafSarkisi(kutular, bitti) : ses.sarki([enIyi!.levels], () => arka.zipla(kutular.indexOf(enIyi!)), bitti);
    });
  });
}

// ---------- hamleler ----------

/** Animasyon sürerken bırakma ve eğme sıraya girer; onlardan sonraki hamleler de sırasını bekler. */
function sirala(f: () => void, beklemeli: boolean): void {
  if (!mesgul || (!beklemeli && !kuyruk.length)) f();
  else if (kuyruk.length < 24) { kuyruk.push(f); sahne.hiz = 1.7; }
}
const hamle = (f: (s: GameState) => GameState) => sirala(() => { if (durum.status === 'play') { durum = f(durum); tazele(); } }, false);
const birak = () => sirala(() => void tur(drop), true);
const eg = (d: Dir) => sirala(() => void tur((s) => tilt(s, d)), true);

/** Animasyon ya da sırada bekleyen hamle varsa ayarlar onların hemen ardından açılır; dokunuş boşa gitmez. */
let ayarIste = false;
function ayarlar(): void {
  if (ekran.acik) return;
  if (mesgul || kuyruk.length) { ayarIste = true; return; }
  ekran.ayarlar(defter, () => { uygula(); vakitTazele(); kaydet(); }, (i) => {
    if (i === 'koleksiyon') { koleksiyon(); return; }
    if (i === 'nasil') { ekran.nasil(dokunmatik, (j) => { ekran.kapat(); if (j === 'geri') ayarlar(); else tazele(); }); return; }
    ekran.kapat();
    if (i === 'yeniEvet') { durum = newGame(tohum()); raf = []; bildirim = ''; arka.ayarla([]); sahne.esitle(durum); kaydet(); }
    tazele();
  });
  tazele();
}
function koleksiyon(): void {
  ekran.koleksiyon(defter, {
    nota: (lv) => ses.dinlet(lv),
    sarki: (k, bitti) => ses.sarki(k.slice(-SARKI_SINIRI), () => {}, bitti),
    geri: () => { ekran.kapat(); tazele(); },
  });
}

const tikla = (id: string, f: () => void): void => { $(id).addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); f(); }); };
tikla('sol', () => eg(-1));
tikla('sag', () => eg(1));
tikla('ayar', ayarlar);
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!ekran.acik) ayarlar();
  else if (['koleksiyon', 'ayarlar', 'nasil'].includes(ekran.acik)) { ekran.kapat(); tazele(); }
});

kontrolBagla($('sahne'), {
  kaydir: (d) => hamle((s) => moveTo(s, s.col + d)),
  sutuna: (x) => {
    const xs = durum.piece.at.map((a) => a[0]);
    const c = Math.round((x - sahne.ox) / sahne.hucre - 0.5 - (Math.min(...xs) + Math.max(...xs)) / 2);
    if (c !== durum.col || kuyruk.length) hamle((s) => moveTo(s, c));
  },
  dondur: () => { dondu = true; hamle(rotate); },
  birak, eg,
  egim: (k) => { sahne.egim = k; },
  hucre: () => sahne.hucre,
}, () => !ekran.acik);

// ---------- görünüm ----------

/** Ekranda hep duran yazılar; dil değişince yenilenir. */
function yazilar(): void {
  dilAyarla(defter.ayar.dil ?? cihazDili(navigator.languages));
  const t = m();
  document.documentElement.lang = dil();
  document.querySelector('meta[name=description]')!.setAttribute('content', t.tanitim);
  $('puanAd').textContent = t.puan; $('buyukAd').textContent = t.enBuyuk; $('siradaAd').textContent = t.sirada;
  for (const [id, ad] of [['ayar', t.ayarlar], ['sol', t.solaEg], ['sag', t.sagaEg], ['sahne', t.tepsi]]) $(id).setAttribute('aria-label', ad);
}

function uygula(): void {
  const a = defter.ayar;
  yazilar();
  ses.ayarla(a.efekt, a.muzik);
  sahne.azHareket = arka.azHareket = a.azHareket;
  const yuz = a.sayi ? 'rakam' : 'desen';
  if (sahne.yuz !== yuz) { sahne.yuz = yuz; void sahne.boya(); }
}

let vakit = vakitBul(defter.ayar.tema);
function yerles(): void {
  document.documentElement.dataset.vakit = vakit;
  const zemin = getComputedStyle(document.documentElement).getPropertyValue('--duvar').trim();
  document.querySelector('meta[name=theme-color]')!.setAttribute('content', zemin);
  sahne.gece = ekran.gece = vakit === 'gece';
  const w = $('sahne').clientWidth, h = $('sahne').clientHeight, genis = w >= 820 && h >= 520;
  const ust = $('ayar').getBoundingClientRect(), alt = $('egme').getBoundingClientRect();
  const y = genis ? h * 0.03 : ust.bottom + 4;
  const b = (genis ? h * 0.96 : alt.top - 8) - y;
  sahne.yerlestir({ x: genis ? w * 0.25 : 8, y, w: genis ? w * 0.5 : w - 16, h: b });
  const c = sahne.hucre, tepsiUst = sahne.oy - 7.05 * c;
  document.documentElement.style.setProperty('--yari', `${c * 2.75}px`);
  const r = $('siradaYer').getBoundingClientRect();
  sahne.siradaKutu = { x: r.x, y: r.y, w: r.width, h: r.height };
  $('ipucu').style.top = `${sahne.oy - 5.7 * c}px`;
  const rw = Math.min(4.3 * c, sahne.ox - c * 0.5 - 56 - 28);
  arka.yerlestir({
    w, h, tezgah: h * 0.82, genis,
    raflar: genis
      ? [{ x: sahne.ox - c * 0.25 - 56 - rw, y: h * 0.61, w: rw }, { x: sahne.ox + 5.25 * c + 56, y: h * 0.61, w: rw }]
      : [{ x: sahne.ox, y: tepsiUst - 1.98 * c, w: 5 * c }],
    kutuW: c * (genis ? 0.95 : 0.64), kutuH: c * (genis ? 0.6 : 0.43),
  }, vakit);
}
/** Saat ilerleyince ya da telefon açık/koyu temaya geçince görünüm oyun bölünmeden değişir. */
function vakitTazele(): void { const v = vakitBul(defter.ayar.tema); if (v !== vakit) { vakit = v; yerles(); sahne.tazele(); } }
setInterval(vakitTazele, 30_000);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', vakitTazele);
document.addEventListener('visibilitychange', vakitTazele);
new ResizeObserver(() => { if (hazir) { yerles(); sahne.tazele(); } }).observe($('sahne'));

let hazir = false;
sahne.enCok = Math.max(11, durum.maxLv + 1);
uygula();
if (!defter.acildi) {
  ekran.gece = vakit === 'gece';
  document.documentElement.dataset.vakit = vakit;
}
await document.fonts.load('700 40px Bricolage', '0123456789Hğ').catch(() => []);
hazir = true;
yerles();
sahne.esitle(durum);
arka.ayarla(raf.map((k) => k.levels));
tazele();
if (!defter.acildi) ekran.karsilama(() => { defter.acildi = true; ekran.kapat(); kaydet(); tazele(); });
(function don(t: number): void { arka.kare(t); requestAnimationFrame(don); })(performance.now());

void navigator.storage?.persist?.().catch(() => false);
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js').catch(() => {});
if (import.meta.env.DEV) {
  Object.assign(window, { pudra: {
    get durum() { return durum; }, get mesgul() { return mesgul; }, get raf() { return raf; }, sahne, arka, ses, defter,
    yukle: (s: GameState, r: BoxRecord[] = raf) => { durum = s; raf = r; sahne.enCok = Math.max(11, s.maxLv + 1); void sahne.boya(); arka.ayarla(r.map((k) => k.levels)); sahne.esitle(s); tazele(); },
  } });
}
