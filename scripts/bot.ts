import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
// Denge kontrolü: her yerleşimi deneyip alçak ve düzenli tepsiyi seçen basit bir bot.
import { canTilt, drop, newGame, placements, tilt } from '../src/logic/game.ts';
import type { GameState } from '../src/logic/types.ts';

const GAMES = Number(process.argv[2] ?? 100);
const LIMIT = 5000;
/** Sonsuz oyunda her vitrin eski bir oyuna denktir; kaç vitrin üst üste oynansın? */
const VITRIN = Number(process.argv[3] ?? 1);

function judge(s: GameState, vitrin: number): number {
  const h = s.grid[0].map((_, x) => s.grid.reduce((m, r, y) => (r[x] ? y + 1 : m), 0));
  let v = s.status === 'lastChance' ? -5000 : 0;
  if (s.vitrin > vitrin) v -= 1e6;
  for (let x = 0; x < h.length; x++) {
    v -= h[x] * 10 + Math.max(0, h[x] - 4) ** 2 * 12;
    if (x) v -= Math.abs(h[x] - h[x - 1]) * 3;
  }
  // Düzen: komşu lokumların seviyeleri yakın olsun, taş az olsun.
  s.grid.forEach((r, y) => r.forEach((c, x) => {
    if (!c) return;
    if (c.lv === 0) { v -= 8; return; }
    for (const n of [r[x + 1], s.grid[y + 1]?.[x]]) if (n && n.lv) v -= Math.abs(n.lv - c.lv) * 1.2;
  }));
  return v;
}

interface Result { turns: number[]; scores: number[]; tops: number[]; boxes: number[]; feasts: number; stuck: number }

function play(from: number, step: number): Result {
  const turns: number[] = [], scores: number[] = [], tops: number[] = [], boxes: number[] = [];
  let feasts = 0, stuck = 0;
  for (let g = from; g < GAMES; g += step) {
    let s = newGame(1000 + g * 7919);
    let len = 0, box = 0;
    while (s.vitrin <= VITRIN && s.turn < LIMIT) {
      let best: { v: number; r: ReturnType<typeof drop> } | null = null;
      const consider = (r: ReturnType<typeof drop>, cost: number) => {
        const v = judge(r.state, s.vitrin) - cost;
        if (!best || v > best.v) best = { v, r };
      };
      if (s.status === 'play') for (const p of placements(s)) consider(drop(p), 0);
      for (const d of [-1, 1] as const) if (canTilt(s, d)) consider(tilt(s, d), s.status === 'play' ? 40 : 0);
      const r = best!.r as ReturnType<typeof drop>;
      for (const e of r.events) if (e.t === 'merge') feasts += e.groups.filter((x) => x.solen).length;
      if (r.state.vitrin > s.vitrin) { len = s.turn; box = s.boxes; turns.push(len); boxes.push(box); }
      s = r.state;
    }
    if (s.turn >= LIMIT) stuck++;
    scores.push(s.score); tops.push(s.maxLv);
  }
  return { turns, scores, tops, boxes, feasts, stuck };
}

if (!isMainThread) parentPort!.postMessage(play(workerData.from, workerData.step));
else {
  // Oyunlar birbirinden bağımsız; dört iş parçacığına bölünür, tohumlar değişmez.
  const N = 4;
  const parts = await Promise.all(Array.from({ length: N }, (_, from) => new Promise<Result>((ok, fail) => {
    new Worker(new URL(import.meta.url), { workerData: { from, step: N }, argv: [String(GAMES), String(VITRIN)] }).once('message', ok).once('error', fail);
  })));
  report(parts);
}

function report(parts: Result[]): void {
  const turns = parts.flatMap((p) => p.turns), scores = parts.flatMap((p) => p.scores);
  const tops = parts.flatMap((p) => p.tops), boxes = parts.flatMap((p) => p.boxes);
  const feasts = parts.reduce((a, p) => a + p.feasts, 0), stuck = parts.reduce((a, p) => a + p.stuck, 0);
  const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
  const line = (n: string, a: number[]) => console.log(n.padEnd(12), 'en az', q(a, 0), '| %25', q(a, 0.25), '| ortanca', q(a, 0.5), '| %75', q(a, 0.75), '| en çok', q(a, 1));
  line('vitrin turu', turns); line('puan', scores); line('kutu', boxes); line('en yüksek', tops);
  console.log('şölen', feasts, '| bitmeyen oyun', stuck);
  const hist: Record<number, number> = {};
  tops.forEach((t) => (hist[t] = (hist[t] ?? 0) + 1));
  console.log('ulaşılan seviyeler', hist);
}
