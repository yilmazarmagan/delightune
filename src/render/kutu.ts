import { lokum } from '../lokumlar.ts';
import { kisa } from './rakam.ts';

const ayir = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const karistir = (a: string, b: string, t: number): string => {
  const p = ayir(a), q = ayir(b);
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
export interface KutuRenk { govde: string; kapak: string; kurdele: string; koyu: string }
/** Kutunun rengi içindeki en büyük lokumdan gelir. */
export function kutuRenk(levels: number[]): KutuRenk {
  const c = lokum(Math.max(...levels)).renk;
  return { govde: karistir(c, '#F6EEE6', 0.68), kapak: karistir(c, '#FBF6F0', 0.8), kurdele: karistir(c, '#3A1420', 0.22), koyu: karistir(c, '#2A1018', 0.5) };
}

/** Kurdele: dikey şerit ve fiyonk. `k` 0..1 bağlanma. */
export function kurdele(ctx: CanvasRenderingContext2D, x: number, ust: number, b: number, boy: number, r: KutuRenk, k: number): void {
  const kw = boy * 0.15;
  ctx.fillStyle = r.kurdele;
  ctx.fillRect(x - kw / 2, ust, kw, b * Math.min(1, k * 1.4));
  if (k < 0.3) return;
  const s = (k - 0.3) / 0.7 * boy * 0.3, y = ust + b * 0.36;
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + d * s * 0.6, y - s * 1.15, x + d * s * 1.75, y - s * 0.8, x + d * s * 1.5, y + s * 0.05);
    ctx.bezierCurveTo(x + d * s * 1.35, y + s * 0.65, x + d * s * 0.5, y + s * 0.4, x, y);
    ctx.fill();
  }
  ctx.fillStyle = r.koyu;
  ctx.beginPath(); ctx.arc(x, y, s * 0.27, 0, 7); ctx.fill();
}

/** Kutunun etiketi: içindeki en büyük sayı. `en` genişliğine sığacak kadar küçülür. */
export function etiket(ctx: CanvasRenderingContext2D, levels: number[], x: number, y: number, boy: number, en: number, r: KutuRenk): void {
  const yazi = kisa(Math.max(...levels));
  ctx.fillStyle = r.koyu; ctx.textAlign = 'center';
  ctx.font = `700 ${boy}px Bricolage`;
  const g = ctx.measureText(yazi).width;
  if (g > en) ctx.font = `700 ${boy * en / g}px Bricolage`;
  ctx.fillText(yazi, x, y);
}

/** Raftaki küçük, kapalı kutu. (x, y) sol alt köşe. */
export function rafKutusu(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, levels: number[]): void {
  const r = kutuRenk(levels), kap = h * 0.36;
  ctx.fillStyle = r.govde;
  ctx.beginPath(); ctx.roundRect(x, y - h + kap * 0.5, w, h - kap * 0.5, h * 0.07); ctx.fill();
  ctx.fillStyle = '#0000000f';
  ctx.fillRect(x, y - h + kap, w, h * 0.05);
  ctx.fillStyle = r.kapak;
  ctx.beginPath(); ctx.roundRect(x - w * 0.025, y - h, w * 1.05, kap, h * 0.07); ctx.fill();
  kurdele(ctx, x + w * 0.76, y - h, h, h * 0.8, r, 1);
  etiket(ctx, levels, x + w * 0.31, y - h * 0.15, h * 0.44, w * 0.5, r);
}
