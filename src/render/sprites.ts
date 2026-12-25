import { lokum } from '../lokumlar.ts';
import { CERCEVE, lokumCiz } from './lokumShader.ts';
import { rakamMaskesi } from './rakam.ts';

export type Yuz = 'rakam' | 'desen';
const icerik = (lv: number, yuz: Yuz, n: number) => (lv > 0 && yuz === 'rakam' ? rakamMaskesi(lv, n) : undefined);
/** Anahtar: seviye; 0 taş, -1 çatlak taş. */
export type Sprites = Map<number, HTMLCanvasElement>;

const nefes = (): Promise<void> => new Promise((r) => setTimeout(r));
const kasa = new Map<string, HTMLCanvasElement>();

/** Lokumları verilen hücre boyuna (gerçek piksel) göre bir kez çizer. Aralarda ekrana nefes aldırır. */
export async function spriteHazirla(hucre: number, yuz: Yuz, isik: number, iptal: () => boolean, enCok = 11): Promise<Sprites | null> {
  const n = Math.max(24, Math.round(hucre * CERCEVE));
  const out: Sprites = new Map();
  const ust = Array.from({ length: Math.max(0, enCok - 11) }, (_, i) => 12 + i);
  for (const lv of [1, 2, 3, 4, 5, 6, 0, 7, 8, 9, 10, 11, -1, ...ust]) {
    const key = [lv, n, yuz, isik].join();
    let c = kasa.get(key);
    if (!c) {
      await nefes();
      if (iptal()) return null;
      c = document.createElement('canvas');
      c.width = c.height = n;
      const px = lokumCiz(Math.max(0, lv), n, {
        isik, catlak: lv < 0, rakam: icerik(lv, yuz, n * 0.82),
      });
      c.getContext('2d')!.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, n, n), 0, 0);
      if (kasa.size > 90) kasa.delete(kasa.keys().next().value!);
      kasa.set(key, c);
    }
    out.set(lv, c);
  }
  return out;
}
export const renk = (lv: number): string => lokum(Math.max(0, lv)).renk;

/** Ekranlarda (koleksiyon, karşılama) kullanılan tek lokum. */
export function tekSprite(lv: number, css: number, o: { yuz: Yuz; isik: number; pudrali?: boolean }): HTMLCanvasElement {
  const n = Math.round(css * CERCEVE * Math.min(3, devicePixelRatio || 1)), c = document.createElement('canvas');
  c.width = c.height = n;
  c.style.width = c.style.height = `${css * CERCEVE}px`;
  const px = lokumCiz(Math.max(0, lv), n, { catlak: lv < 0, isik: o.isik, pudrali: o.pudrali, rakam: o.pudrali ? undefined : icerik(lv, o.yuz, n * 0.82) });
  c.getContext('2d')!.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, n, n), 0, 0);
  return c;
}
