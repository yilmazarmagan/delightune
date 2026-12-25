import { expect, it } from 'vitest';
import { koyuMu, saatVakti } from '../src/vakit.ts';
it('koyu tema saatten bağımsızdır, açık temada gece paleti hiç gelmez', () => {
  for (let s = 0; s < 24; s++) { expect(saatVakti(s, true)).toBe('gece'); expect(saatVakti(s, false)).not.toBe('gece'); }
  expect([8, 13, 19, 23].map((s) => saatVakti(s, false))).toEqual(['sabah', 'gunduz', 'aksam', 'aksam']);
});
it('seçilen tema sistemi ezer, sistem seçiliyken telefon ne diyorsa odur', () => {
  expect([koyuMu('sistem', true), koyuMu('sistem', false)]).toEqual([true, false]);
  expect([koyuMu('acik', true), koyuMu('koyu', false)]).toEqual([false, true]);
});
