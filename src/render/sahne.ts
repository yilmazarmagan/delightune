import { m, sayi } from '../dil.ts';
import { KURAL } from '../rules.ts';
import type { Cell, GameEvent, GameState, Piece, Placed, StoneHit } from '../logic/types.ts';
import type { Preview } from '../logic/game.ts';
import { CERCEVE } from './lokumShader.ts';
import { etiket, kurdele, kutuRenk, type KutuRenk } from './kutu.ts';
import { renk, spriteHazirla, type Sprites, type Yuz } from './sprites.ts';

interface Ent { id: number; lv: number; x: number; y: number; s: number; a: number; sq: number; sv: number; yat: number; yv: number; lift: number; glow: number }
interface Puff { x: number; y: number; vx: number; vy: number; r: number; t: number; life: number; c: string }
interface Label { x: number; y: number; t: number; text: string; buyuk?: boolean }
interface Tween { t: number; d: number; f: (k: number) => void; done: () => void }
interface Kutu { y: number; kapak: number; kurdele: number; dx: number; sagda: boolean; renk: KutuRenk; levels: number[] }

/** Sahnenin ses ve arka plana haber verdiği anlar. */
export interface Anlar {
  inis(boy: number): void;
  nota(lv: number, x: number): void;
  birlesme(lv: number, zincir: number, x: number): void;
  solen(): void;
  kurdele(): void;
  kutuGitti(levels: number[], gained: boolean): void;
  tas(kirildi: boolean): void;
  egme(yon: number): void;
  yenile(): void;
}

const W = KURAL.sutun, H = KURAL.satir;
/** Rafın üstünde parçanın beklediği yer (hücre). */
const BEKLE = H + 0.55;
const inQuad = (k: number): number => k * k;
const outCubic = (k: number): number => 1 - (1 - k) ** 3;
const inOut = (k: number): number => k * k * (3 - 2 * k);

export class Sahne {
  private ctx: CanvasRenderingContext2D;
  private sprites: Sprites = new Map();
  private ents = new Map<number, Ent>();
  private puffs: Puff[] = [];
  private labels: Label[] = [];
  private tweens: Tween[] = [];
  private goo: { from: Ent; x: number; y: number; k: number; c: string }[] = [];
  private kutu: Kutu | null = null;
  private aci = 0;
  private zaman = 0;
  private son = 0;
  private nesil = 0;
  private olcu = 1;
  private parcaX = 2;
  private parcaA = 0;
  hucre = 50; ox = 0; oy = 0;
  hiz = 1;
  azHareket = false;
  enCok = 11;
  anlar: Anlar | null = null;
  private kirli = true;
  yuz: Yuz = 'rakam';
  gece = false;
  parca: Piece | null = null;
  col = 2;
  egim = 0;
  sirada: Piece | null = null;
  siradaKutu = { x: 0, y: 0, w: 0, h: 0 };
  onizleme: Preview | null = null;

  /** Tema renkleri; her karede yeniden okunmasın diye saklanır. */
  private tema = { kagit: '#fff', vurgu: '#c23b69' };
  private golgeler = new Map<number, HTMLCanvasElement>();
  private tuy = new Map<string, HTMLCanvasElement>();
  private canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    requestAnimationFrame(this.kare);
  }

  /** Tepsiyi verilen alana (CSS pikseli) ortalar. */
  yerlestir(alan: { x: number; y: number; w: number; h: number }): void {
    this.olcu = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.canvas.clientWidth * this.olcu);
    this.canvas.height = Math.round(this.canvas.clientHeight * this.olcu);
    this.hucre = Math.floor(Math.min(alan.w / (W + 0.5), alan.h / (H + 3.0)));
    this.ox = Math.round(alan.x + (alan.w - W * this.hucre) / 2);
    this.oy = Math.round(alan.y + alan.h - this.hucre * 0.3);
    const css = getComputedStyle(document.documentElement);
    this.tema = { kagit: css.getPropertyValue('--dugme').trim(), vurgu: css.getPropertyValue('--vurgu').trim() };
    this.golgeler.clear();
    void this.boya();
  }

  private golgeSprite(lv: number): HTMLCanvasElement {
    let c = this.golgeler.get(lv);
    if (c) return c;
    const h = this.hucre * this.olcu, n = Math.round(h * 1.6);
    c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d')!;
    // Şekil tuvalin dışında, yalnızca yumuşak gölgesi içeride kalır.
    g.shadowColor = renk(lv); g.shadowBlur = h * 0.2; g.shadowOffsetX = n * 2;
    g.beginPath(); g.roundRect(-n * 2 + h * 0.38, h * 0.42, h * 0.84, h * 0.84, h * 0.2); g.fill();
    this.golgeler.set(lv, c);
    return c;
  }

  /** Pudra bulutunun yumuşak tanesi. */
  private tuySprite(renk: string): HTMLCanvasElement {
    let c = this.tuy.get(renk);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, renk); r.addColorStop(0.35, renk + 'A0'); r.addColorStop(1, renk + '00');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    this.tuy.set(renk, c);
    return c;
  }

  async boya(): Promise<void> {
    const n = ++this.nesil;
    const s = await spriteHazirla(this.hucre * this.olcu, this.yuz, this.gece ? 0.84 : 1, () => n !== this.nesil, this.enCok);
    if (s) { this.sprites = s; this.kirli = true; }
  }

  /** Görüntüyü duruma eşitler (oyun açılırken ve her turun sonunda). */
  esitle(s: GameState): void {
    this.kirli = true;
    const eski = this.ents;
    this.ents = new Map();
    s.grid.forEach((r, y) => r.forEach((c, x) => {
      if (!c) return;
      const e = eski.get(c.id) ?? this.yeni(c, x, y);
      Object.assign(e, { x, y, lv: this.tip(c), s: 1, a: 1, lift: 0, glow: 0 });
      this.ents.set(c.id, e);
    }));
  }

  tazele(): void { this.kirli = true; }

  parcaVer(p: Piece | null, col: number): void {
    this.kirli = true;
    if (p && this.parca?.cells[0].id !== p.cells[0].id) { this.parcaX = col; this.parcaA = 0; }
    this.parca = p;
    this.col = col;
  }

  private tip = (c: Cell): number => (c.lv === 0 && c.hp === 1 ? -1 : c.lv);
  private yeni(c: Cell, x: number, y: number): Ent {
    return { id: c.id, lv: this.tip(c), x, y, s: 1, a: 1, sq: 0, sv: 0, yat: 0, yv: 0, lift: 0, glow: 0 };
  }

  private tween(ms: number, f: (k: number) => void): Promise<void> {
    return new Promise((done) => this.tweens.push({ t: 0, d: ms / 1000, f, done }));
  }

  // ---------- olay listesini oynatma ----------

  async oynat(events: GameEvent[]): Promise<void> {
    for (const e of events) {
      if (e.t === 'land') await this.inis(e.cells);
      else if (e.t === 'fall') {
        await this.dusur(e.moves.map((m) => ({ e: this.ents.get(m.id)!, x: m.to.x, y: m.to.y })));
      } else if (e.t === 'merge') await this.birles(e);
      else if (e.t === 'box') await this.paketle(e);
      else if (e.t === 'tilt') await this.egil(e);
      else if (e.t === 'renew') await this.yenile(e);
    }
  }

  private inis(cells: Placed[]): Promise<void> {
    const minDy = Math.min(...this.parca!.at.map((a) => a[1]));
    const list = cells.map((c, i) => {
      const e = this.yeni(c.cell, c.x, BEKLE + this.parca!.at[i][1] - minDy);
      this.ents.set(e.id, e);
      return { e, x: c.x, y: c.y };
    });
    this.parca = null;
    return this.dusur(list, cells.length);
  }

  private async dusur(list: { e: Ent; x: number; y: number }[], boy = 0): Promise<void> {
    let ilk = true;
    await Promise.all(list.map(({ e, y }) => {
      const y0 = e.y, d = y0 - y;
      return this.tween(60 + 62 * Math.sqrt(d), (k) => { e.y = y0 - d * inQuad(k); }).then(() => {
        if (ilk) { ilk = false; this.anlar?.inis(boy || Math.min(2, list.length)); }
        if (this.azHareket) return;
        e.sv += 2.2 + Math.sqrt(d) * 1.5;
        for (const o of this.ents.values()) {
          if (o === e || Math.abs(o.x - e.x) + Math.abs(o.y - e.y) >= 1.2 || o.lv <= 0) continue;
          o.sv += 0.9;
          o.yv += Math.sign(o.x - e.x) * 1.5;
        }
      });
    }));
  }

  private taslar(hits: StoneHit[]): void {
    for (const h of hits) {
      const e = this.ents.get(h.id);
      if (!e) continue;
      this.bulut(h.x, h.y, h.broken ? 16 : 5, '#FFFFFF');
      this.anlar?.tas(h.broken);
      if (h.broken) this.ents.delete(h.id);
      else { e.lv = -1; e.sv += 3; }
    }
  }

  private async birles(ev: Extract<GameEvent, { t: 'merge' }>): Promise<void> {
    const guc = Math.min(1, (ev.chain - 1) / 4);
    for (const g of ev.groups) for (const m of g.members) {
      const e = this.ents.get(m.id)!;
      if (m.x !== g.target.x || m.y !== g.target.y) this.goo.push({ from: e, x: g.target.x, y: g.target.y, k: 0, c: renk(g.lv) });
    }
    const start = this.goo.map((q) => ({ q, x: q.from.x, y: q.from.y }));
    await this.tween(150, (k) => {
      const v = inOut(k);
      for (const { q, x, y } of start) { q.from.x = x + (q.x - x) * v; q.from.y = y + (q.y - y) * v; q.from.s = 1 - 0.25 * v; q.k = v; }
    });
    this.goo = [];
    ev.groups.forEach((g, i) => { if (i < 3 && !g.solen) this.anlar?.birlesme(g.to, ev.chain, g.target.x); });
    const yeniler: Ent[] = [];
    for (const g of ev.groups) {
      for (const m of g.members) this.ents.delete(m.id);
      this.bulut(g.target.x, g.target.y, 7 + Math.round(guc * 8), '#FFFFFF');
      this.labels.push({ x: g.target.x, y: g.target.y + 0.5, t: 0, text: '+' + sayi(g.score) });
      if (g.solen) {
        this.anlar?.solen();
        this.labels.push({ x: (W - 1) / 2, y: 4.6, t: -1.6, text: m().solen, buyuk: true });
        for (let i = 0; i < 3; i++) this.bulut(g.target.x, g.target.y, 22, '#F2C75C', 1 + i * 0.9);
      }
      const e = this.yeni({ id: g.newId, lv: g.to }, g.target.x, g.target.y);
      if (!this.azHareket) e.sv = -5 - guc * 3;
      this.ents.set(e.id, e);
      yeniler.push(e);
    }
    this.taslar(ev.stones);
    if (ev.groups.some((g) => g.solen)) await this.tween(this.azHareket ? 300 : 900, () => {});
    await this.tween(170, (k) => { for (const e of yeniler) e.s = 0.72 + 0.28 * outCubic(k) + (0.1 + 0.08 * guc) * Math.sin(k * Math.PI); });
  }

  private async paketle(ev: Extract<GameEvent, { t: 'box' }>): Promise<void> {
    const sira = ev.cells.map((c) => this.ents.get(c.cell.id)!);
    const levels = ev.cells.map((c) => c.cell.lv);
    for (const [i, e] of sira.entries()) {
      if (!this.azHareket) e.sv -= 2.5;
      this.anlar?.nota(levels[i], i);
      await this.tween(85, (k) => { e.glow = Math.sin(Math.min(1, k * 1.2) * Math.PI / 2); });
    }
    const kalan = sira[ev.keep];
    const kutu: Kutu = { y: ev.y, kapak: 0, kurdele: 0, dx: 0, sagda: ev.keep < 3, renk: kutuRenk(levels), levels };
    this.kutu = kutu;
    await this.tween(230, (k) => { kutu.kapak = outCubic(k); kalan.lift = outCubic(k); for (const e of sira) e.glow = 1 - k; });
    for (const e of sira) if (e !== kalan) this.ents.delete(e.id);
    this.labels.push({ x: 2, y: ev.y + 1, t: 0, text: '+' + sayi(ev.score) });
    this.anlar?.kurdele();
    await this.tween(190, (k) => { kutu.kurdele = outCubic(k); });
    this.taslar(ev.stones);
    await this.tween(270, (k) => { kutu.dx = inQuad(k) * (this.canvas.clientWidth / 2 / this.hucre + 5); kalan.lift = 1 - inOut(k); });
    this.kutu = null;
    this.anlar?.kutuGitti(levels, ev.gained);
    if (!this.azHareket) kalan.sv += 2.5;
  }

  private async egil(ev: Extract<GameEvent, { t: 'tilt' }>): Promise<void> {
    const list = ev.moves.map((m) => ({ e: this.ents.get(m.id)!, x0: m.from.x, d: m.to.x - m.from.x }));
    const hedef = ev.dir * (this.azHareket ? 0.012 : 0.085);
    this.anlar?.egme(ev.dir);
    await this.tween(150, (k) => { this.aci = hedef * outCubic(k); });
    await Promise.all(list.map(({ e, x0, d }) => this.tween(120 + 85 * Math.sqrt(Math.abs(d)), (k) => { e.x = x0 + d * inQuad(k); })
      .then(() => { if (this.azHareket) return; e.sv -= 1.2 + Math.abs(d) * 0.3; e.yv += ev.dir * (2 + Math.abs(d) * 0.6); })));
    await this.tween(170, (k) => { this.aci = hedef * (1 - inOut(k)); });
  }

  /** Vitrin yenilenir: küçükler sırayla pudra olup uçar, büyükler parlar ve yerinde kalır. */
  private async yenile(ev: Extract<GameEvent, { t: 'renew' }>): Promise<void> {
    this.anlar?.yenile();
    const kalan = ev.kept.map((c) => this.ents.get(c.cell.id)!);
    void this.tween(500, (k) => { for (const e of kalan) e.glow = Math.sin(k * Math.PI); });
    const sira = [...ev.gone].sort((a, b) => b.y - a.y || a.x - b.x);
    await Promise.all(sira.map(async (c, i) => {
      const e = this.ents.get(c.cell.id)!;
      await this.tween(60 + i * 26, () => {});
      this.bulut(c.x, c.y, this.azHareket ? 2 : 6, '#FFFFFF');
      await this.tween(220, (k) => { e.s = 1 - 0.35 * k; e.a = 1 - k; });
      this.ents.delete(e.id);
    }));
    await this.tween(160, () => {});
  }

  private bulut(x: number, y: number, n: number, c: string, hiz = 1): void {
    if (this.azHareket) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random() * 1.5) * hiz;
      this.puffs.push({ x: x + 0.5, y: y + 0.45, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 0.4, r: 0.08 + Math.random() * 0.17, t: 0, life: (0.35 + Math.random() * 0.4) * (0.6 + hiz * 0.5), c });
    }
  }

  // ---------- kare ----------

  private kare = (now: number): void => {
    const dt = Math.min(0.034, (now - this.son) / 1000 || 0);
    this.son = now;
    this.zaman += dt;
    const step = dt * this.hiz;
    const biten: Tween[] = [];
    this.tweens = this.tweens.filter((t) => {
      t.t += step;
      t.f(Math.min(1, t.t / t.d));
      if (t.t < t.d) return true;
      biten.push(t);
      return false;
    });
    biten.forEach((t) => t.done());
    let canli = this.tweens.length + biten.length + this.puffs.length + this.labels.length > 0 || this.parcaA < 1;
    for (const e of this.ents.values()) {
      if (Math.abs(e.sq) + Math.abs(e.yat) + (Math.abs(e.sv) + Math.abs(e.yv)) / 18 < 0.0015) { e.sq = e.sv = e.yat = e.yv = 0; continue; }
      canli = true;
      e.sv += (-420 * e.sq - 10 * e.sv) * dt;
      e.sq += e.sv * dt;
      e.yv += (-300 * e.yat - 8 * e.yv) * dt;
      e.yat += e.yv * dt;
    }
    this.puffs = this.puffs.filter((p) => {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 1 - 4 * dt; p.vy = p.vy * (1 - 4 * dt) - 0.9 * dt;
      return p.t < p.life;
    });
    this.labels = this.labels.filter((l) => (l.t += dt) < (l.buyuk ? 0.5 : 0.9));
    const fark = this.col + this.egim * 0.3 - this.parcaX;
    if (Math.abs(fark) > 0.0015) { this.parcaX += fark * (1 - Math.exp(-28 * dt)); canli = true; }
    if (this.parca && this.onizleme?.merging.size && !this.azHareket) canli = true;
    this.parcaA = Math.min(1, this.parcaA + dt * 7);
    // Hiçbir şey kıpırdamıyorsa çizme: pil ve ısı.
    if (canli || this.kirli) { this.kirli = false; this.ciz(); }
    requestAnimationFrame(this.kare);
  };

  private sprite(lv: number, x: number, y: number, h: number, o: { s?: number; a?: number; sq?: number; yat?: number } = {}): void {
    const img = this.sprites.get(lv);
    const { ctx } = this;
    const sq = Math.max(-0.28, Math.min(0.28, o.sq ?? 0)), s = o.s ?? 1;
    const w = h * s * (1 + sq * 0.8), b = h * s * (1 - sq);
    // Taban sabit kalacak şekilde ezilir.
    const cx = x + h / 2, base = y - h * (1 - s) / 2;
    ctx.globalAlpha = o.a ?? 1;
    // Şeker taşı sert; yalnızca lokum yalpalar. Taban yerinde kalır, tepe gecikir.
    const yat = lv > 0 ? Math.max(-0.2, Math.min(0.2, o.yat ?? 0)) : 0;
    if (yat) { ctx.save(); ctx.transform(1, 0, -yat, 1, yat * base, 0); }
    if (img) ctx.drawImage(img, cx - w * CERCEVE / 2, base - b * (1 + CERCEVE) / 2, w * CERCEVE, b * CERCEVE);
    else {
      ctx.fillStyle = renk(lv);
      ctx.beginPath(); ctx.roundRect(cx - w * 0.46, base - b * 0.96, w * 0.92, b * 0.92, h * 0.17); ctx.fill();
    }
    if (yat) ctx.restore();
    ctx.globalAlpha = 1;
  }

  private ciz(): void {
    const { ctx, hucre: h, ox, oy } = this;
    ctx.setTransform(this.olcu, 0, 0, this.olcu, 0, 0);
    ctx.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
    const X = (x: number) => ox + x * h, Y = (y: number) => oy - y * h;

    ctx.save();
    ctx.translate(ox + W * h / 2, oy);
    ctx.rotate(this.aci);
    ctx.translate(-(ox + W * h / 2), -oy);
    this.tepsi();

    const nefes = this.azHareket ? 1.03 : 1 + 0.035 * Math.sin(this.zaman * 5);
    const on = this.parca ? this.onizleme : null;
    if (on) for (const c of on.cells) this.sprite(this.tip(c.cell), X(c.x), Y(c.y), h, { a: this.gece ? 0.36 : 0.32 });

    // Renkli yumuşak gölgeler
    for (const e of this.ents.values()) this.golge(e.lv, X(e.x), Y(e.y), h);
    for (const q of this.goo) {
      ctx.strokeStyle = q.c;
      ctx.lineCap = 'round';
      ctx.lineWidth = h * 0.62;
      ctx.beginPath(); ctx.moveTo(X(q.from.x + 0.5), Y(q.from.y + 0.46)); ctx.lineTo(X(q.x + 0.5), Y(q.y + 0.46)); ctx.stroke();
    }
    const ciz = (e: Ent) => {
      const nef = on?.merging.has(e.id) ? nefes : 1;
      this.sprite(e.lv, X(e.x), Y(e.y) - e.lift * h * 0.08, h, { s: e.s * nef * (1 + e.lift * 0.06), a: e.a, sq: e.sq, yat: e.yat });
      if (e.glow > 0) {
        ctx.globalAlpha = e.glow * 0.38; ctx.fillStyle = '#FFF8E6';
        ctx.beginPath(); ctx.roundRect(X(e.x) + h * 0.05, Y(e.y) - h * 0.95, h * 0.9, h * 0.9, h * 0.18); ctx.fill(); ctx.globalAlpha = 1;
      }
    };
    const sirali = [...this.ents.values()].sort((a, b) => a.y - b.y);
    for (const e of sirali) if (!e.lift) ciz(e);
    if (this.kutu) this.kutuCiz(this.kutu);
    for (const e of sirali) if (e.lift) ciz(e);

    for (const p of this.puffs) {
      const k = p.t / p.life, r = p.r * h * (1.3 + k * 1.6);
      ctx.globalAlpha = 0.6 * (1 - k);
      ctx.drawImage(this.tuySprite(p.c), X(p.x) - r, Y(p.y) - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (this.parca) {
      const minDy = Math.min(...this.parca.at.map((a) => a[1]));
      const a = outCubic(this.parcaA);
      this.parca.at.forEach(([dx, dy], i) => {
        const c = this.parca!.cells[i];
        this.sprite(this.tip(c), X(this.parcaX + dx), Y(BEKLE + dy - minDy) - (1 - a) * h * 0.4, h, { a, s: on?.merging.has(c.id) ? nefes : 1, yat: this.azHareket ? 0 : (this.parcaX - this.col - this.egim * 0.3) * 0.22 });
      });
    }
    if (this.sirada) this.kucukParca(this.sirada, this.siradaKutu);

    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.round(h * 0.32)}px Bricolage`;
    for (const l of this.labels) {
      if (l.buyuk) {
        const k = Math.min(1, (l.t + 1.6) * 2.4);
        ctx.save();
        ctx.globalAlpha = Math.min(k, l.t > 0 ? 1 - l.t / 0.5 : 1);
        ctx.font = `800 ${Math.round(h * (0.95 + 0.12 * outCubic(k)))}px Bricolage`;
        ctx.lineWidth = 10; ctx.lineJoin = 'round'; ctx.strokeStyle = this.tema.kagit; ctx.fillStyle = '#B9811C';
        ctx.strokeText(l.text, X(l.x + 0.5), Y(l.y)); ctx.fillText(l.text, X(l.x + 0.5), Y(l.y));
        ctx.restore();
        continue;
      }
      const k = l.t / 0.9;
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
      ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = this.tema.kagit; ctx.fillStyle = this.tema.vurgu;
      const x = X(l.x + 0.5), y = Y(l.y + 0.35 + outCubic(k) * 0.7);
      ctx.strokeText(l.text, x, y); ctx.fillText(l.text, x, y);
    }
    ctx.globalAlpha = 1;
  }

  private kucukParca(p: Piece, r: { x: number; y: number; w: number; h: number }): void {
    const xs = p.at.map((a) => a[0]), ys = p.at.map((a) => a[1]);
    const w = Math.max(...xs) - Math.min(...xs) + 1, b = Math.max(...ys) - Math.min(...ys) + 1;
    const h = Math.min(r.w / 3, r.h / 2, this.hucre * 0.7);
    p.at.forEach(([dx, dy], i) => this.sprite(this.tip(p.cells[i]),
      r.x + (r.w - w * h) / 2 + (dx - Math.min(...xs)) * h, r.y + (r.h + b * h) / 2 - (dy - Math.min(...ys)) * h, h));
  }

  private golge(lv: number, x: number, y: number, h: number): void {
    const { ctx } = this;
    ctx.globalAlpha = this.gece ? 0.3 : 0.5;
    ctx.drawImage(this.golgeSprite(lv), x - h * 0.24, y - h * 1.2, h * 1.6, h * 1.6);
    ctx.globalAlpha = 1;
  }

  /** Üstü açık ahşap tepsi. Kenarının bittiği yer 7. satırın sınırıdır. */
  private tepsi(): void {
    const { ctx, hucre: h, ox, oy } = this;
    const k = h * 0.17, p = h * 0.05, r = h * 0.3;
    const x = ox - p, y = oy - H * h - p, w = W * h + p * 2, b = H * h + p * 2;
    ctx.fillStyle = this.gece ? '#0000004d' : '#0000001c';
    ctx.beginPath(); ctx.ellipse(ox + W * h / 2, oy + k + p + h * 0.03, w * 0.55, h * 0.13, 0, 0, 7); ctx.fill();
    const ahsap = ctx.createLinearGradient(x - k, 0, x + w + k, 0);
    const [a1, a2] = this.gece ? ['#7A6048', '#5E4936'] : ['#E3C39A', '#CDA679'];
    ahsap.addColorStop(0, a1); ahsap.addColorStop(1, a2);
    ctx.fillStyle = ahsap;
    ctx.beginPath(); ctx.roundRect(x - k, y, w + k * 2, b + k, [k * 0.5, k * 0.5, r + k, r + k]); ctx.fill();
    ctx.fillStyle = this.gece ? '#2A3634e6' : '#F7F4EED6';
    ctx.beginPath(); ctx.roundRect(x, y - 1, w, b + 1, [0, 0, r, r]); ctx.fill();
    ctx.fillStyle = this.gece ? '#FFFFFF06' : '#7A5A3A08';
    for (let i = 1; i < W; i += 2) ctx.fillRect(ox + i * h, y, h, b - p);
  }

  /** Karton kutu: tabandan ve kapaktan kapanır, kurdele bağlanır, kayar gider. */
  private kutuCiz(q: Kutu): void {
    const { ctx, hucre: h } = this;
    const x = this.ox + q.dx * h - h * 0.06, w = W * h + h * 0.12, yb = this.oy - q.y * h + h * 0.04, b = h * 1.06;
    const yari = b * 0.5 * q.kapak;
    ctx.save();
    ctx.fillStyle = q.renk.govde;
    ctx.beginPath(); ctx.roundRect(x, yb - yari, w, yari, [0, 0, h * 0.1, h * 0.1]); ctx.fill();
    ctx.fillStyle = q.renk.kapak;
    ctx.beginPath(); ctx.roundRect(x - h * 0.03, yb - b, w + h * 0.06, yari + 1, [h * 0.1, h * 0.1, 0, 0]); ctx.fill();
    if (q.kurdele > 0) kurdele(ctx, x + w * (q.sagda ? 0.8 : 0.2), yb - b, b, h, q.renk, q.kurdele);
    if (q.kurdele > 0) {
      ctx.globalAlpha = Math.min(1, q.kurdele * 1.6);
      etiket(ctx, q.levels, x + w / 2, yb - b * 0.29, h * 0.6, w * 0.4, q.renk);
    }
    ctx.restore();
  }
}
