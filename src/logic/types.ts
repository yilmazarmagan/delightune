/** Tepside duran tek bir şey: lokum (lv 1 ve üstü, sınırsız) ya da şeker taşı (lv 0, hp kalan darbe). */
export interface Cell { id: number; lv: number; hp?: number }

export type Shape = 'tek' | 'iki' | 'uc' | 'L';

/** Parça. `at` hücrelerin eksene göre konumu; x sağa, y yukarı. */
export interface Piece { shape: Shape; cells: Cell[]; at: [number, number][] }

export interface BoxRecord { levels: number[]; score: number }

export type Status = 'play' | 'lastChance';
export type Dir = -1 | 1;

export interface GameState {
  v: 1;
  seed: number;
  /** grid[y][x], y=0 en alt satır. */
  grid: (Cell | null)[][];
  piece: Piece;
  next: Piece;
  /** Parçanın eksen sütunu. */
  col: number;
  /** Bu vitrindeki tur; zorluk buna bağlıdır ve her vitrinde baştan başlar. */
  turn: number;
  /** Kaçıncı vitrin (1'den başlar). */
  vitrin: number;
  score: number;
  boxes: number;
  tilts: number;
  maxLv: number;
  bestBox: BoxRecord | null;
  status: Status;
  nextId: number;
  /** İlk oyunda öğretici olarak sırada bekleyen hazır parçalar. */
  script: ScriptPiece[];
}
export interface ScriptPiece { shape: Shape; levels: number[]; rot?: number }

export interface Pos { x: number; y: number }
export interface Placed extends Pos { cell: Cell }
export interface Move { id: number; from: Pos; to: Pos }
export interface StoneHit extends Pos { id: number; broken: boolean }
export interface MergeGroup {
  lv: number;
  to: number;
  /** İki Gece yarısı (2048) ya da daha büyüğü birleşti. */
  solen: boolean;
  members: (Pos & { id: number })[];
  target: Pos;
  newId: number;
  score: number;
}

export type GameEvent =
  | { t: 'land'; cells: Placed[] }
  | { t: 'tilt'; dir: Dir; moves: Move[] }
  | { t: 'fall'; moves: Move[] }
  | { t: 'merge'; chain: number; groups: MergeGroup[]; stones: StoneHit[] }
  | { t: 'box'; y: number; cells: Placed[]; keep: number; score: number; stones: StoneHit[]; tilts: number; gained: boolean }
  | { t: 'lastChance' }
  /** Vitrin doldu: `gone` pudraya karışır, kalanlar yeni vitrine geçer. */
  | { t: 'renew'; vitrin: number; gone: Placed[]; kept: Placed[] };
