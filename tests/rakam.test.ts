import { expect, it } from 'vitest';
import { kisa } from '../src/render/rakam.ts';
it('büyük sayılar lokuma sığacak kadar kısalır', () => {
  expect([1, 11, 16, 17, 19, 20, 30, 45].map(kisa)).toEqual(['2', '2048', '65536', '128K', '512K', '1M', '1G', '32T']);
  expect(kisa(200)).toBe('2^200');
});
