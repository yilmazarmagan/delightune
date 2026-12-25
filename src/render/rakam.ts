import type { Maske } from './lokumShader.ts';

/** 2048'deki gibi: her seviye bir öncekinin iki katı. 11. seviye tam 2048 eder. */
export const deger = (lv: number): number => 2 ** lv;

/** Lokumun üstüne sığan yazı: 65536 dahil tam, sonra 128K, 1M… */
export function kisa(lv: number): string {
  if (lv <= 16) return String(deger(lv));
  const birim = ['K', 'M', 'G', 'T', 'P', 'E'];
  const k = Math.floor(lv / 10);
  return k > birim.length ? `2^${lv}` : `${2 ** (lv - k * 10)}${birim[k - 1]}`;
}

export const YAZI = 'Bricolage';

function kanal(ctx: CanvasRenderingContext2D, n: number): Float32Array {
  const d = ctx.getImageData(0, 0, n, n).data;
  const m = new Float32Array(n * n);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] / 255;
  return m;
}

/** Kutu bulanıklığı (iki geçiş); Safari'de canvas filtresi olmadığı için elle. */
function bulan(src: Float32Array, n: number, r: number): Float32Array {
  let a = src;
  for (let pass = 0; pass < 4; pass++) {
    const b = new Float32Array(n * n);
    const horiz = pass % 2 === 0;
    const at = (i: number, j: number) => (horiz ? i * n + j : j * n + i);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let j = -r; j < n; j++) {
        if (j + r < n) sum += a[at(i, j + r)];
        if (j - r - 1 >= 0) sum -= a[at(i, j - r - 1)];
        if (j >= 0) b[at(i, j)] = sum / (2 * r + 1);
      }
    }
    a = b;
  }
  return a;
}

/** Bir seviyenin rakamını lokumun içine yerleştirilecek maskeye çevirir. */
export function rakamMaskesi(lv: number, size: number): Maske {
  const n = Math.max(64, Math.round(size));
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const text = kisa(lv);
  const boy = [0, 0.7, 0.62, 0.5, 0.43, 0.38][text.length] * n;
  ctx.font = `700 ${boy}px ${YAZI}`;
  const hedef = [0, 1, 0.76, 0.84, 0.88, 0.92][text.length] * n;
  const m = ctx.measureText(text);
  const en = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  // Geniş sayılar hafifçe daralır, yükseklikleri korunur.
  const sx = Math.min(1, hedef / en);
  ctx.setTransform(sx, 0, 0, 1, n / 2, n / 2);
  ctx.fillText(text, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const keskin = kanal(ctx, n);
  return { n, keskin, bulanik: bulan(keskin, n, Math.max(1, Math.round(n * 0.022))) };
}
