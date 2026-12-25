import { expect, it } from 'vitest';
import { muzikOlcusu } from '../src/audio/ses.ts';
import { defterOku } from '../src/kayit.ts';

it('müzik ölçüleri seyrek kalır, ölçü dışına taşmaz ve hep re majör notalarında kalır', () => {
  const dizi = new Set([2, 4, 6, 7, 9, 11]);
  for (let i = 0; i < 400; i++) {
    const n = muzikOlcusu(i);
    expect(n.length).toBeLessThanOrEqual(6);
    for (const x of n) {
      expect(x.vurus).toBeLessThan(4);
      expect(dizi.has(Math.round(69 + 12 * Math.log2(x.hz / 440)) % 12)).toBe(true);
    }
  }
});

it('eski kayıtta kapatılan ortam sesi, müzik kapalı olarak taşınır', () => {
  const kutu: Record<string, string> = { 'pudra.defter.1': JSON.stringify({ ayar: { ortam: false } }) };
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => kutu[k] ?? null, setItem: () => {} } });
  expect(defterOku().ayar.muzik).toBe(false);
  kutu['pudra.defter.1'] = '{}';
  expect(defterOku().ayar.muzik).toBe(true);
});
