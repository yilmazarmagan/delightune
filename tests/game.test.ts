import { describe, expect, it } from 'vitest';
import {
  canTilt, drop, emptyGrid, findGroups, isStone, landing, makePiece, moveTo, newGame, placements, preview, rotate, SHAPES, tilt,
} from '../src/logic/game.ts';
import type { GameEvent, GameState, Piece, Shape } from '../src/logic/types.ts';
import { parcaSeviyeSiniri, tasOlasiligi } from '../src/rules.ts';

/** Satırlar yukarıdan aşağı yazılır. '.' boş, 'S' taş, 'C' çatlak taş, a = 10, b = 11. */
function board(...rows: string[]): GameState {
  const s = newGame(1);
  let id = 1000;
  s.grid = emptyGrid();
  rows.reverse().forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    s.grid[y][x] = ch === 'S' ? { id: id++, lv: 0, hp: 2 } : ch === 'C' ? { id: id++, lv: 0, hp: 1 } : { id: id++, lv: parseInt(ch, 36) };
  }));
  return s;
}
function show(s: GameState): string[] {
  return s.grid.map((r) => r.map((c) => (!c ? '.' : isStone(c) ? (c.hp === 1 ? 'C' : 'S') : c.lv.toString(36))).join('')).filter((r) => r !== '.....').reverse();
}
function hold(s: GameState, shape: Shape, levels: number[], col: number, rot = 0): GameState {
  const piece: Piece = { shape, cells: levels.map((lv, i) => ({ id: 500 + i, lv })), at: SHAPES[shape].map(([x, y]) => [x, y]) };
  let r: GameState = { ...s, piece };
  for (let i = 0; i < rot; i++) r = rotate(r);
  return moveTo(r, col);
}
const of = <T extends GameEvent['t']>(ev: GameEvent[], t: T) => ev.filter((e) => e.t === t) as Extract<GameEvent, { t: T }>[];

describe('iniş', () => {
  it('parça ilk temas ettiği yerde durur, sonra lokumlar ayrılıp düşer', () => {
    const r = drop(hold(board('5....', '6....'), 'iki', [1, 2], 0));
    expect(of(r.events, 'land')[0].cells.map((c) => c.y)).toEqual([2, 2]);
    expect(of(r.events, 'fall')[0].moves).toEqual([{ id: 501, from: { x: 1, y: 2 }, to: { x: 1, y: 0 } }]);
    expect(show(r.state)).toEqual(['1....', '5....', '62...']);
  });
  it('dört dönüş başa döner ve duvardan taşmaz', () => {
    let s = hold(board(), 'uc', [1, 2, 3], 4);
    expect(s.col).toBe(3);
    const first = JSON.stringify(s.piece.at);
    for (let i = 0; i < 4; i++) {
      s = rotate(s);
      for (const c of landing(s.grid, s.piece, s.col)) { expect(c.x).toBeGreaterThanOrEqual(0); expect(c.x).toBeLessThan(5); expect(c.y).toBeGreaterThanOrEqual(0); }
    }
    expect(JSON.stringify(s.piece.at)).toBe(first);
  });
  it('durumu değiştirmez (saf)', () => {
    const s = hold(board('11111'), 'tek', [1], 0);
    const before = JSON.stringify(s);
    drop(s); tilt(s, 1); preview(s); rotate(s);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('birleşme', () => {
  it('iki aynı lokum bir üst seviyeye çıkar, en alt hücrede oluşur', () => {
    const r = drop(hold(board('3....'), 'tek', [3], 0));
    expect(show(r.state)).toEqual(['4....']);
    expect(r.state.score).toBe(16);
  });
  it('üçlü grup 1, dörtlü grup 2 seviye yükselir', () => {
    expect(show(drop(hold(board('2.2..'), 'tek', [2], 1)).state)).toEqual(['.3...']);
    expect(show(drop(hold(board('2....', '2.2..'), 'tek', [2], 1)).state)).toEqual(['.4...']);
  });
  it('eşitlikte bırakılan sütuna yakın hücre seçilir', () => {
    expect(show(drop(hold(board('..22.'), 'tek', [2], 4)).state)).toEqual(['....3']);
    expect(show(drop(hold(board('.22..'), 'tek', [2], 0)).state)).toEqual(['3....']);
  });
  it('zincirleme birleşir ve puan zincir adımıyla çarpılır', () => {
    const r = drop(hold(board('3....', '4....', '5....'), 'tek', [3], 0));
    expect(of(r.events, 'merge').map((m) => m.chain)).toEqual([1, 2, 3]);
    expect(show(r.state)).toEqual(['6....']);
    expect(r.state.score).toBe(16 * 1 + 32 * 2 + 64 * 3);
  });
  it('çapraz değen lokumlar birleşmez', () => {
    expect(findGroups(board('2....', '.2...').grid)).toEqual([]);
  });
  it('2048den sonra da büyür; iki Gece yarısı şölendir', () => {
    const r = drop(hold(board('b....'), 'tek', [11], 0));
    expect(show(r.state)).toEqual(['c....']);
    expect(r.state.score).toBe(4096 + 10_000);
    expect(of(r.events, 'merge')[0].groups[0].solen).toBe(true);
    expect(show(drop(hold(board('a....', 'a.a..'), 'tek', [10], 1)).state)).toEqual(['.c...']);
  });
});

describe('kutu', () => {
  it('beş farklı lokum paketlenir, en yükseği kalır', () => {
    const r = drop(hold(board('12.45'), 'tek', [3], 2));
    expect(show(r.state)).toEqual(['....5']);
    expect(r.state.boxes).toBe(1);
    expect(r.state.score).toBe((2 + 4 + 8 + 16) * 5);
    expect(r.state.bestBox?.levels).toEqual([1, 2, 3, 4, 5]);
  });
  it('en alttaki sıradan başlar, üsttekiler sonra düşer', () => {
    const r = drop(hold(board('6....', '12.45'), 'tek', [3], 2));
    expect(of(r.events, 'box')[0].y).toBe(0);
    expect(show(r.state)).toEqual(['6...5']);
  });
  it('taş olan sıra paketlenmez', () => {
    expect(drop(hold(board('12.S5'), 'tek', [3], 2)).state.boxes).toBe(0);
  });
  it('her iki kutuda bir eğme hakkı gelir, üçü geçmez', () => {
    const one = drop(hold(board('12.45'), 'tek', [3], 2)).state;
    expect(one.tilts).toBe(1);
    const two = drop(hold({ ...board('12.45'), boxes: 1 }, 'tek', [3], 2));
    expect(two.state.tilts).toBe(2);
    expect(of(two.events, 'box')[0].gained).toBe(true);
    expect(drop(hold({ ...board('12.45'), boxes: 1, tilts: 3 }, 'tek', [3], 2)).state.tilts).toBe(3);
  });
  it('birleşme kutudan önce gelir', () => {
    const q = drop(hold(board('..3..', '12345'), 'tek', [3], 2));
    expect(q.events.find((e) => e.t !== 'land' && e.t !== 'fall')?.t).toBe('merge');
  });
});

describe('şeker taşı', () => {
  it('ilk darbede çatlar, ikincide pudraya dönüşür', () => {
    const a = drop(hold(board('2S...'), 'tek', [2], 0));
    expect(show(a.state)).toEqual(['3C...']);
    expect(of(a.events, 'merge')[0].stones[0].broken).toBe(false);
    const b = drop(hold(a.state, 'tek', [3], 0));
    expect(show(b.state)).toEqual(['4....']);
    expect(of(b.events, 'merge')[0].stones[0].broken).toBe(true);
  });
  it('aynı adımda iki komşu tetiklense de tek darbe alır', () => {
    // Taşın solunda 2ler, sağında 4ler aynı anda birleşir.
    const s = hold(board('2S4..'), 'uc', [6, 2, 4], 1);
    const r = drop(s);
    const first = of(r.events, 'merge')[0];
    expect(first.groups).toHaveLength(2);
    expect(first.stones).toHaveLength(1);
    expect(r.state.grid.flat().find(isStone)?.hp).toBe(1);
  });
  it('yanındaki sıra paketlenince de darbe alır', () => {
    const r = drop(hold(board('S....', '12.45'), 'tek', [3], 2));
    expect(show(r.state)).toEqual(['C...5']);
  });
  it('taşlar birbirleriyle birleşmez', () => {
    expect(findGroups(board('SS...').grid)).toEqual([]);
  });
});

describe('eğme', () => {
  it('her şey kayar, birleşir; tur ve parça harcanmaz', () => {
    const s = board('1....', '2.2.S');
    const r = tilt(s, 1);
    expect(show(r.state)).toEqual(['....1', '...3C']);
    expect(r.state.turn).toBe(s.turn);
    expect(r.state.piece).toEqual(s.piece);
    expect(r.state.tilts).toBe(0);
  });
  it('sola kayma', () => {
    expect(show(tilt(board('.3.4.'), -1).state)).toEqual(['34...']);
  });
  it('kayınca altı boşalan düşer', () => {
    expect(show(tilt(board('5....', '34...'), 1).state)).toEqual(['....5', '...34']);
    expect(show(tilt(board('..5..', '..4..', '3.6..'), -1).state)).toEqual(['5....', '4....', '36...']);
  });
  it('hiçbir şey oynamayacaksa hak harcanmaz', () => {
    const s = board('34...');
    expect(canTilt(s, -1)).toBe(false);
    expect(tilt(s, -1).state).toBe(s);
    expect(canTilt(s, 1)).toBe(true);
  });
  it('hak yoksa eğilmez', () => {
    expect(canTilt({ ...board('3....'), tilts: 0 }, 1)).toBe(false);
  });
});

describe('sonsuz oyun', () => {
  const full = () => board('1....', '2....', '1....', '7....', '1....', '9....', '8....');
  it('taşınca oyun bitmez: en büyük üç lokum kalır, yeni vitrin başlar', () => {
    const s = { ...hold({ ...full(), tilts: 0 }, 'tek', [5], 0), score: 500, turn: 300, boxes: 7 };
    const r = drop(s);
    const e = of(r.events, 'renew')[0];
    expect(e.kept.map((c) => c.cell.lv)).toEqual([9, 8, 7]);
    expect(e.gone).toHaveLength(5);
    expect(show(r.state)).toEqual(['7....', '9....', '8....']);
    expect(r.state).toMatchObject({ status: 'play', vitrin: 2, turn: 1, boxes: 0, tilts: 1, score: 500 });
  });
  it('hak varsa önce son şans gelir; eğdikten sonra hâlâ taşıyorsa vitrin yenilenir', () => {
    const r = drop(hold(full(), 'iki', [5, 6], 0, 1));
    expect(r.state.status).toBe('lastChance');
    expect(r.state.vitrin).toBe(1);
    expect(drop(r.state).events).toEqual([]);
    const t = tilt(r.state, 1);
    expect(t.state).toMatchObject({ status: 'play', vitrin: 2 });
  });
  it('son şansta eğme birleşme yaratırsa aynı vitrin sürer', () => {
    const s = board('6....', '1....', '2....', '6....', '1....', '3....', '2.2..', '3..4.');
    const r = tilt({ ...s, status: 'lastChance' }, 1);
    expect(r.state).toMatchObject({ status: 'play', vitrin: 1, turn: s.turn });
  });
  it('taşlar yeni vitrine geçmez', () => {
    const r = drop(hold({ ...board('S....', 'S....', 'S....', 'S....', 'S....', 'S....', 'S....'), tilts: 0 }, 'tek', [5], 0));
    expect(show(r.state)).toEqual(['5....']);
  });
  it('7. satır dolu ama taşmıyorsa sürer', () => {
    expect(drop(hold(board('2....', '1....', '2....', '1....', '2....', '1....'), 'tek', [5], 0)).state.vitrin).toBe(1);
  });
  it('gelişigüzel 3000 hamlede hiç kilitlenmez, tepsi hep geçerli kalır', () => {
    let s = newGame(99);
    for (let i = 0; i < 3000; i++) {
      s = s.status === 'lastChance' ? tilt(s, i % 2 ? 1 : -1).state : drop(moveTo(i % 3 ? s : rotate(s), (i * 7) % 5)).state;
      if (s.status === 'play') expect(s.grid.slice(7).flat().every((c) => !c)).toBe(true);
    }
    expect(s.vitrin).toBeGreaterThan(5);
  });
});

describe('parça üretimi', () => {
  it('dağılım ve kısıtlar tutar', () => {
    const s = newGame(42);
    s.maxLv = 9;
    const n = 20000, count: Record<string, number> = { tek: 0, iki: 0, uc: 0, L: 0 };
    let stones = 0;
    for (let i = 0; i < n; i++) {
      const p = makePiece(s, 130);
      count[p.shape]++;
      if (p.cells.some(isStone)) stones++;
      p.cells.forEach((a, i) => p.cells.forEach((b, j) => {
        const d = Math.abs(p.at[i][0] - p.at[j][0]) + Math.abs(p.at[i][1] - p.at[j][1]);
        if (d === 1) expect(a.lv).not.toBe(b.lv);
      }));
      for (const c of p.cells) expect(c.lv).toBeLessThanOrEqual(6);
    }
    expect(count.tek / n).toBeCloseTo(0.2, 1);
    expect(count.iki / n).toBeCloseTo(0.5, 1);
    expect(count.uc / count.L).toBeCloseTo(1, 0);
    expect(stones / n).toBeCloseTo(0.2, 1);
  });
  it('seviye sınırı ve taş olasılığı formülleri', () => {
    expect(parcaSeviyeSiniri(1, 1)).toBe(3);
    expect(parcaSeviyeSiniri(200, 5)).toBe(4);
    expect(parcaSeviyeSiniri(40, 9)).toBe(4);
    expect(parcaSeviyeSiniri(999, 11)).toBe(6);
    expect(tasOlasiligi(30)).toBe(0);
    expect(tasOlasiligi(80)).toBeCloseTo(0.1);
    expect(tasOlasiligi(5000)).toBe(0.7);
  });
  it('aynı tohum aynı oyunu verir, kayıttan dönen durum aynı sürer', () => {
    let a = newGame(7), b = JSON.parse(JSON.stringify(newGame(7))) as GameState;
    for (let i = 0; i < 20; i++) { a = drop(a).state; b = drop(JSON.parse(JSON.stringify(b))).state; }
    expect(b).toEqual(a);
  });
  it('ikili için bütün sütun ve dönüşler denenir (4+5+4+5)', () => {
    expect([...placements(hold(board(), 'iki', [1, 2], 0))].length).toBe(18);
  });
});

describe('önizleme', () => {
  it('inecek yeri ve birleşecekleri gösterir', () => {
    const s = hold(board('5....', '62...'), 'iki', [1, 2], 0);
    const p = preview(s);
    expect(p.cells.map((c) => [c.x, c.y])).toEqual([[1, 1], [0, 2]]);
    expect(p.merging.has(501)).toBe(true);
    expect(p.merging.size).toBe(2);
  });
});
