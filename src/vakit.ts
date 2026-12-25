/** Tema sistemden gelir ya da oyuncu seçer. Açık temada duvarın rengini ve ışığını günün saati belirler. */
export type Vakit = 'sabah' | 'gunduz' | 'aksam' | 'gece';
export const TEMALAR = ['sistem', 'acik', 'koyu'] as const;
export type Tema = (typeof TEMALAR)[number];
export const saatVakti = (saat: number, koyu: boolean): Vakit =>
  koyu ? 'gece' : saat >= 5 && saat < 11 ? 'sabah' : saat >= 11 && saat < 17 ? 'gunduz' : 'aksam';
export const koyuMu = (tema: Tema, sistemKoyu: boolean): boolean => (tema === 'sistem' ? sistemKoyu : tema === 'koyu');
export const vakitBul = (tema: Tema): Vakit =>
  saatVakti(new Date().getHours(), koyuMu(tema, matchMedia('(prefers-color-scheme: dark)').matches));
