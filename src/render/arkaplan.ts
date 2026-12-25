/**
 * Vitrinin arkası: duvara vuran, saate göre değişen pencere ışığı, içinde sallanan dal gölgesi,
 * ışıkta süzülen pudra ve paketlenen kutuların dizildiği raf.
 * Işık çok küçük bir tuvale çizilip büyütülür: yumuşaklık bedavaya gelir, telefon ısınmaz.
 */
import type { Vakit } from '../vakit.ts';
import { rafKutusu } from './kutu.ts';

export interface Raf { x: number; y: number; w: number }
export interface Yerlesim { w: number; h: number; tezgah: number; raflar: Raf[]; kutuW: number; kutuH: number; genis: boolean }

interface Isik { renk: string; g: number; x: number; y: number; egik: number; en: number; boy: number }
const ISIK: Record<Vakit, Isik> = {
  sabah: { renk: '255,247,218', g: 0.8, x: 0.2, y: 0.08, egik: 0.32, en: 0.34, boy: 0.62 },
  gunduz: { renk: '255,253,244', g: 0.95, x: 0.42, y: 0.04, egik: 0.16, en: 0.36, boy: 0.56 },
  aksam: { renk: '255,205,140', g: 0.85, x: 0.3, y: 0.2, egik: -0.42, en: 0.4, boy: 0.6 },
  gece: { renk: '150,180,190', g: 0.15, x: 0.5, y: 0.05, egik: -0.24, en: 0.32, boy: 0.6 },
};
const KUC = 7, ORTA = 3;

interface Toz { x: number; y: number; r: number; f: number }

export class ArkaPlan {
  vakit: Vakit = 'gunduz';
  azHareket = false;
  kutular: number[][] = [];
  private y: Yerlesim | null = null;
  private kucuk = document.createElement('canvas');
  private minik = document.createElement('canvas');
  private son = 0;
  private ruzgar = 0;
  private t = 0;
  private toz: Toz[] = Array.from({ length: 16 }, () => ({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random(), f: Math.random() * 7 }));
  private hop = new Map<number, number>();
  private dpr = 1;
  private rafKirli = true;
  private isikC: HTMLCanvasElement;
  private rafC: HTMLCanvasElement;
  constructor(isikC: HTMLCanvasElement, rafC: HTMLCanvasElement) { this.isikC = isikC; this.rafC = rafC; }

  yerlestir(y: Yerlesim, vakit: Vakit): void {
    this.y = y; this.vakit = vakit;
    this.dpr = Math.min(3, devicePixelRatio || 1);
    this.isikC.width = Math.ceil(y.w / ORTA); this.isikC.height = Math.ceil(y.h / ORTA);
    this.kucuk.width = Math.ceil(y.w / KUC); this.kucuk.height = Math.ceil(y.h / KUC);
    this.minik.width = Math.ceil(this.kucuk.width / 1.45); this.minik.height = Math.ceil(this.kucuk.height / 1.45);
    this.rafC.width = Math.round(y.w * this.dpr); this.rafC.height = Math.round(y.h * this.dpr);
    this.rafKirli = true;
    this.isikCiz();
  }
  /** Tepsi eğilince dal ve pudra o yana savrulur. */
  es(d: number): void { this.ruzgar += d; }
  ayarla(kutular: number[][]): void { this.kutular = kutular.map((k) => [...k]); this.hop.clear(); this.rafKirli = true; }
  ekle(k: number[]): void { this.kutular.push([...k]); this.hop.set(this.kutular.length - 1, 0); this.rafKirli = true; }
  zipla(i: number): void { this.hop.set(i, 0); }

  /** Rafta görünen ilk kutunun dizini. */
  private ilk(): number { return Math.max(0, this.kutular.length - this.sigan()); }
  sigan(): number {
    const { y } = this;
    return y ? y.raflar.reduce((a, r) => a + this.sirada(r) * (y.genis ? 3 : 2), 0) : 0;
  }
  private sirada(r: Raf): number { return Math.max(1, Math.floor(r.w / (this.y!.kutuW * 1.12))); }

  kare(now: number): void {
    const dt = Math.min(0.1, (now - this.son) / 1000);
    // Işık sakin aktığı için saniyede ~24 kare yeter.
    if (!this.azHareket && dt >= 0.04) {
      this.son = now; this.t += dt;
      this.ruzgar *= Math.exp(-dt * 1.1);
      this.isikCiz();
    }
    if (this.hop.size) {
      for (const [i, t] of this.hop) { const n = t + 1 / 60 * 2.6; if (n >= 1) this.hop.delete(i); else this.hop.set(i, n); }
      this.rafKirli = true;
    }
    if (this.rafKirli) { this.rafKirli = false; this.rafCiz(); }
  }

  private isikCiz(): void {
    const { y } = this;
    if (!y) return;
    const k = this.kucuk.getContext('2d')!, L = ISIK[this.vakit];
    const W = this.kucuk.width, H = this.kucuk.height, u = Math.min(W, H);
    k.globalCompositeOperation = 'source-over';
    k.clearRect(0, 0, W, H);
    // Pencere: altı göz, duvara eğik vuruyor
    const en = Math.max(u * 0.62, W * L.en), boy = H * L.boy, x0 = W * L.x, y0 = H * L.y;
    k.save();
    k.transform(1, 0.06 * Math.sign(L.egik), -L.egik, 1, x0 + L.egik * boy * 0.5, y0);
    const g = k.createLinearGradient(0, 0, 0, boy);
    g.addColorStop(0, `rgba(${L.renk},${L.g})`); g.addColorStop(1, `rgba(${L.renk},${L.g * 0.45})`);
    k.fillStyle = g;
    const ara = u * 0.028;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) k.fillRect(i * (en / 2 + ara), j * (boy / 3 + ara), en / 2 - ara, boy / 3 - ara);
    k.restore();

    // Dal: ışığın yokluğu
    k.globalCompositeOperation = 'destination-out';
    this.dal(k, x0 + en * 1.02, y0 - u * 0.04, u * 0.72, 2.42, 0);
    this.dal(k, x0 - en * 0.05, y0 + boy * 0.42, u * 0.5, 0.35, 2.1);
    k.globalCompositeOperation = 'source-over';

    if (this.vakit === 'gece') this.lamba(k, W, H, u);

    const b = this.isikC.getContext('2d')!, bw = this.isikC.width, bh = this.isikC.height;
    b.clearRect(0, 0, bw, bh);
    b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high';
    // Küçült, sonra adım adım büyüt: her tarayıcıda çalışan ucuz ve bantsız bulanıklık
    const m = this.minik.getContext('2d')!;
    m.imageSmoothingEnabled = k.imageSmoothingEnabled = true;
    for (let i = 0; i < 4; i++) {
      m.clearRect(0, 0, this.minik.width, this.minik.height);
      m.drawImage(this.kucuk, 0, 0, this.minik.width, this.minik.height);
      k.clearRect(0, 0, W, H);
      k.drawImage(this.minik, 0, 0, W, H);
    }
    b.drawImage(this.kucuk, 0, 0, bw, bh);
    // Işıkta süzülen pudra
    b.fillStyle = this.vakit === 'gece' ? '#F3DDB4' : '#FFFFFF';
    for (const p of this.toz) {
      if (!this.azHareket) {
        p.x += (0.0002 * Math.sin(this.t * 0.4 + p.f) + this.ruzgar * 0.0045 * p.r);
        p.y += 0.00042 * p.r;
      }
      p.x = (p.x + 1) % 1; p.y %= 1;
      b.globalAlpha = (this.vakit === 'gece' ? 0.22 : 0.75) * (0.5 + 0.5 * Math.sin(this.t * 0.7 + p.f));
      b.beginPath(); b.arc(p.x * bw, p.y * y.tezgah / y.h * bh, p.r * (y.genis ? 0.95 : 0.7), 0, 7); b.fill();
    }
    b.globalAlpha = 1;
  }

  private dal(k: CanvasRenderingContext2D, x: number, y: number, boy: number, aci: number, faz: number): void {
    const s = Math.sin(this.t * 0.55 + faz) * 0.045 + Math.sin(this.t * 1.27 + faz * 2) * 0.018 + this.ruzgar * 0.11;
    k.save();
    k.translate(x, y); k.rotate(aci + s);
    k.fillStyle = 'rgba(0,0,0,0.72)'; k.strokeStyle = 'rgba(0,0,0,0.6)';
    k.lineWidth = Math.max(0.6, boy * 0.014); k.lineCap = 'round';
    k.beginPath(); k.moveTo(0, 0); k.quadraticCurveTo(boy * 0.5, boy * 0.1, boy, 0); k.stroke();
    for (let i = 1; i <= 10; i++) {
      const p = i / 10.4, yan = i % 2 ? 1 : -1, by = 0.4 * boy * p * (1 - p);
      const l = boy * (0.24 - 0.11 * p), a = yan * (0.75 - 0.2 * p) + Math.sin(this.t * 0.9 + i * 1.7 + faz) * 0.07 + s;
      k.save();
      k.translate(boy * p, by * 0.5); k.rotate(a);
      k.beginPath(); k.moveTo(0, 0);
      k.quadraticCurveTo(l * 0.45, -l * 0.3, l, 0); k.quadraticCurveTo(l * 0.45, l * 0.3, 0, 0); k.fill();
      k.restore();
    }
    k.restore();
  }

  /** Gece: rafın üstüne düşen kısık, sıcak lamba ışığı. */
  private lamba(k: CanvasRenderingContext2D, W: number, H: number, u: number): void {
    for (const [x, y, r, a] of this.y!.genis ? [[0.17, 0.3, 0.62, 0.2], [0.83, 0.3, 0.62, 0.2]] : [[0.5, 0.06, 0.95, 0.2]]) {
      const g = k.createRadialGradient(W * x, H * y, 0, W * x, H * y, u * r);
      g.addColorStop(0, `rgba(240,178,104,${a})`); g.addColorStop(0.5, `rgba(214,140,84,${a * 0.4})`); g.addColorStop(1, 'rgba(200,120,80,0)');
      k.fillStyle = g; k.fillRect(0, 0, W, H);
    }
  }

  private rafCiz(): void {
    const { y } = this;
    if (!y) return;
    const c = this.rafC.getContext('2d')!, gece = this.vakit === 'gece';
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, y.w, y.h);
    const kal = y.genis ? 9 : 5;
    for (const r of y.raflar) {
      c.fillStyle = gece ? '#00000050' : '#5a3a2020';
      c.beginPath(); c.roundRect(r.x + 4, r.y + kal, r.w, kal * 1.1, 3); c.fill();
      const g = c.createLinearGradient(0, r.y, 0, r.y + kal);
      g.addColorStop(0, gece ? '#8A6D50' : '#E9CDA8'); g.addColorStop(1, gece ? '#5E4936' : '#CDA679');
      c.fillStyle = g;
      c.beginPath(); c.roundRect(r.x, r.y, r.w, kal, 2); c.fill();
    }
    // Kutular bütün rafların önce alt katını, sonra üst katlarını doldurur.
    let i = this.ilk();
    for (let kat = 0; kat < (y.genis ? 3 : 2); kat++) for (const r of y.raflar) {
      const n = this.sirada(r), adim = r.w / n;
      for (let yan = 0; yan < n && i < this.kutular.length; yan++, i++) {
        const t = this.hop.get(i), zip = t === undefined ? 0 : Math.sin(t * Math.PI) * y.kutuH * 0.45;
        const kay = ((i * 37) % 5 - 2) * y.kutuW * 0.012;
        c.globalAlpha = gece ? 0.74 : 1;
        rafKutusu(c, r.x + yan * adim + (adim - y.kutuW) / 2 + kay, r.y - kat * y.kutuH * 1.03 - zip, y.kutuW, y.kutuH, this.kutular[i]);
        c.globalAlpha = 1;
      }
    }
  }
}
