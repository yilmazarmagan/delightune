/**
 * Lokumu piksel piksel üretir: yuvarlatılmış yumuşak bir küp, yukarıdan hafif bakış, sol üstten ışık.
 * Işık jölenin içinde yol alır (soğurma + tek saçılma), desen kırılan ışının iç düzleminde durur,
 * pudra yukarı bakan yüzeye düzensizce tutunur. Yalnızca bir kez çalışır, sonuç önbelleğe alınır.
 * DOM kullanmaz; ikon betiği de aynı kodu Node içinde çalıştırır.
 */
import { cesit, LOKUMLAR } from '../lokumlar.ts';
import { clamp, desen, lin, mix, smooth, type RGB } from './desen.ts';

/** Sprite çerçevesi, hücrenin kaç katı. Kenar yumuşaklığı ve esneme için pay bırakır. */
export const CERCEVE = 1.08;

/** Rakamın tek kanallı maskesi (0..1), kare; `bulanik` jölenin içine düşen gölgesi için. */
export interface Maske { n: number; keskin: Float32Array; bulanik: Float32Array }

export interface LokumSecenek {
  /** Verilirse jölenin içinde desen yerine bu rakam durur. */
  rakam?: Maske;
  /** Keşfedilmemiş: baştan aşağı pudra. */
  pudrali?: boolean;
  /** Gece paletinde lokumlar biraz kısılır. */
  isik?: number;
  catlak?: boolean;
}

// Gürültü: 256×256'lık hazır tablo (her piksel için yeniden özet hesaplamaktan çok daha hızlı).
const TB = new Float32Array(65536);
{
  let s = 20260214;
  for (let i = 0; i < TB.length; i++) {
    s = (s + 0x6d2b79f5) | 0;
    let h = Math.imul(s ^ (s >>> 15), s | 1);
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    TB[i] = ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  }
}
/** Dağınık yuvarlak tanecikler. */
function grains(x: number, y: number, seed: number, px: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const k = (((yi + seed * 91) & 255) << 8) + ((xi + seed * 57) & 255);
  if (TB[k] < 0.86) return 0;
  const r = 0.09 + 0.17 * TB[(k + 77) & 65535];
  const dx = x - xi - 0.3 - 0.4 * TB[(k + 31) & 65535], dy = y - yi - 0.3 - 0.4 * TB[(k + 131) & 65535];
  return smooth(r + px * 0.7, r - px * 0.7, Math.sqrt(dx * dx + dy * dy));
}
function noise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = (xi + seed * 57) & 255, b = (a + 1) & 255, r = ((yi + seed * 91) & 255) << 8, q = (r + 256) & 65535;
  const n0 = TB[r + a], n2 = TB[q + a];
  const top = n0 + (TB[r + b] - n0) * u;
  return top + (n2 + (TB[q + b] - n2) * u - top) * v;
}
const fbm = (x: number, y: number, s: number): number =>
  noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 1) * 0.28 + noise(x * 4.3, y * 4.3, s + 2) * 0.17;

// Kamera
const PITCH = 0.42;
const SP = Math.sin(PITCH), CP = Math.cos(PITCH);
// Yarı boyutlar ve köşe yuvarlaklığı
const A = 0.468, B = 0.405, D = 0.36, R = 0.165;
// Işık: sol üst ön
const LL = Math.hypot(0.52, 0.78, 0.5);
const LX = -0.52 / LL, LY = 0.78 / LL, LZ = 0.5 / LL;

function sdf(x: number, y: number, z: number): number {
  const qx = Math.abs(x) - (A - R), qy = Math.abs(y) - (B - R), qz = Math.abs(z) - (D - R);
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - R;
}

/** Taşın kaba kristal yüzleri: birkaç rastgele düzlemle yontulmuş küp. */
const PLANES: [number, number, number, number][] = (() => {
  const p: [number, number, number, number][] = [
    [0, 1, 0.12, 0.36], [0.1, 0.15, 1, 0.31], [1, 0.1, 0.12, 0.43], [-1, -0.05, 0.15, 0.43], [0, -1, 0.1, 0.39],
    [-0.7, 0.7, 0.42, 0.49], [0.75, 0.62, 0.3, 0.52], [0.62, -0.5, 0.72, 0.5], [-0.55, -0.62, 0.62, 0.52],
    [0.15, 0.72, 0.8, 0.45], [-0.75, 0.1, 0.8, 0.49], [0.8, 0.12, 0.72, 0.5], [0, 0, -1, 0.33],
  ];
  return p.map(([x, y, z, d]) => { const l = Math.sqrt(x * x + y * y + z * z); return [x / l, y / l, z / l, d * 0.93 - 0.004]; });
})();
let plane = 0;
function sdfStone(x: number, y: number, z: number): number {
  let m = -9;
  for (let i = 0; i < PLANES.length; i++) {
    const p = PLANES[i];
    const v = x * p[0] + y * p[1] + z * p[2] - p[3];
    if (v > m) { m = v; plane = i; }
  }
  return m;
}
const CRACKS = [[-0.13, 0.75, -0.05, 0.27], [-0.05, 0.27, -0.13, 0.08], [-0.13, 0.08, 0.02, -0.08], [0.02, -0.08, -0.05, -0.4],
  [-0.05, 0.27, 0.16, 0.17], [0.16, 0.17, 0.42, 0.24], [-0.13, 0.08, -0.4, 0.0], [0.02, -0.08, 0.2, -0.16], [0.2, -0.16, 0.26, -0.34]];
function crack(x: number, y: number): number {
  let m = 9;
  for (const [ax, ay, bx, by] of CRACKS) {
    const dx = bx - ax, dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
    m = Math.min(m, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return m;
}

/** Jölenin içinde kalmış birkaç küçük hava kabarcığı: x, y, z, yarıçap. */
const KABARCIK = [[0.3, 0.13, -0.05, 0.02], [-0.33, -0.2, 0.05, 0.026], [0.33, -0.25, 0.1, 0.015], [-0.24, 0.17, -0.1, 0.014]];

/** Işığın küpten çıkışına kalan yol (keskin kutu yaklaşımı). */
function lightPath(x: number, y: number, z: number): number {
  return Math.max(0, Math.min((A + x) / -LX, (B - y) / LY, (D - z) / LZ + 0.42));
}

const saturate = (c: RGB, k: number, gain: number): RGB => {
  const l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
  return c.map((v) => clamp((l + (v - l) * k) * gain, 0, 1.4)) as RGB;
};
function ornek(m: Float32Array, n: number, u: number, v: number): number {
  const fx = clamp((u * 0.5 + 0.5) * n - 0.5, 0, n - 1.001), fy = clamp((0.5 - v * 0.5) * n - 0.5, 0, n - 1.001);
  const x = fx | 0, y = fy | 0, a = fx - x, b = fy - y, k = y * n + x;
  return (m[k] * (1 - a) + m[k + 1] * a) * (1 - b) + (m[k + n] * (1 - a) + m[k + n + 1] * a) * b;
}
/** Rakam renkleri: açık lokumda kendi renginin koyusu, koyu lokumda krem, 2048'de altın. */
const RAKAM: RGB[] = ['#6F7480', '#8B5E34', '#8A5200', '#97174C', '#0B5F50', '#7E2B00', '#24480C', '#FFEDEA', '#F6F1FF', '#F7E2CB', '#EAF0FF', '#FFD98A', '#7A2417', '#123F5C', '#FFE2A0', '#FFE2A0', '#4A2A00'].map(lin);
const PUDRA: RGB = lin('#FFFBF4');

interface Tone { base: RGB; deep: RGB; glow: RGB; powder: number; sheen: number; yogun: number; parlak: number }
function tone(lv: number): Tone {
  const base = lin(LOKUMLAR[lv].renk);
  const lum = base[0] * 0.3 + base[1] * 0.55 + base[2] * 0.15;
  const dark = lum < 0.08;
  return {
    base: dark ? saturate(base, 1.1, 1.35) : base,
    deep: lv === 1 ? lin('#DDB98C') : saturate(base, 1.18, dark ? 0.66 : 0.68),
    glow: lv === 1 ? lin('#FFDCA6') : lv === 11 ? lin('#4650A8') : lv === 9 ? lin('#B56A3A') : lv === 10 ? lin('#5B82FF') : lv === 7 ? lin('#FF3D63') : saturate(base, 1.22, 1.08),
    powder: lv === 1 ? 1.35 : dark ? 0.86 : 1,
    sheen: dark ? 0.6 : 1,
    yogun: dark ? 0.8 : lv === 1 ? 1.7 : 1.3,
    // Koyu lokumların içi de zifiri değildir; ışık onları kendi renginde aydınlatır.
    parlak: dark ? 0.34 + lum * 2.2 : 1.06,
  };
}

/** `size`×`size` boyutunda, ön çarpımsız RGBA. */
export function lokumCiz(seviye: number, size: number, o: LokumSecenek = {}): Uint8ClampedArray {
  const px = new Uint8ClampedArray(size * size * 4);
  const lv = cesit(seviye);
  const stone = lv === 0;
  const f = stone ? sdfStone : sdf;
  const tn = tone(stone ? 1 : lv);
  const expo = o.isik ?? 1;
  const unit = CERCEVE / size;
  const soft = Math.max(0.022, unit * 1.6);
  const col: RGB = [0, 0, 0];
  const seed = lv * 17 + 5;

  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const sx = (i + 0.5) * unit - CERCEVE / 2;
    const sy = CERCEVE / 2 - (j + 0.5) * unit;
    if (Math.abs(sx) > A + 0.02) continue;
    // Işın: d = (0, -SP, -CP), yukarı = (0, CP, -SP)
    let x = sx, y = sy * CP + SP * 1.2, z = -sy * SP + CP * 1.2;
    let near = 9, t = 0, hit = false;
    for (let k = 0; k < 40; k++) {
      const d = f(x, y, z);
      if (d < near) near = d;
      if (d < 0.0012) { hit = true; break; }
      if (t > 2.4) break;
      t += d; y -= SP * d; z -= CP * d;
    }
    let alpha = 1;
    if (!hit) {
      alpha = clamp(1 - near / unit);
      if (alpha <= 0) continue;
    }

    if (stone) shadeStone(x, y, z, col, !!o.catlak, unit);
    else alpha *= shadeJelly(lv, tn, x, y, z, col, soft, seed, !!o.pudrali, unit, o.rakam);

    const q = (j * size + i) * 4;
    for (let c = 0; c < 3; c++) {
      // Yumuşak omuz: parlak yerler patlamasın.
      let v = col[c] * expo;
      if (v > 0.8) v = 0.8 + 0.24 * (1 - Math.exp(-(v - 0.8) / 0.24));
      px[q + c] = 255 * clamp(v) ** (1 / 2.2);
    }
    px[q + 3] = 255 * alpha;
  }
  return px;
}

function shadeJelly(lv: number, tn: Tone, x: number, y: number, z: number, col: RGB, soft: number, seed: number, covered: boolean, unit: number, rakam?: Maske): number {
  let nx = Math.max(Math.abs(x) - (A - R), 0) * Math.sign(x);
  let ny = Math.max(Math.abs(y) - (B - R), 0) * Math.sign(y);
  let nz = Math.max(Math.abs(z) - (D - R), 0) * Math.sign(z);
  const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  nx /= nl; ny /= nl; nz /= nl;
  // Jöle yüzeyi cam gibi düz değildir; çok hafif dalgalanır.
  const wx = (fbm(x * 4 + 9, y * 4 + z * 4, seed) - 0.5) * 0.16, wy = (fbm(x * 4 - 7, y * 4 - z * 4 + 3, seed + 9) - 0.5) * 0.16;
  // Yüzler hafif bombeli: ışık yüzeyde toplanır, içerisi mercek gibi kırılır
  const bombe = covered ? 0 : 0.3;
  nx += wx + x / A * bombe * nz; ny += wy + y / B * bombe * nz; nz += Math.max(0, ny) * (z / D) * 0.12;
  const n2 = Math.sqrt(nx * nx + ny * ny + nz * nz); nx /= n2; ny /= n2; nz /= n2;

  // Kırılan ışın (n = 1.33)
  const eta = 0.75, cosi = clamp(ny * SP + nz * CP);
  const kk = eta * cosi - Math.sqrt(1 - eta * eta * (1 - cosi * cosi));
  const rx = kk * nx, ry = -SP * eta + kk * ny, rz = -CP * eta + kk * nz;

  let dolu = 0;
  // İçeride yürüyüş: ışın jölenin arkasından çıkana kadar gider
  let light = 0, trans = 1, thick = 0;
  const step = 0.056;
  let ix = x + rx * 0.02, iy = y + ry * 0.02, iz = z + rz * 0.02;
  for (let k = 0; k < 22; k++) {
    if (k > 0 && sdf(ix, iy, iz) > -0.004) break;
    light += Math.exp(-lightPath(ix, iy, iz) * 2.7) * trans * step;
    trans *= 0.87;
    thick += step;
    ix += rx * step; iy += ry * step; iz += rz * step;
  }
  const L = clamp(light * 5.6 - 0.1); // 0 derin .. 1 aydınlık

  // Işının çıktığı yüzey: küpün arka ve alt kenarları jölenin içinden görünür
  let ex = Math.max(Math.abs(ix) - (A - R), 0) * Math.sign(ix), ey = Math.max(Math.abs(iy) - (B - R), 0) * Math.sign(iy), ez = Math.max(Math.abs(iz) - (D - R), 0) * Math.sign(iz);
  const el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
  ex /= el; ey /= el; ez /= el;
  const taban = smooth(0.25, 0.85, -ey), yan = smooth(0.3, 0.9, Math.abs(ex));
  // Işık sol üstten girip sağ alttan çıkar: taban ve sağ yan parlar, sol yan koyulaşır
  let arka = 0.66 + 0.8 * taban + 0.42 * yan * (ex > 0 ? 1 : -0.3) + 0.2 * smooth(0.1, -B, y);
  arka += 0.3 * Math.exp(-(((ix - 0.17) / 0.2) ** 2) - ((iz + 0.02) / 0.2) ** 2) * taban; // tabana düşen ışık lekesi
  // İki yüzün birleştiği arka kenar ince ve koyu bir çizgi gibi kırılır
  const kenar = Math.max(Math.abs(ex), Math.abs(ey), Math.abs(ez));
  arka *= 1 - 0.36 * smooth(0.96, 0.74, kenar);

  const low = smooth(0.02, -B * 0.98, y - x * 0.24) ** 1.4;
  const exit = clamp(low * 0.8 + clamp(-ny * 0.7 + nx * 0.4) * 0.5) * (0.65 + 0.35 * smooth(0.8, 0.25, thick));
  const tepe = Math.max(tn.base[0], tn.base[1], tn.base[2]);
  for (let c = 0; c < 3; c++) {
    // Beer-Lambert: ince yerde neredeyse saydam, kalın yerde kendi renginin doygunu
    const gecen = Math.max(0.012, tn.base[c] / tepe) ** (0.3 + thick * tn.yogun) * arka * tn.parlak;
    const sacilan = L < 0.5 ? mix(tn.deep[c], tn.base[c], L * 2) : mix(tn.base[c], tn.base[c] * 1.15 + 0.06, L * 2 - 1);
    const v = gecen * 0.66 + sacilan * 0.42 + 0.05 * L * L;
    col[c] = mix(v, tn.glow[c] * 1.08, exit * 0.6);
  }

  if (!covered) for (const [bx, by, bz, br] of KABARCIK) {
    const s = lv * 1.7, cx = bx * Math.cos(s) + by * 0.4 * Math.sin(s), cy = by * Math.cos(s * 1.3) - 0.02;
    const tt = (bz - z) / rz;
    if (tt < 0) continue;
    const dx = x + rx * tt - cx, dy = y + ry * tt - cy, q = Math.sqrt(dx * dx + dy * dy) / br;
    if (q > 1.25) continue;
    const halka = smooth(1.2, 0.95, q) * smooth(0.45, 0.95, q), pul = smooth(0.42, 0.1, Math.sqrt((dx / br + 0.35) ** 2 + (dy / br - 0.4) ** 2));
    for (let c = 0; c < 3; c++) col[c] = col[c] * (1 - 0.16 * halka) + (0.16 * halka * (dy < 0 ? 1 : 0.2) + 0.5 * pul) * mix(tn.glow[c], 1, 0.5);
  }
  if (rakam && !covered) {
    // Rakam yüzeyin hemen altında durur: okunaklı ama jölenin içinde.
    const tt = Math.max(0, (0.26 - z) / rz);
    const u = (x + rx * tt) / 0.44, v = (y + ry * tt + 0.052) / 0.44;
    const face = smooth(0.12, 0.5, nz);
    if (Math.abs(u) < 1 && Math.abs(v) < 1 && face > 0) {
      const sh = ornek(rakam.bulanik, rakam.n, u - 0.045, v + 0.07) * face;
      const a = ornek(rakam.keskin, rakam.n, u, v) * face;
      dolu = a;
      const ink = RAKAM[lv], lit = 0.86 + 0.2 * L;
      for (let c = 0; c < 3; c++) {
        col[c] *= 1 - 0.26 * sh * (1 - a);
        col[c] = mix(col[c], ink[c] * lit * 0.94 + col[c] * 0.06, a * 0.96);
      }
    }
  } else if (lv > 1 && !covered) {
    // Desen: ön yüzün biraz arkasındaki düzlem
    const pz = 0.17;
    const tt = (pz - z) / rz;
    if (tt > 0 || z < pz) {
      const hx = x + rx * Math.max(tt, 0), hy = y + ry * Math.max(tt, 0);
      const u = hx / 0.425, v = (hy + 0.035) / 0.375;
      const depth = clamp(Math.max(tt, 0) * 0.9);
      const face = smooth(0.02, 0.4, nz); // üst yüzden bakınca desen kaybolur
      if (Math.abs(u) < 1.15 && Math.abs(v) < 1.15 && face > 0) {
        const sh = desen(lv, u - 0.07, v + 0.1, soft * 5).a;
        const shade = 1 - 0.3 * sh * face;
        for (let c = 0; c < 3; c++) col[c] *= shade;
        const s = desen(lv, u, v, soft * 2.2);
        const a = s.a * face * (0.94 - depth * 0.35);
        const lit = 0.78 + 0.34 * L;
        for (let c = 0; c < 3; c++) {
          const inJelly = mix(s.c[c] * lit, col[c], 0.12 + depth * 0.25) + tn.glow[c] * exit * 0.12;
          col[c] = mix(col[c], inJelly, a);
        }
      }
    }
  }

  // Yüzey: geniş ve yumuşak parlama, kenarda ince ışık
  const diff = clamp(nx * LX + ny * LY + nz * LZ);
  let hxv = LX, hyv = LY + SP, hzv = LZ + CP;
  const hl = Math.sqrt(hxv * hxv + hyv * hyv + hzv * hzv); hxv /= hl; hyv /= hl; hzv /= hl;
  // Islak jel parlaması: üst ön kenarda keskin, sol yanda uzun ve yumuşak
  const nh = clamp(nx * hxv + ny * hyv + nz * hzv);
  const side = clamp(nx * -0.7 + ny * 0.2 + nz * 0.69) ** 60 * 0.5 * tn.sheen * smooth(-B * 0.9, B * 0.5, y);
  const kose = clamp(nx * -0.42 + ny * 0.3 + nz * 0.856) ** 170 * 0.62 * smooth(-0.1, 0.1, y);
  // Pencerenin ıslak yüzeydeki yansıması: sol üstte, kenarları yumuşak dik bir ışık
  const pencere = smooth(-0.4, -0.36, x) * smooth(-0.27, -0.31, x + y * 0.05) * (lv >= 7 && rakam ? smooth(0.05, 0.11, y) : smooth(-0.16, -0.06, y)) * smooth(0.2, 0.12, y) * smooth(0.5, 0.8, nz) * 0.5 * (1 - 0.85 * dolu);
  const spec = nh ** 60 * 0.34 + side + kose + pencere;
  const fres = (1 - cosi) ** 3;
  const edgeL = fres * (0.22 + 0.5 * clamp(-nx * 0.8 + ny * 0.5) + 0.35 * clamp(nx * 0.8 - ny * 0.5));
  for (let c = 0; c < 3; c++) col[c] = col[c] * (0.86 + 0.2 * diff) + spec * 0.85 + edgeL * mix(tn.glow[c], 1, 0.4) * 0.5;

  // Pudra: yüzey boyunca kesintisiz koordinat (ön yüzden üst yüze kıvrılır)
  const w = y - z;
  const big = fbm(x * 5.5 + 3, w * 5.5, seed + 20);
  // İnce doku ekran düzleminde ve döndürülmüş örneklenir; böylece bakış açısıyla iplik iplik uzamaz.
  const sy = y * CP - z * SP;
  const gx = x * 0.8 + sy * 0.6, gy = sy * 0.8 - x * 0.6;
  const fine = noise(gx * 27, gy * 27, seed + 31) * 0.5 + noise(gy * 49, gx * 49, seed + 32) * 0.32 + noise(gx * 95, gy * 95, seed + 33) * 0.18;
  const topness = ny * 0.86 + smooth(0.72, 1.05, y / B) * 0.36 - clamp(nx) * 0.1;
  const body = smooth(0.52, 1.25, topness + (big - 0.5) * 1.5);
  // Kalın yerde örtü, inceldikçe tane tane dağılır.
  let p = body * (0.5 + 0.62 * smooth(0.12, 0.62, fine + body * 0.5 - 0.22)) * smooth(0.0, 0.5, body * 1.7 + fine - 0.42);
  const dust = grains(gx * 21, gy * 21, seed + 3, unit * 21) * smooth(0.3, 0.7, big) * (0.3 + 0.55 * smooth(-B, B, y));
  // Örtünün altına düşen ince gölge, pudraya kalınlık verir
  const under = smooth(0.12, 0.42, body) * (1 - clamp(p * 1.5));
  for (let c = 0; c < 3; c++) col[c] *= 1 - 0.16 * under;
  p = clamp(p * tn.powder * 0.56 + dust * 0.6 * tn.powder, 0, 0.92);
  if (covered) p = clamp(0.86 + 0.16 * fine + (big - 0.5) * 0.2);
  const pl = 0.68 + 0.36 * diff + (fine - 0.5) * 0.2 + (big - 0.5) * (covered ? 0.2 : 0.08);
  for (let c = 0; c < 3; c++) col[c] = mix(col[c], PUDRA[c] * pl * (covered ? 0.86 : 0.97) + tn.base[c] * 0.05, p);
  // Jöle gerçekten yarı saydam: tepsinin deseni ve komşunun rengi hafifçe geçer. Pudra ve rakam örter.
  return covered ? 1 : Math.max(p, dolu, mix(0.66, 0.88, smooth(0.12, 0.75, thick)) + 0.08 * (1 - L));
}

function shadeStone(x: number, y: number, z: number, col: RGB, cracked: boolean, unit: number): void {
  sdfStone(x, y, z);
  const id = plane, p = PLANES[id];
  // Yüzler arası ince kırık parlaklık
  let second = -9;
  for (let i = 0; i < PLANES.length; i++) if (i !== id) {
    const q = PLANES[i];
    second = Math.max(second, x * q[0] + y * q[1] + z * q[2] - q[3]);
  }
  const edge = smooth(0.022 + unit, 0, -second);
  const diff = clamp(p[0] * LX + p[1] * LY + p[2] * LZ);
  const cry = fbm(x * 9 + id * 3, (y - z) * 9, 90 + id);
  const syy = y * CP - z * SP;
  const sp = grains(x * 15 + syy * 6, syy * 15 - x * 6, 7, unit * 16) * 0.8;
  const inner = 0.5 + 0.5 * noise(x * 5 + y * 3, y * 5 - x * 2 + z * 4, 60);
  const v = 0.2 + 0.6 * diff + (cry - 0.5) * 0.16 + inner * 0.08;
  const cool: RGB = [0.86, 0.93, 1.06];
  for (let c = 0; c < 3; c++) col[c] = v * cool[c] + edge * 0.26 + sp * 0.3;
  if (cracked) {
    const d = crack(x, y + (D - z) * 0.45) + (noise(x * 30, y * 30, 4) - 0.5) * 0.012;
    const k = smooth(0.016 + unit, 0.003, d), rim = smooth(0.05, 0.016, d) * (1 - k);
    for (let c = 0; c < 3; c++) col[c] = mix(col[c], 0.07 + c * 0.018, k * 0.85) + rim * 0.12;
  }
}
