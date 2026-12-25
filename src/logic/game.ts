import { KURAL, parcaSeviyeSiniri, tasOlasiligi } from '../rules.ts';
import type {
  BoxRecord, Cell, Dir, GameEvent, GameState, MergeGroup, Move, Piece, Placed, Pos, ScriptPiece, Shape, StoneHit,
} from './types.ts';

const W = KURAL.sutun;
const H = KURAL.toplamSatir;

export type Grid = (Cell | null)[][];
export const isStone = (c: Cell | null): boolean => !!c && c.lv === 0;
export const emptyGrid = (): Grid => Array.from({ length: H }, () => Array<Cell | null>(W).fill(null));
const cloneGrid = (g: Grid): Grid => g.map((r) => r.map((c) => (c ? { ...c } : null)));
const NEIGH = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

// ---------- rastgelelik: durum içinde taşınan tohum, böylece mantık saf kalır ----------

function rand(s: GameState): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = s.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- parçalar ----------

/** Yatay başlangıç duruşları, eksen (0,0). */
export const SHAPES: Record<Shape, [number, number][]> = {
  tek: [[0, 0]],
  iki: [[0, 0], [1, 0]],
  uc: [[0, 0], [-1, 0], [1, 0]],
  L: [[0, 0], [1, 0], [0, 1]],
};
/** Bitişik hücre çiftleri (dizin olarak); hepsi eksene komşudur. */
const linked = (n: number): number[] => Array.from({ length: Math.max(0, n - 1) }, (_, i) => i + 1);

function pickLevel(s: GameState, cap: number, not: number): number {
  let total = 0;
  for (let l = 1; l <= cap; l++) if (l !== not) total += KURAL.seviyeAgirligi ** (l - 1);
  let r = rand(s) * total;
  for (let l = 1; l <= cap; l++) {
    if (l === not) continue;
    r -= KURAL.seviyeAgirligi ** (l - 1);
    if (r <= 0) return l;
  }
  return not === cap ? cap - 1 : cap;
}

/** `turn`: parçanın oynanacağı tur. */
export function makePiece(s: GameState, turn: number): Piece {
  const scripted = s.script.shift();
  if (scripted) return fromScript(s, scripted);
  const r = rand(s);
  const { tekli, ikili, ucluDuzOrani } = KURAL.parca;
  const shape: Shape = r < tekli ? 'tek' : r < tekli + ikili ? 'iki' : rand(s) < ucluDuzOrani ? 'uc' : 'L';
  const cap = parcaSeviyeSiniri(turn, s.maxLv);
  const n = SHAPES[shape].length;
  // Eksen önce seçilir; diğer hücreler yalnızca eksene komşu olduğundan ondan farklı olmaları yeter.
  const levels = [pickLevel(s, cap, 0)];
  for (const _ of linked(n)) levels.push(pickLevel(s, cap, levels[0]));
  const cells: Cell[] = levels.map((lv) => ({ id: s.nextId++, lv }));
  if (rand(s) < tasOlasiligi(turn)) {
    const c = cells[Math.floor(rand(s) * n)];
    c.lv = 0;
    c.hp = KURAL.tas.darbe;
  }
  return { shape, cells, at: SHAPES[shape].map(([x, y]) => [x, y]) };
}

function fromScript(s: GameState, sp: ScriptPiece): Piece {
  let p: Piece = {
    shape: sp.shape,
    cells: sp.levels.map((lv) => ({ id: s.nextId++, lv })),
    at: SHAPES[sp.shape].map(([x, y]) => [x, y]),
  };
  for (let i = 0; i < (sp.rot ?? 0); i++) p = { ...p, at: turnCw(p.at) };
  return p;
}

const turnCw = (at: [number, number][]): [number, number][] => at.map(([x, y]) => [y, x === 0 ? 0 : -x]);

export function clampCol(p: Piece, col: number): number {
  const xs = p.at.map((a) => a[0]);
  return Math.max(-Math.min(...xs), Math.min(W - 1 - Math.max(...xs), col)) + 0;
}

/** Üç hamle de yeni durum döndürür; tur saymaz. */
export function moveTo(s: GameState, col: number): GameState {
  return { ...s, col: clampCol(s.piece, col) };
}
export function rotate(s: GameState): GameState {
  const piece = { ...s.piece, at: turnCw(s.piece.at) };
  return { ...s, piece, col: clampCol(piece, s.col) };
}

// ---------- yeni oyun ----------

export function newGame(seed: number, script: ScriptPiece[] = []): GameState {
  const s = {
    v: 1, seed: seed | 0, grid: emptyGrid(), col: 2, turn: 1, score: 0, boxes: 0, vitrin: 1,
    tilts: KURAL.egme.baslangic, maxLv: 1, bestBox: null, status: 'play', nextId: 1,
    script: script.map((p) => ({ ...p })),
  } as unknown as GameState;
  s.piece = makePiece(s, 1);
  s.next = makePiece(s, 2);
  s.col = clampCol(s.piece, 2);
  return s;
}

function cloneState(s: GameState): GameState {
  return { ...s, grid: cloneGrid(s.grid), script: [...s.script] };
}

// ---------- tepsinin fiziği ----------

/** Parçanın bütün olarak durduğu yer. */
export function landing(grid: Grid, piece: Piece, col: number): Placed[] {
  let base = 0;
  const minDy = Math.min(...piece.at.map((a) => a[1]));
  for (const [dx, dy] of piece.at) {
    let h = H;
    while (h > 0 && !grid[h - 1][col + dx]) h--;
    base = Math.max(base, h - dy);
  }
  base = Math.max(base, -minDy);
  return piece.at.map(([dx, dy], i) => ({ x: col + dx, y: base + dy, cell: piece.cells[i] }));
}

/** 2. adım: altı boş olan herkes kendi sütununda düşer. */
function settle(grid: Grid): Move[] {
  const moves: Move[] = [];
  for (let x = 0; x < W; x++) {
    let to = 0;
    for (let y = 0; y < H; y++) {
      const c = grid[y][x];
      if (!c) continue;
      if (y !== to) {
        grid[to][x] = c;
        grid[y][x] = null;
        moves.push({ id: c.id, from: { x, y }, to: { x, y: to } });
      }
      to++;
    }
  }
  return moves;
}

/** Kenardan değen aynı lokumların 2 ve daha büyük grupları. */
export function findGroups(grid: Grid): Pos[][] {
  const seen = new Set<number>();
  const out: Pos[][] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = grid[y][x];
    if (!c || isStone(c) || seen.has(y * W + x)) continue;
    const group: Pos[] = [];
    const stack: Pos[] = [{ x, y }];
    seen.add(y * W + x);
    while (stack.length) {
      const p = stack.pop()!;
      group.push(p);
      for (const [dx, dy] of NEIGH) {
        const nx = p.x + dx, ny = p.y + dy;
        if (grid[ny]?.[nx]?.lv === c.lv && !seen.has(ny * W + nx)) {
          seen.add(ny * W + nx);
          stack.push({ x: nx, y: ny });
        }
      }
    }
    if (group.length > 1) out.push(group);
  }
  return out;
}

/** Tetiklenen hücrelere değen her taş tek bir darbe alır. */
function hitStones(grid: Grid, triggered: Pos[]): StoneHit[] {
  const hits = new Map<number, StoneHit>();
  for (const p of triggered) for (const [dx, dy] of NEIGH) {
    const x = p.x + dx, y = p.y + dy;
    const c = grid[y]?.[x];
    if (!c || !isStone(c) || hits.has(c.id)) continue;
    c.hp = (c.hp ?? KURAL.tas.darbe) - 1;
    const broken = c.hp <= 0;
    hits.set(c.id, { id: c.id, x, y, broken });
  }
  for (const h of hits.values()) if (h.broken) grid[h.y][h.x] = null;
  return [...hits.values()];
}

function mergeStep(s: GameState, chain: number, refCol: number): GameEvent | null {
  const groups = findGroups(s.grid);
  if (!groups.length) return null;
  const out: MergeGroup[] = [];
  for (const g of groups) {
    const lv = s.grid[g[0].y][g[0].x]!.lv;
    const members = g.map((p) => ({ ...p, id: s.grid[p.y][p.x]!.id }));
    const target = [...g].sort((a, b) =>
      a.y - b.y || Math.abs(a.x - refCol) - Math.abs(b.x - refCol) || a.x - b.x)[0];
    for (const p of g) s.grid[p.y][p.x] = null;
    const to = lv + (g.length >= 4 ? 2 : 1);
    const solen = lv >= KURAL.solenSeviyesi;
    const newId = s.nextId++;
    s.grid[target.y][target.x] = { id: newId, lv: to };
    s.maxLv = Math.max(s.maxLv, to);
    const score = 2 ** to * chain + (solen ? KURAL.puan.solen : 0);
    s.score += score;
    out.push({ lv, to, solen, members, target, newId, score });
  }
  return { t: 'merge', chain, groups: out, stones: hitStones(s.grid, groups.flat()) };
}

export function findBoxRow(grid: Grid): number {
  return grid.findIndex((row) =>
    row.every((c) => c && !isStone(c)) && new Set(row.map((c) => c!.lv)).size === W);
}

function boxStep(s: GameState): GameEvent | null {
  const y = findBoxRow(s.grid);
  if (y < 0) return null;
  const cells: Placed[] = s.grid[y].map((c, x) => ({ x, y, cell: { ...c! } }));
  const keep = cells.reduce((k, c, i) => (c.cell.lv > cells[k].cell.lv ? i : k), 0);
  let sum = 0;
  for (const c of cells) {
    if (c.x === keep) continue;
    sum += 2 ** c.cell.lv;
    s.grid[y][c.x] = null;
  }
  const score = sum * KURAL.puan.kutuCarpani;
  s.score += score;
  s.boxes++;
  const before = s.tilts;
  if (s.boxes % KURAL.egme.kutuBasina === 0) s.tilts = Math.min(KURAL.egme.enFazla, s.tilts + 1);
  const record: BoxRecord = { levels: cells.map((c) => c.cell.lv), score };
  if (!s.bestBox || score > s.bestBox.score) s.bestBox = record;
  // Paketlenen sıranın bütün hücreleri (kalan lokum dahil) yanındaki taşı tetikler.
  const stones = hitStones(s.grid, cells);
  return { t: 'box', y, cells, keep, score, stones, tilts: s.tilts, gained: s.tilts > before };
}

/** 2-5. adımlar: her şey durulana kadar. */
function resolve(s: GameState, refCol: number, events: GameEvent[]): void {
  let chain = 0;
  for (;;) {
    const moves = settle(s.grid);
    if (moves.length) events.push({ t: 'fall', moves });
    const ev = mergeStep(s, chain + 1, refCol) ?? boxStep(s);
    if (!ev) return;
    if (ev.t === 'merge') chain++;
    events.push(ev);
  }
}

const overflowing = (g: Grid): boolean => g.slice(KURAL.satir).some((r) => r.some(Boolean));

/** Vitrin doldu: en büyük birkaç lokum kalır, gerisi uçar; zorluk yeniden sakin başlar. */
function renew(s: GameState, events: GameEvent[]): void {
  const all: Placed[] = [];
  s.grid.forEach((r, y) => r.forEach((c, x) => { if (c) all.push({ x, y, cell: { ...c } }); }));
  const kept = all.filter((p) => !isStone(p.cell))
    .sort((a, b) => b.cell.lv - a.cell.lv || a.y - b.y || a.x - b.x).slice(0, KURAL.vitrin.kalan);
  const gone = all.filter((p) => !kept.includes(p));
  for (const p of gone) s.grid[p.y][p.x] = null;
  s.vitrin++;
  s.turn = 1;
  s.boxes = 0;
  s.bestBox = null;
  s.tilts = Math.max(s.tilts, KURAL.vitrin.enAzEgme);
  events.push({ t: 'renew', vitrin: s.vitrin, gone, kept });
  resolve(s, (W - 1) / 2, events);
}

export interface TurnResult { state: GameState; events: GameEvent[] }

export function drop(prev: GameState): TurnResult {
  if (prev.status !== 'play') return { state: prev, events: [] };
  const s = cloneState(prev);
  const placed = landing(s.grid, s.piece, s.col);
  const events: GameEvent[] = [{ t: 'land', cells: placed.map((p) => ({ ...p, cell: { ...p.cell } })) }];
  for (const p of placed) {
    s.grid[p.y][p.x] = { ...p.cell };
    s.maxLv = Math.max(s.maxLv, p.cell.lv);
  }
  const refCol = placed.reduce((a, p) => a + p.x, 0) / placed.length;
  resolve(s, refCol, events);

  s.turn++;
  s.piece = s.next;
  s.next = makePiece(s, s.turn + 1);
  s.col = clampCol(s.piece, prev.col);
  if (overflowing(s.grid)) {
    if (s.tilts > 0) {
      s.status = 'lastChance';
      events.push({ t: 'lastChance' });
    } else renew(s, events);
  }
  return { state: s, events };
}

function slide(grid: Grid, dir: Dir): Move[] {
  const moves: Move[] = [];
  for (let y = 0; y < H; y++) {
    const row = grid[y];
    const packed = row.filter(Boolean) as Cell[];
    if (!packed.length) continue;
    const start = dir < 0 ? 0 : W - packed.length;
    packed.forEach((c, i) => {
      const from = row.indexOf(c);
      if (from !== start + i) moves.push({ id: c.id, from: { x: from, y }, to: { x: start + i, y } });
    });
    grid[y] = Array.from({ length: W }, (_, x) => packed[x - start] ?? null);
  }
  return moves;
}

/** Eğme bir şeyi yerinden oynatır mı? Boşa giden hak harcanmasın diye sorulur. */
export function canTilt(s: GameState, dir: Dir): boolean {
  if (s.tilts < 1) return false;
  return s.status === 'lastChance' || slide(s.grid.map((r) => [...r]), dir).length > 0;
}

export function tilt(prev: GameState, dir: Dir): TurnResult {
  if (!canTilt(prev, dir)) return { state: prev, events: [] };
  const s = cloneState(prev);
  s.tilts--;
  const events: GameEvent[] = [{ t: 'tilt', dir, moves: slide(s.grid, dir) }];
  resolve(s, dir < 0 ? 0 : W - 1, events);
  s.status = 'play';
  if (overflowing(s.grid)) renew(s, events);
  return { state: s, events };
}

// ---------- önizleme ----------

export interface Preview { cells: Placed[]; merging: Set<number> }

/** Bırakınca lokumların duracağı yer ve ilk adımda birleşecek olanlar. */
export function preview(s: GameState): Preview {
  const grid = s.grid.map((r) => [...r]);
  const placed = landing(grid, s.piece, s.col);
  for (const p of placed) grid[p.y][p.x] = p.cell;
  settle(grid);
  const ids = new Set(s.piece.cells.map((c) => c.id));
  const cells: Placed[] = [];
  grid.forEach((r, y) => r.forEach((c, x) => { if (c && ids.has(c.id)) cells.push({ x, y, cell: c }); }));
  const merging = new Set<number>();
  for (const g of findGroups(grid)) for (const p of g) merging.add(grid[p.y][p.x]!.id);
  return { cells, merging };
}

/** Eldeki parçanın bütün yerleşimleri (bot ve ipuçları için). */
export function* placements(s: GameState): Generator<GameState> {
  let r = s;
  const rots = s.piece.cells.length === 1 ? 1 : 4;
  for (let i = 0; i < rots; i++) {
    for (let c = 0; c < W; c++) if (clampCol(r.piece, c) === c) yield { ...r, col: c };
    r = rotate(r);
  }
}
