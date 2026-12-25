/**
 * Bütün sesler burada sayısal olarak üretilir; dosya yok.
 * Karakter: kalimba ile santur arası, sıcak, kısa, ahşap.
 */
export const HIZ = 44100;
const buf = (sn: number): Float32Array => new Float32Array(Math.floor(sn * HIZ));

let tohum = 1;
const rnd = (): number => {
  tohum = (Math.imul(tohum, 1664525) + 1013904223) | 0;
  return (tohum >>> 0) / 4294967296;
};
const beyaz = (): number => rnd() * 2 - 1;

/** Sönümlü sinüs ekler (özyinelemeli osilatör: örnek başına sin çağrısı yok). */
function kismi(d: Float32Array, hz: number, g: number, sonum: number, bas = 0, faz = 0): void {
  if (hz > HIZ * 0.42) return;
  const w = 2 * Math.PI * hz / HIZ, k = 2 * Math.cos(w), r = Math.exp(-1 / (sonum * HIZ));
  let y1 = Math.sin(faz - w), y2 = Math.sin(faz - 2 * w), e = g;
  const atak = Math.floor(0.0022 * HIZ);
  for (let i = Math.floor(bas * HIZ), n = 0; i < d.length; i++, n++) {
    const y = k * y1 - y2;
    y2 = y1; y1 = y;
    d[i] += y * e * (n < atak ? n / atak : 1);
    e *= r;
    if (e < 1e-5) break;
  }
}

/** Tek kutuplu alçak geçirenle yumuşatılmış, sönen gürültü. */
function hisir(d: Float32Array, g: number, sonum: number, kesim: number, bas = 0, alt = 0): void {
  const a = 1 - Math.exp(-2 * Math.PI * kesim / HIZ), b = alt ? 1 - Math.exp(-2 * Math.PI * alt / HIZ) : 0;
  let l = 0, h = 0, e = g;
  const r = Math.exp(-1 / (sonum * HIZ));
  for (let i = Math.floor(bas * HIZ); i < d.length; i++) {
    l += a * (beyaz() - l);
    h += b * (l - h);
    d[i] += (l - h) * e;
    e *= r;
    if (e < 1e-5) break;
  }
}

function bitir(d: Float32Array, tepe: number): Float32Array {
  let m = 0;
  for (const v of d) m = Math.max(m, Math.abs(v));
  const k = m ? tepe / m : 0, son = Math.min(d.length, Math.floor(0.03 * HIZ));
  for (let i = 0; i < d.length; i++) d[i] *= k;
  for (let i = 0; i < son; i++) d[d.length - 1 - i] *= i / son; // kuyruk çıtlamasın
  return d;
}

/** Lokumun notası: dil gövdesi + çift tel + küçük ahşap vuruş. */
export function nota(hz: number): Float32Array {
  tohum = Math.round(hz);
  const d = buf(1.7);
  // Tizlere çıktıkça üst kısmiler kısılır, bip gibi duyulmaz.
  const sicak = Math.min(1, 440 / hz);
  kismi(d, hz, 1, 0.52 * (0.6 + 0.4 * sicak));
  kismi(d, hz * 1.0021, 0.42, 0.62 * (0.6 + 0.4 * sicak)); // santurun ikinci teli
  kismi(d, hz * 0.5, 0.2, 0.2);
  kismi(d, hz * 2.003, 0.26 * sicak, 0.24);
  kismi(d, hz * 3.01, 0.13 * sicak, 0.12);
  kismi(d, hz * 5.42, 0.1 * sicak * sicak, 0.045);
  kismi(d, 196, 0.32, 0.024);
  kismi(d, 410, 0.16, 0.014);
  hisir(d, 0.5, 0.006, 1900);
  return bitir(d, 0.8);
}

/** Yumuşak jöle "pıt": alçalan kısa gövde. */
export function pit(): Float32Array {
  tohum = 7;
  const d = buf(0.2);
  let f = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / HIZ;
    f += 2 * Math.PI * (205 + 250 * Math.exp(-t * 42)) / HIZ;
    d[i] = Math.sin(f) * Math.exp(-t * 27) * Math.min(1, t / 0.003);
  }
  kismi(d, 415, 0.22, 0.03);
  hisir(d, 0.9, 0.012, 1100);
  return bitir(d, 0.8);
}

export function kurdele(): Float32Array {
  tohum = 21;
  const d = buf(0.42);
  for (let i = 0; i < 9; i++) hisir(d, 0.35 + rnd() * 0.5, 0.012 + rnd() * 0.028, 4200, i * 0.03 + rnd() * 0.016, 900);
  return bitir(d, 0.55);
}

export function catlak(): Float32Array {
  tohum = 33;
  const d = buf(0.32);
  for (let i = 0; i < 9; i++) {
    const t = rnd() ** 1.7 * 0.18;
    hisir(d, 0.4 + rnd() * 0.7, 0.0025, 5200, t, 700);
    kismi(d, 900 + rnd() * 1500, 0.14, 0.008, t);
  }
  return bitir(d, 0.6);
}

export function kristal(): Float32Array {
  tohum = 55;
  const d = buf(0.95);
  const dizi = [1174.7, 1318.5, 1480, 1760, 1975.5, 2349.3, 2637];
  hisir(d, 0.55, 0.02, 4200, 0, 600);
  for (let i = 0; i < 16; i++) kismi(d, dizi[Math.floor(rnd() * dizi.length)] * (1 + beyaz() * 0.006), 0.2 * (1 - i / 22), 0.05 + rnd() * 0.12, rnd() ** 1.5 * 0.42);
  return bitir(d, 0.5);
}

/** Ahşap tepsi: sürtünme, kayma ve sonda tok bir dayanma. */
export function tepsi(): Float32Array {
  tohum = 77;
  const d = buf(0.75);
  let l = 0, m = 0, g = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / HIZ;
    l += 0.11 * (beyaz() - l);
    m += 0.02 * (l - m);
    if (i % 260 === 0) g = 0.65 + rnd() * 0.5; // damar damar takılma
    const zarf = Math.min(1, t / 0.07) * Math.max(0, 1 - t / 0.44);
    d[i] = (l - m) * zarf * g * 1.2;
  }
  for (const [f, a, s] of [[142, 0.5, 0.05], [233, 0.3, 0.035], [391, 0.13, 0.02]]) kismi(d, f, a, s, 0.39);
  hisir(d, 0.4, 0.01, 900, 0.39);
  return bitir(d, 0.6);
}

/** Pudra bulutu gibi yumuşak bir nefes (vitrin yenilenirken). */
export function ufle(): Float32Array {
  tohum = 91;
  const d = buf(1.3);
  let l = 0, m = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / HIZ, k = 0.03 + 0.09 * Math.sin(Math.min(1, t / 1.3) * Math.PI);
    l += k * (beyaz() - l);
    m += 0.012 * (l - m);
    d[i] = (l - m) * Math.sin(Math.min(1, t / 1.3) * Math.PI) ** 1.6;
  }
  return bitir(d, 0.5);
}

/** Ortam: kapalı bir dükkânın uzak uğultusu; dikişsiz döner. */
export function ortam(): Float32Array {
  tohum = 5;
  const n = HIZ * 9, x = HIZ, ham = new Float32Array(n + x);
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < ham.length; i++) {
    a += 0.018 * (beyaz() - a); b += 0.05 * (a - b); c += 0.0015 * (b - c);
    ham[i] = b - c;
  }
  const d = ham.slice(0, n);
  for (let i = 0; i < x; i++) { const k = i / x; d[i] = ham[i] * Math.sqrt(k) + ham[n + i] * Math.sqrt(1 - k); }
  let m = 0;
  for (const v of d) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < n; i++) d[i] *= 0.8 / m;
  return d;
}

/** Kısa, koyu, stereo oda yankısı. Evrişim düğmesi bağlamın kendi örnekleme hızını şart koşar. */
export function oda(kanal: number, hiz: number): Float32Array {
  tohum = 101 + kanal * 17;
  const d = new Float32Array(Math.floor(1.15 * hiz));
  let l = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / hiz;
    l += (0.34 * Math.exp(-t * 2.2) + 0.05) * (beyaz() - l);
    d[i] = l * Math.exp(-t * 5.2) * Math.min(1, t / 0.006);
  }
  return bitir(d, 0.5);
}
