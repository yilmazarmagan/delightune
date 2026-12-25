// Delightune logosu: yan yana iki lokumdan çıkan nota. Biçimler jöle gibi aydınlatılarak çizilir.

type V3 = [number, number, number];
type Sdf = (x: number, y: number) => number;
interface Kat { f: Sdf; renk: string; r: number; pudra?: number; golge: number }

const hex = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V3;
const cl = (v: number): number => Math.max(0, Math.min(1, v));
const sm = (a: number, b: number, v: number): number => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

// ---------- biçimler ----------
const kutu = (cx: number, cy: number, w: number, h: number, r: number, aci = 0): Sdf => (x, y) => {
  const c = Math.cos(aci), s = Math.sin(aci), u = (x - cx) * c + (y - cy) * s, v = -(x - cx) * s + (y - cy) * c;
  const qx = Math.abs(u) - w + r, qy = Math.abs(v) - h + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};

// ---------- gürültü ----------
const rast = (i: number, j: number): number => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const gur = (x: number, y: number): number => {
  const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j);
  return mix(mix(rast(i, j), rast(i + 1, j), u), mix(rast(i, j + 1), rast(i + 1, j + 1), u), v);
};
const fbm = (x: number, y: number): number => gur(x, y) * 0.5 + gur(x * 2.1, y * 2.1) * 0.3 + gur(x * 4.3, y * 4.3) * 0.2;

/** Verilen yönde biçimin dışına kadar olan yol (en çok `son`). */
const yol = (f: Sdf, x: number, y: number, yon: number, son: number): number => {
  let s = 0;
  for (let i = 0; i < 14 && s < son; i++) { const d = f(x, y + yon * s); if (d > -0.004) return s; s += Math.max(0.01, -d); }
  return Math.min(s, son);
};

function jel(k: Kat, x: number, y: number, d: number, px: number): V3 {
  const e = px, gx0 = k.f(x + e, y) - k.f(x - e, y), gy0 = k.f(x, y + e) - k.f(x, y - e), gl = Math.hypot(gx0, gy0) || 1, gx = gx0 / gl, gy = gy0 / gl;
  const t = cl(-d / k.r), kalin = Math.sqrt(1 - (1 - t) ** 2), nx = gx * (1 - t), ny = gy * (1 - t), nz = kalin;
  const b = hex(k.renk), enc = Math.max(...b);
  const c: V3 = [0, 0, 0];
  // Işık sol üstten girer, sağ altta toplanıp çıkar
  const cikis = cl(nx * 0.42 - ny * 0.95) ** 1.2, giris = cl(-nx * 0.5 + ny * 0.75);
  const ic = sm(0.2, 1, kalin), h = cl(nx * -0.36 + ny * 0.52 + nz * 0.775);
  const serit = sm(-0.5, -0.42, d / k.r) * sm(-0.2, -0.28, d / k.r) * sm(0.8, 0.93, gx * -0.93 + gy * 0.36) * 0.9;
  // Tabana yaklaşınca ışık birikir; arka alt kenar jölenin içinden ince bir çizgi gibi görünür
  const alt = yol(k.f, x, y, -1, 0.6), isikli = Math.exp(-alt / (k.r * 0.85)), cizgi = k.r > 0.12 ? Math.exp(-(((alt - k.r * 0.62) / 0.016) ** 2)) * 0.3 * sm(0.3, 0.9, kalin) : 0;
  for (let i = 0; i < 3; i++) {
    const derin = (b[i] / enc) ** 1.75 * enc * 0.8, parlak = Math.min(1, (b[i] / enc) ** 0.72 * 1.04 + 0.05);
    let v = mix(b[i] * 1.03, derin, ic * 0.42);
    v = mix(v, parlak, Math.max(cikis * 0.85, isikli * 0.62)) + cizgi * 0.35 * (1 - v);
    v = mix(v, v * 0.86, giris * 0.35 * (1 - ic));
    c[i] = mix(v, 1, h ** 46 * 0.3 + serit * 0.62);
  }
  if (k.pudra) {
    // Yalnızca üste konan, alt kenarı düzensiz pudra ve birkaç tane
    const ust = yol(k.f, x, y, 1, 0.5), n = fbm(x * 5.5 + 7, 3 + y * 1.5), ince = fbm(x * 26, y * 26);
    let p = 1 - sm(0, 0.06, ust - k.pudra * (0.25 + 1.5 * n) - (ince - 0.5) * 0.07);
    // Yan kenara değil, gerçekten yukarı bakan yüzeye tutunur
    const yu = y + ust, egim = (k.f(x, yu + 0.01) - k.f(x, yu - 0.01)) / Math.max(1e-6, Math.hypot(k.f(x, yu + 0.01) - k.f(x, yu - 0.01), k.f(x + 0.01, yu) - k.f(x - 0.01, yu)));
    p *= sm(0.35, 0.75, egim);
    p *= 0.8 + 0.2 * ince + 0.1 * sm(0.05, 0, ust);
    const hx = Math.floor(x * 15), hy = Math.floor(y * 15), ox = rast(hx, hy), oy = rast(hy + 9, hx);
    const nokta = rast(hx + 3, hy + 5) > 0.72 ? sm(0.011, 0.004, Math.hypot(x - (hx + 0.2 + ox * 0.6) / 15, y - (hy + 0.2 + oy * 0.6) / 15)) * 0.7 * sm(0.62, 0.1, ust) : 0;
    const g = 0.95 + 0.06 * ny;
    for (let i = 0; i < 3; i++) c[i] = mix(c[i], [1, 0.975, 0.95][i] * g, Math.max(p * 0.93, nokta * (1 - p)));
  }
  return c;
}

const ZEMIN = [hex('#E4F7EE'), hex('#B4E3D3')], GOLGE = hex('#5B2A3A');
const SAP = { renk: '#A3123A', r: 0.055, golge: 0.16 }, KUP = { r: 0.12, pudra: 0.1, golge: 0.24 };
const KATLAR: Kat[] = [
  { f: kutu(-0.17, 0.1, 0.055, 0.42, 0.05), ...SAP },
  { f: kutu(0.57, 0.22, 0.055, 0.42, 0.05), ...SAP },
  { f: kutu(0.2, 0.55, 0.44, 0.105, 0.08, 0.16), renk: '#C81E4A', r: 0.1, pudra: 0.05, golge: 0.16 },
  { f: kutu(-0.37, -0.36, 0.28, 0.26, 0.11, 0.2), renk: '#FF5F8F', ...KUP },
  { f: kutu(0.37, -0.24, 0.28, 0.26, 0.11, 0.2), renk: '#FFC928', ...KUP },
];

/** `zeminli`: uygulama simgesi. Değilse açılış ekranı için saydam zeminde çizilir. */
export function logoCiz(n: number, olcek: number, zeminli: boolean): Uint8ClampedArray {
  const A = 3, out = new Uint8ClampedArray(n * n * 4), px = 2 / (n * A) / olcek;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const top = [0, 0, 0, 0];
    for (let q = 0; q < A * A; q++) {
      const u = (i + ((q % A) + 0.5) / A) / n, v = (j + (Math.floor(q / A) + 0.5) / A) / n;
      const x = (u * 2 - 1) / olcek + 0.02, y = (1 - v * 2) / olcek + 0.02, w = cl(Math.hypot(u - 0.22, v - 0.12) * 0.95);
      // Önceden çarpılmış alfa ile üst üste bindirme
      const c = zeminli ? [0, 1, 2].map((m) => mix(ZEMIN[0][m], ZEMIN[1][m], w)).concat(1) : [0, 0, 0, 0];
      const ustune = (b: V3, a: number): void => { for (let m = 0; m < 3; m++) c[m] = c[m] * (1 - a) + b[m] * a; c[3] = c[3] * (1 - a) + a; };
      for (const k of KATLAR) {
        const d = k.f(x, y);
        if (d < 0) ustune(jel(k, x, y, d, px * 2), 1);
        else ustune(GOLGE, k.golge * sm(0.2, -0.05, k.f(x - 0.035, y + 0.085)));
      }
      for (let m = 0; m < 4; m++) top[m] += c[m];
    }
    const o = (j * n + i) * 4;
    for (let m = 0; m < 3; m++) out[o + m] = top[3] ? (top[m] / top[3]) * 255 : 0;
    out[o + 3] = (top[3] / (A * A)) * 255;
  }
  return out;
}
