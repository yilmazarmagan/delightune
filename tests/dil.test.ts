import { afterEach, expect, it } from 'vitest';
import { cihazDili, dilAyarla, m, METIN, sayi } from '../src/dil.ts';
import { lokumAdi, LOKUMLAR } from '../src/lokumlar.ts';

afterEach(() => dilAyarla('tr'));

it('iki dilde de her metin dolu ve İngilizcede Türkçe harf kalmamış', () => {
  const yaz = (v: unknown): string => (typeof v === 'function' ? (v as (...a: unknown[]) => string)(2, 3, 4) : String(v));
  for (const k of Object.keys(METIN.tr) as (keyof typeof METIN.tr)[]) {
    expect(yaz(METIN.tr[k]).length, k).toBeGreaterThan(1);
    expect(yaz(METIN.en[k]).length, k).toBeGreaterThan(1);
    expect(yaz(METIN.en[k]), k).not.toMatch(/[ğşıİçöüĞŞÇÖÜ]/);
  }
  for (const l of LOKUMLAR) expect(l.ad.en).not.toBe(l.ad.tr);
});

it('dil değişince metin, lokum adı ve sayı biçimi birlikte değişir', () => {
  expect([m().puan, lokumAdi(3), sayi(12990)]).toEqual(['Puan', 'Gül', '12.990']);
  dilAyarla('en');
  expect([m().puan, lokumAdi(3), sayi(12990)]).toEqual(['Score', 'Rose', '12,990']);
  expect(m().vitrinOzet(1, '256', 3)).toBe('1 box, biggest 256. Your 3 biggest sweets come with you.');
});

it('seçim yoksa cihazın ilk dili geçerlidir', () => {
  expect([['tr-TR', 'en'], ['tr'], ['en-US', 'tr'], ['de'], []].map(cihazDili)).toEqual(['tr', 'tr', 'en', 'en', 'en']);
});
