import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defterOku, defterYaz, durumGecerli, oyunOku, oyunYaz } from '../src/kayit.ts';
import { drop, newGame, tilt } from '../src/logic/game.ts';

const kasa = new Map<string, string>();
beforeEach(() => {
  kasa.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kasa.get(k) ?? null, setItem: (k: string, v: string) => void kasa.set(k, v) });
});

describe('kayıt', () => {
  it('oyun kaydedilip aynen geri gelir', () => {
    let s = newGame(5);
    for (let i = 0; i < 40; i++) s = s.status === 'play' ? drop(s).state : tilt(s, 1).state;
    oyunYaz({ durum: s, raf: [{ levels: [1, 2, 3, 4, 5], score: 10 }] });
    expect(oyunOku()).toEqual({ durum: s, raf: [{ levels: [1, 2, 3, 4, 5], score: 10 }] });
  });
  it('bozuk kayıtlar reddedilir, oyun yine açılır', () => {
    for (const bozuk of ['', '{', 'null', '[]', '{"durum":{}}', '{"durum":{"v":1,"grid":[]}}']) {
      kasa.set('pudra.oyun.2', bozuk); kasa.set('pudra.defter.1', bozuk);
      expect(oyunOku()).toBeNull();
      expect(defterOku().ayar.efekt).toBe(true);
    }
    const s = newGame(1);
    expect(durumGecerli({ ...s, piece: { ...s.piece, cells: [] } })).toBe(false);
    expect(durumGecerli({ ...s, score: NaN })).toBe(false);
  });
  it('depolama hata verse de çökmez', () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } });
    expect(oyunOku()).toBeNull();
    expect(() => defterYaz(defterOku())).not.toThrow();
  });
});
