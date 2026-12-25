import { dil, type Dil } from './dil.ts';

/** Lokumların adı, rengi ve notası. Dizin = seviye; 0 şeker taşıdır. */
export interface LokumBilgi { ad: Record<Dil, string>; renk: string; nota: string; hz: number }

const n = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export const LOKUMLAR: readonly LokumBilgi[] = [
  { ad: { tr: 'Şeker taşı', en: 'Sugar rock' }, renk: '#E4E6EA', nota: '', hz: 0 },
  { ad: { tr: 'Sade', en: 'Plain' }, renk: '#F6EBDD', nota: 'D4', hz: n(62) },
  { ad: { tr: 'Limon', en: 'Lemon' }, renk: '#FFD84D', nota: 'E4', hz: n(64) },
  { ad: { tr: 'Gül', en: 'Rose' }, renk: '#FF8FB1', nota: 'F#4', hz: n(66) },
  { ad: { tr: 'Nane', en: 'Mint' }, renk: '#6FE0C8', nota: 'A4', hz: n(69) },
  { ad: { tr: 'Portakal', en: 'Orange' }, renk: '#FF8A3D', nota: 'B4', hz: n(71) },
  { ad: { tr: 'Fıstık', en: 'Pistachio' }, renk: '#7DB548', nota: 'D5', hz: n(74) },
  { ad: { tr: 'Nar', en: 'Pomegranate' }, renk: '#C81E4A', nota: 'E5', hz: n(76) },
  { ad: { tr: 'Menekşe', en: 'Violet' }, renk: '#8B6FE8', nota: 'F#5', hz: n(78) },
  { ad: { tr: 'Kahve', en: 'Coffee' }, renk: '#6B4430', nota: 'A5', hz: n(81) },
  { ad: { tr: 'Yaban mersini', en: 'Blueberry' }, renk: '#2F4BC0', nota: 'B5', hz: n(83) },
  { ad: { tr: 'Gece yarısı', en: 'Midnight' }, renk: '#14162E', nota: 'D6', hz: n(86) },
  // 2048'in ötesi: 4096, 8192, 16384, 32768, 65536. Sonrası bu beşini yeniden dolaşır.
  { ad: { tr: 'Şafak', en: 'Dawn' }, renk: '#F7A98B', nota: 'A4', hz: n(69) },
  { ad: { tr: 'Buz', en: 'Ice' }, renk: '#A5D3EA', nota: 'B4', hz: n(71) },
  { ad: { tr: 'Zümrüt', en: 'Emerald' }, renk: '#0F6B53', nota: 'D5', hz: n(74) },
  { ad: { tr: 'Erik', en: 'Plum' }, renk: '#5E2154', nota: 'E5', hz: n(76) },
  { ad: { tr: 'Kehribar', en: 'Amber' }, renk: '#DB9A1C', nota: 'F#5', hz: n(78) },
];
/** Tasarımdaki asıl seri; koleksiyonun ana rafı. */
export const SERI = 11;
/** Seviyenin görünüş dizini: 16'dan sonra 12-16 arası döner. */
export const cesit = (lv: number): number => (lv <= 16 ? lv : 12 + ((lv - 12) % 5));
export const lokum = (lv: number): LokumBilgi => LOKUMLAR[cesit(lv)];
export const lokumAdi = (lv: number): string => lokum(lv).ad[dil()];
