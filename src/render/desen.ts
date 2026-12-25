/**
 * Jölenin içindeki desenler. Her biri (x, y) ∈ [-1, 1] ön yüz düzleminde bir maske ve renk verir.
 * `soft` maskenin kenar yumuşaklığıdır; gölge için aynı desen daha yumuşak örneklenir.
 */
export type RGB = [number, number, number];
export const lin = (hex: string): RGB => {
  const v = parseInt(hex.slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255].map((c) => (c / 255) ** 2.2) as RGB;
};
export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Math.hypot'tan çok daha hızlı. */
const hyp = (a: number, b: number): number => Math.sqrt(a * a + b * b);

export interface Sample { a: number; c: RGB }
const out: Sample = { a: 0, c: [0, 0, 0] };
const reset = (): void => { out.a = 0; };
/** Rengi `a` örtücülüğüyle üste koyar. */
function over(c: RGB, a: number): void {
  if (a <= 0) return;
  const na = a + out.a * (1 - a);
  for (let i = 0; i < 3; i++) out.c[i] = (c[i] * a + out.c[i] * out.a * (1 - a)) / na;
  out.a = na;
}
const fill = (d: number, soft: number): number => smooth(soft, -soft, d);
const rot = (x: number, y: number, a: number): [number, number] => {
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c + y * s, y * c - x * s];
};
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number): number => {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
  return hyp(x - ax - dx * t, y - ay - dy * t);
};

const C = {
  peel: lin('#E08A00'), peel2: lin('#F4AE12'), pith: lin('#FFF9DC'),
  petal: lin('#D92562'), petal2: lin('#F4588C'), petalVein: lin('#FFC3D6'),
  leaf: lin('#0E7F68'), leaf2: lin('#1FA184'), leafVein: lin('#C6FBEC'),
  rind: lin('#DB4B00'), orangePith: lin('#FFEBD0'), pulp: lin('#F2650C'), pulp2: lin('#FF9A45'),
  nut: lin('#E2EE9E'), nut2: lin('#B7D45F'), nutSkin: lin('#7A3B4A'),
  aril: lin('#F43E68'), aril2: lin('#FF9DB2'), arilEdge: lin('#6E0A24'), white: lin('#FFFFFF'),
  violet: lin('#EFE8FF'), violet2: lin('#BFA9FA'), violetVein: lin('#5B3CC4'), pollen: lin('#FFC933'),
  bean: lin('#2E170D'), bean2: lin('#57331F'), crease: lin('#C89468'),
  berry: lin('#A9BCFA'), berry2: lin('#5F7CE6'), crown: lin('#0E1650'),
  gold: lin('#FFE39A'), gold2: lin('#C98A1E'),
};
const mixC = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

type Fn = (x: number, y: number, s: number) => void;

/** Limon: üç kıvrık kabuk şeridi. */
const STRIPS = [[-0.2, 0.42, -0.15, 0.62], [0.3, -0.12, 2.6, 0.62], [-0.38, -0.42, -0.5, 0.52]];
const limon: Fn = (x, y, s) => {
  for (const [cx, cy, a, half] of STRIPS) {
    const [lx, ly] = rot(x - cx, y - cy, a);
    // Yay: merkez (0,-R), yarıçap R.
    const R = 0.62;
    const ang = clamp(Math.atan2(lx, ly + R), -half / R, half / R);
    const ex = Math.sin(ang) * R, ey = Math.cos(ang) * R - R;
    const d = hyp(lx - ex, ly - ey);
    const side = hyp(lx, ly + R) - R;
    const w = 0.155 * (1 - 0.35 * (Math.abs(ang) * R / half) ** 3);
    over(side < -0.055 ? C.pith : mixC(C.peel2, C.peel, smooth(-0.05, 0.13, side)), fill(d - w, s));
  }
};

/** Gül: tek yaprak; geniş yuvarlak ağızlı, dibe doğru incelen. */
const gul: Fn = (x0, y0, s) => {
  const [x, y] = rot(x0 + 0.03, y0 - 0.02, -0.62);
  const t = clamp((y + 0.8) / 0.95);
  const w = y > 0.15 ? 0.6 * Math.sqrt(Math.max(0, 1 - ((y - 0.15) / 0.56) ** 2)) : 0.07 + 0.53 * Math.sin(Math.PI * 0.5 * t) ** 1.35;
  const notch = y - (0.71 - 0.12 * Math.exp(-(x * x) / 0.018));
  const d = Math.max((Math.abs(x) - w) * 0.72, notch * 0.8, -0.8 - y);
  const inside = fill(d, s);
  // Dipte açık, ağza doğru doygun
  over(mixC(C.petalVein, C.petal, smooth(-0.85, -0.05, y)), inside);
  over(C.petal2, inside * smooth(-0.1, 0.65, y - x * 0.8) * 0.75);
  for (const k of [-0.5, 0, 0.5]) {
    const vx = k * w * (0.5 + 0.5 * t);
    over(C.petalVein, inside * fill(Math.abs(x - vx) - 0.012, 0.03) * smooth(0.45, -0.2, y) * 0.55);
  }
  over(C.petalVein, inside * smooth(-0.07, -0.015, d) * smooth(-0.2, 0.5, y - x * 0.4) * 0.85);
};

/** Nane: damarlı tek yaprak. */
const nane: Fn = (x0, y0, s) => {
  const [x, y] = rot(x0, y0, 0.7);
  const t = clamp((y + 0.8) / 1.6);
  const saw = 0.022 * Math.abs(((t * 11) % 1) - 0.5) * 2;
  const w = 0.47 * Math.sin(Math.PI * t ** 0.86) ** 0.85 + saw - 0.01;
  const d = Math.max((Math.abs(x) - w) * 0.85, Math.abs(y) - 0.8);
  over(mixC(C.leaf, C.leaf2, smooth(-0.35, 0.35, x)), fill(d, s));
  const inside = fill(d + 0.05, s * 1.5);
  over(C.leafVein, inside * fill(Math.abs(x) - 0.026, s));
  const v = ((y - Math.abs(x) * 0.75) * 3.6 + 40.2) % 1;
  over(C.leafVein, inside * fill(Math.abs(v - 0.5) / 3.6 - 0.017, s) * 0.85);
};

/** Portakal: dilim; kabuk, ak ve ışınlar. */
const portakal: Fn = (x0, y0, s) => {
  const x = x0 - 0.02, y = y0;
  const r = hyp(x, y);
  over(C.rind, fill(r - 0.76, s));
  over(C.orangePith, fill(r - 0.68, s));
  const a = (Math.atan2(y, x) + Math.PI * 2 + 0.2) / (Math.PI * 2) * 8;
  const k = Math.abs((a % 1) - 0.5); // 0 orta, .5 kenar
  const edge = (0.5 - k) / 8 * Math.PI * 2 * r; // ışına uzaklık
  const d = Math.max(0.036 - edge, r - 0.61, 0.11 - r);
  const fib = 0.5 + 0.5 * Math.sin(r * 26 + Math.floor(a) * 2 + k * 9);
  over(mixC(C.pulp, C.pulp2, 0.55 * fib + 0.4 * smooth(0.1, 0.6, r)), fill(d, s));
};

/** Fıstık: iri, kırık parçalar. */
const NUTS = [[-0.42, 0.36, 0.38, 0.29, 0.5], [0.42, 0.42, 0.31, 0.25, -0.7], [0.02, -0.14, 0.29, 0.36, 0.4], [-0.52, -0.5, 0.3, 0.24, -0.3], [0.57, -0.42, 0.29, 0.31, 0.9]];
const fistik: Fn = (x, y, s) => {
  NUTS.forEach(([cx, cy, w, h, a], i) => {
    const [lx, ly] = rot(x - cx, y - cy, a);
    const ang = Math.atan2(ly / h, lx / w);
    const wob = 1 + 0.1 * Math.sin(ang * 3 + i * 2) + 0.07 * Math.sin(ang * 5 + i);
    const d = (hyp(lx / w, ly / h) / wob - 1) * Math.min(w, h);
    over(C.nutSkin, fill(d, s));
    const d2 = (hyp((lx - 0.035) / w, (ly - 0.045) / h) / wob - 0.85) * Math.min(w, h);
    over(mixC(C.nut2, C.nut, smooth(-0.15, 0.15, lx * 0.3 + ly)), fill(Math.max(d + 0.01, d2), s));
  });
};

/** Nar: parlak taneler. */
const ARILS = [[0, 0.02, 0.1], [0.02, 0.6, 0.4], [-0.52, 0.3, 1.1], [-0.5, -0.32, 2.1], [0.02, -0.6, 3.0], [0.54, -0.3, -2.0], [0.52, 0.32, -1.0]];
const nar: Fn = (x, y, s) => {
  for (const [cx, cy, a] of ARILS) {
    const [lx, ly] = rot(x - cx, y - cy, a);
    const w = 0.225 - 0.12 * smooth(0.0, 0.34, ly);
    const d = hyp(lx * (0.225 / w), ly * 0.86) - 0.225;
    over(C.arilEdge, fill(d - 0.035, s * 1.6) * 0.75);
    const g = smooth(0.24, -0.2, (x - cx) - (y - cy)); // sol üst aydınlık
    over(mixC(C.aril, C.aril2, 0.55 * (1 - g)), fill(d, s));
    over(C.white, fill(hyp(x - cx + 0.075, (y - cy - 0.085) * 1.2) - 0.05, s * 1.4) * 0.95);
  }
};

/** Menekşe: beş yapraklı çiçek. */
const menekse: Fn = (x, y0, s) => {
  const y = y0 + 0.02;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const [lx, ly] = rot(x, y, -a);
    const w = 0.31 + 0.02 * (i % 2);
    const d = hyp(lx / w, (ly - 0.41) / 0.36) - 1;
    over(mixC(C.violet2, C.violet, smooth(0.1, 0.62, ly)), fill(d * 0.32, s));
    over(C.violet2, fill(d * 0.32, s) * smooth(-0.075, 0, d * 0.32) * 0.8);
    for (const k of [-0.09, 0, 0.09]) over(C.violetVein, fill(seg(lx, ly, 0, 0.1, k * 1.5, 0.4 - Math.abs(k)) - 0.013, s) * 0.8);
  }
  over(C.pollen, fill(hyp(x, y) - 0.125, s));
};

/** Kahve: çekirdek ve kesiği. */
const kahve: Fn = (x0, y0, s) => {
  const [x, y] = rot(x0, y0, -0.55);
  const d = (hyp(x / 0.56, y / 0.78) - 1) * 0.6;
  over(mixC(C.bean, C.bean2, smooth(-0.1, 0.8, y - x)), fill(d, s));
  over(C.crease, fill(d, s) * smooth(-0.055, -0.01, d) * smooth(0, 0.7, y - x) * 0.55);
  const cx = 0.13 * Math.sin(y * 4.1);
  over(C.crease, fill(Math.abs(x - cx) - 0.062 * smooth(0.82, 0.4, Math.abs(y)), s) * fill(d + 0.03, s));
  over(C.bean, fill(Math.abs(x - cx - 0.012) - 0.018, s) * fill(d + 0.09, s));
};

/** Yaban mersini: taçlı üç yuvarlak. */
const BERRIES = [[-0.36, -0.28, 0.39, 0.3], [0.4, -0.3, 0.35, 1.0], [0.05, 0.36, 0.41, 0.6]];
const mersin: Fn = (x, y, s) => {
  for (const [cx, cy, r, a] of BERRIES) {
    const lx = x - cx, ly = y - cy, q = hyp(lx, ly);
    over(C.crown, fill(q - r - 0.035, s * 1.5) * 0.85);
    over(mixC(C.berry2, C.berry, smooth(-0.3, 0.34, ly - lx * 0.8)), fill(q - r, s));
    const ang = Math.atan2(ly - 0.02, lx - 0.02) + a;
    const star = 0.13 + 0.07 * Math.cos(ang * 5);
    over(C.crown, fill(hyp(lx - 0.02, ly - 0.02) - star, s));
    over(C.berry, fill(hyp(lx - 0.02, ly - 0.02) - 0.05, s) * 0.8);
  }
};

/** Gece yarısı: altın varak yıldızlar. */
const STARS = [[-0.2, 0.16, 0.5, 0.15], [0.46, 0.46, 0.25, 0.5], [0.42, -0.38, 0.33, -0.2], [-0.5, -0.52, 0.2, 0.3]];
const FLECKS = [[0.1, 0.68, 0.035], [-0.66, 0.62, 0.045], [0.72, 0.04, 0.04], [-0.08, -0.55, 0.045], [0.05, -0.76, 0.03], [-0.72, -0.12, 0.035], [0.7, -0.74, 0.04]];
const gece: Fn = (x, y, s) => {
  for (const [cx, cy, r, a] of STARS) {
    const [lx, ly] = rot(x - cx, y - cy, a);
    let ang = Math.atan2(lx, ly);
    const sec = Math.PI * 2 / 5;
    ang = Math.abs(((ang % sec) + sec * 1.5) % sec - sec / 2);
    const q = hyp(lx, ly);
    const px = q * Math.sin(ang), py = q * Math.cos(ang);
    // Uç (0,r) ile iç köşe arasındaki doğruya uzaklık
    const ix = 0.44 * r * Math.sin(sec / 2), iy = 0.44 * r * Math.cos(sec / 2);
    const ex = ix, ey = iy - r, L = hyp(ex, ey);
    const d = -(ex * (py - r) - ey * px) / L * -1;
    const facet = lx * Math.cos(3 * Math.atan2(ly, lx)) > 0 ? 0.25 : 0;
    const foil = clamp(0.5 + 0.9 * (ly - lx) + facet * 0.8 + 0.12 * Math.sin(lx * 37 + ly * 23));
    over(mixC(C.gold2, C.gold, foil), fill(d, s));
  }
  for (const [cx, cy, r] of FLECKS) over(C.gold, fill(Math.abs(x - cx) + Math.abs(y - cy) * 0.8 - r, s) * 0.9);
};

const FNS: (Fn | null)[] = [null, null, limon, gul, nane, portakal, fistik, nar, menekse, kahve, mersin, gece, gece, gece, gece, gece, gece];

/** Dönen nesne her çağrıda yeniden kullanılır. */
export function desen(lv: number, x: number, y: number, soft: number): Sample {
  reset();
  FNS[lv]?.(x, y, soft);
  return out;
}
