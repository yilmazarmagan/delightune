import { AD, dil, m, sayi, type Dil } from '../dil.ts';
import type { Defter } from '../kayit.ts';
import { lokumAdi, SERI } from '../lokumlar.ts';
import { deger, kisa } from '../render/rakam.ts';
import { tekSprite } from '../render/sprites.ts';
import { KURAL } from '../rules.ts';
import type { Tema } from '../vakit.ts';

/** Büyük sayılar kısalır; 2^40 gibi uçlarda da taşmaz. */
export const seviyeYaz = (lv: number): string => (lv <= 19 ? sayi(deger(lv)) : kisa(lv));

type Is = (is: string, el: HTMLElement) => void;

/** Tek bir perde: ya bütün ekranı kaplar ya da tepsinin üstünde küçük bir levha olur. */
export class Ekranlar {
  private perde = document.getElementById('perde')!;
  private levha = document.getElementById('levha')!;
  private is: Is = () => {};
  acik = '';
  gece = false;
  private klavye = false;

  constructor() {
    window.addEventListener('keydown', () => { this.klavye = true; }, true);
    window.addEventListener('pointerdown', () => { this.klavye = false; }, true);
    this.perde.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-is]');
      if (b) this.is(b.dataset.is!, b);
    });
  }

  private goster(ad: string, tur: 'tam' | 'alt', html: string, is: Is): void {
    this.acik = ad; this.is = is;
    this.perde.className = tur;
    this.levha.innerHTML = html;
    this.levha.scrollTop = 0;
    this.perde.hidden = false;
    for (const el of this.levha.querySelectorAll<HTMLElement>('[data-lokum]')) {
      el.replaceWith(tekSprite(+el.dataset.lokum!, +el.dataset.boy!, { yuz: el.dataset.yuz === 'desen' ? 'desen' : 'rakam', isik: this.gece ? 0.84 : 1, pudrali: el.dataset.pudra === '1' }));
    }
    document.body.classList.toggle('perdeli', tur === 'tam');
    // Odak yalnızca klavye kullanana gerekir; dokunana çerçeve göstermeyelim.
    if (this.klavye) this.levha.querySelector<HTMLElement>('.ana')?.focus({ preventScroll: true });
  }
  kapat(): void { this.acik = ''; document.body.classList.remove('perdeli'); this.perde.hidden = true; this.levha.innerHTML = ''; }

  karsilama(basla: () => void): void {
    this.goster('karsilama', 'tam', `<div class="karsi"><img src="./logo.png" alt="" width="176" height="176">
      <h1 id="baslik">${AD}</h1>
      <p class="soluk">${m().karsilama}</p>
      <div class="dugmeler"><button class="d ana" data-is="basla">${m().basla}</button></div></div>`, basla);
  }

  /** Oyun süresiz olduğu için duraklatma yok; düğme doğrudan buraya açılır. */
  ayarlar(d: Defter, degis: () => void, is: Is): void {
    type Anahtar = Exclude<keyof Defter['ayar'], 'tema' | 'dil'>;
    const t = m();
    const secim = (k: 'tema' | 'dil', ad: string, simdi: string, liste: [string, string][]) => `<div class="satir"><span id="${k}Ad">${ad}</span><div class="secim" role="radiogroup" aria-labelledby="${k}Ad">${liste.map(([deger, yazi]) =>
      `<button role="radio" aria-checked="${deger === simdi}" data-is="${k}" data-deger="${deger}"${k === 'dil' ? ` lang="${deger}"` : ''}>${yazi}</button>`).join('')}</div></div>`;
    const satir = (k: Anahtar, ad: string, alt: string) =>
      `<button class="satir" role="switch" aria-checked="${d.ayar[k]}" data-is="${k}"><span>${ad}<small>${alt}</small></span><i class="anahtar"></i></button>`;
    this.goster('ayarlar', 'tam', `<h1 id="baslik">${t.ayarlar}</h1><div>
      ${satir('muzik', t.muzik, t.muzikAlt)}
      ${satir('efekt', t.efekt, t.efektAlt)}
      ${satir('sayi', t.sayiAyar, t.sayiAlt)}
      ${satir('azHareket', t.azHareket, t.azHareketAlt)}
      ${secim('tema', t.tema, d.ayar.tema, [['sistem', t.sistem], ['acik', t.acik], ['koyu', t.koyu]])}
      ${secim('dil', t.dil, dil(), [['tr', 'Türkçe'], ['en', 'English']])}</div>
      <div class="dugmeler"><button class="d ana" data-is="devam">${t.oyunaDon}</button>
      <div class="ikili"><button class="d" data-is="nasil">${t.nasil}</button><button class="d" data-is="koleksiyon">${t.koleksiyon}</button></div>
      <button class="d sade" data-is="yeni">${t.bastan}</button></div>`, (i, el) => {
      if (i === 'yeni') { el.dataset.is = 'yeniEvet'; el.textContent = t.bastanEmin; return; }
      if (i === 'tema') {
        d.ayar.tema = el.dataset.deger as Tema;
        for (const b of el.parentElement!.children) b.setAttribute('aria-checked', String(b === el));
        degis();
        return;
      }
      if (i === 'dil') {
        d.ayar.dil = el.dataset.deger as Dil;
        degis();
        const y = this.levha.scrollTop;
        this.ayarlar(d, degis, is);
        this.levha.scrollTop = y;
        return;
      }
      if (!(i in d.ayar)) { is(i, el); return; }
      const k = i as Anahtar;
      d.ayar[k] = !d.ayar[k];
      el.setAttribute('aria-checked', String(d.ayar[k]));
      degis();
    });
  }

  /** Kuralların tamamı, her biri küçük bir örnekle. Sayılar ayar dosyasından gelir. */
  nasil(dokunmatik: boolean, is: Is): void {
    const l = (...lv: number[]): string => lv.map((n) => `<i data-lokum="${n}" data-boy="38"></i>`).join('');
    const ok = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
    const kural = (ad: string, ornek: string, yazi: string): string =>
      `<section class="kural"><h2>${ad}</h2>${ornek ? `<div class="ornek" aria-hidden="true">${ornek}</div>` : ''}<p>${yazi}</p></section>`;
    const { egme, vitrin } = KURAL, t = m();
    this.goster('nasil', 'tam', `<h1 id="baslik">${t.nasil}</h1>
      ${kural(t.yerlestir, '', t.yerlestirAlt(dokunmatik))}
      ${kural(t.birlestir, l(2, 2) + ok + l(3), t.birlestirAlt)}
      ${kural(t.kutula, l(1, 2, 3, 4, 5), t.kutulaAlt)}
      ${kural(t.eg, '', t.egAlt(dokunmatik, egme.kutuBasina, egme.enFazla))}
      ${kural(t.tas, l(0) + ok + l(-1), t.tasAlt)}
      ${kural(t.vitrinDolunca, '', t.vitrinDoluncaAlt(vitrin.kalan))}
      <div class="dugmeler"><button class="d ana" data-is="devam">${t.oyunaDon}</button><button class="d sade" data-is="geri">${t.ayarlaraDon}</button></div>`, is);
  }

  koleksiyon(d: Defter, o: { nota(lv: number): void; sarki(kutular: number[][], bitti: () => void): () => void; geri(): void }): void {
    const t = m();
    const otesi = [...new Set(d.kesif.filter((l) => l > SERI))].sort((a, b) => a - b);
    const seri = [...Array.from({ length: SERI }, (_, i) => i + 1), ...otesi];
    const boy = Math.min(74, Math.floor((Math.min(innerWidth, 460) - 48) / 4) - 10);
    const say = seri.filter((l) => l <= SERI && d.kesif.includes(l)).length;
    this.goster('koleksiyon', 'tam', `<h1 id="baslik">${t.koleksiyon}</h1>
      <p class="soluk">${say === SERI ? t.hepsi : t.kacTane(say, SERI)} ${t.dokunCalsin}</p>
      <div class="izgara">${seri.map((lv) => d.kesif.includes(lv)
        ? `<button data-is="lokum" data-lv="${lv}" aria-label="${lokumAdi(lv)}, ${deger(lv)}"><i data-lokum="${lv}" data-boy="${boy}" data-yuz="desen"></i>${lokumAdi(lv)}<b>${seviyeYaz(lv)}</b></button>`
        : `<button data-is="bos" aria-label="${t.kesfedilmedi}"><i data-lokum="${lv}" data-boy="${boy}" data-pudra="1"></i><span class="soluk">${t.pudrali}</span></button>`).join('')}</div>
      ${d.sarkilar.length ? `<h2>${t.sarkilar}</h2>${d.sarkilar.map((s, i) => `<button class="satir" data-is="sarki" data-i="${i}"><span>${t.vitrinNo(s.vitrin)}<small>${t.kutuSayisi(s.kutular.length)}</small></span><span class="et">${t.dinle}</span></button>`).join('')}` : ''}
      <div class="dugmeler"><button class="d ana" data-is="geri">${t.oyunaDon}</button></div>`, (() => {
      let dur: (() => void) | null = null;
      return (i: string, el: HTMLElement) => {
        if (i === 'lokum' || i === 'bos') { el.classList.add('bas'); setTimeout(() => el.classList.remove('bas'), 90); if (i === 'lokum') o.nota(+el.dataset.lv!); }
        else if (i === 'sarki') {
          const et = el.querySelector('.et')!, calan = et.textContent === t.durdur;
          dur?.(); dur = null;
          if (!calan) { et.textContent = t.durdur; dur = o.sarki(d.sarkilar[+el.dataset.i!].kutular, () => { et.textContent = t.dinle; }); }
        } else { dur?.(); dur = null; o.geri(); }
      };
    })());
  }

  vitrinDoldu(o: { vitrin: number; puan: number; kutular: number[][]; enIyi: number[] | null; buyuk: number }, is: Is): void {
    const t = m();
    this.goster('vitrin', 'alt', `<h1 id="baslik">${t.vitrinDoldu(o.vitrin)}</h1><b class="buyuk">${sayi(o.puan)}</b>
      <p class="soluk">${t.vitrinOzet(o.kutular.length, seviyeYaz(o.buyuk), KURAL.vitrin.kalan)}</p>
      <div class="dugmeler">${o.kutular.length ? `<button class="d" data-is="sarki">${t.sarkiyiDinle}</button>` : ''}
      ${o.enIyi && o.kutular.length > 1 ? `<button class="d" data-is="enIyi">${t.enIyiEzgi}</button>` : ''}
      <button class="d ana" data-is="devam">${t.yeniVitrin}</button></div>`, is);
  }
}
