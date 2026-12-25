import { DILLER, type Dil } from './dil.ts';
import type { BoxRecord, Cell, GameState, Piece } from './logic/types.ts';
import { KURAL } from './rules.ts';
import { TEMALAR, type Tema } from './vakit.ts';

export interface Ayarlar { efekt: boolean; muzik: boolean; azHareket: boolean; sayi: boolean; tema: Tema; /** null: cihazın dili */ dil: Dil | null }
export interface Sarki { vitrin: number; kutular: number[][] }
export interface Defter {
  /** Karşılama ve ilk üç öğretici hamle yapıldı mı? */
  acildi: boolean;
  rekor: number;
  kesif: number[];
  goruldu: string[];
  sarkilar: Sarki[];
  ayar: Ayarlar;
}
export interface Oyun { durum: GameState; raf: BoxRecord[] }

const OYUN = 'pudra.oyun.2', DEFTER = 'pudra.defter.1';

/** Depolama kapalıysa (özel sekme, dolu disk) oyun yine çalışır, yalnızca hatırlamaz. */
function yaz(k: string, v: unknown): void { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* hatırlanmaz */ } }
function oku(k: string): unknown { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } }

const tam = (v: unknown, a = 0, b = Number.MAX_SAFE_INTEGER): v is number => Number.isInteger(v) && (v as number) >= a && (v as number) <= b;
const nesne = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const hucre = (c: unknown): c is Cell => nesne(c) && tam(c.id, 1) && tam(c.lv, 0, 900) && (c.lv !== 0 || tam(c.hp, 1, 2));
const parca = (p: unknown): p is Piece => nesne(p) && Array.isArray(p.cells) && Array.isArray(p.at) && p.cells.length > 0 && p.cells.length < 4
  && p.cells.length === p.at.length && p.cells.every(hucre) && p.at.every((a) => Array.isArray(a) && a.length === 2 && a.every((n) => tam(n, -2, 2)));
const seviyeler = (k: unknown): k is number[] => Array.isArray(k) && k.length === KURAL.sutun && k.every((n) => tam(n, 1, 900));

export function durumGecerli(s: unknown): s is GameState {
  if (!nesne(s) || s.v !== 1 || !Array.isArray(s.grid) || s.grid.length !== KURAL.toplamSatir) return false;
  if (!s.grid.every((r) => Array.isArray(r) && r.length === KURAL.sutun && r.every((c) => c === null || hucre(c)))) return false;
  return parca(s.piece) && parca(s.next) && tam(s.turn, 1) && tam(s.vitrin, 1) && tam(s.score) && tam(s.boxes) && tam(s.nextId, 1)
    && tam(s.tilts, 0, KURAL.egme.enFazla) && tam(s.maxLv, 1, 900) && tam(s.col, 0, KURAL.sutun - 1) && Number.isInteger(s.seed)
    && (s.status === 'play' || s.status === 'lastChance') && Array.isArray(s.script);
}

export function oyunOku(): Oyun | null {
  const o = oku(OYUN);
  if (!nesne(o) || !durumGecerli(o.durum)) return null;
  const raf = Array.isArray(o.raf) ? (o.raf as unknown[]).filter((k): k is BoxRecord => nesne(k) && seviyeler(k.levels) && tam(k.score)) : [];
  return { durum: o.durum, raf };
}
export const oyunYaz = (o: Oyun): void => yaz(OYUN, o);

export function defterOku(): Defter {
  const d = oku(DEFTER), n = nesne(d) ? d : {}, a = nesne(n.ayar) ? n.ayar : {};
  const evet = (v: unknown, yoksa: boolean): boolean => (typeof v === 'boolean' ? v : yoksa);
  const az = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    acildi: evet(n.acildi, false),
    rekor: tam(n.rekor) ? n.rekor : 0,
    kesif: Array.isArray(n.kesif) ? (n.kesif as unknown[]).filter((v): v is number => tam(v, 1, 900)) : [],
    goruldu: Array.isArray(n.goruldu) ? (n.goruldu as unknown[]).filter((v): v is string => typeof v === 'string') : [],
    sarkilar: Array.isArray(n.sarkilar) ? (n.sarkilar as unknown[]).filter((s): s is Sarki =>
      nesne(s) && tam(s.vitrin, 1) && Array.isArray(s.kutular) && s.kutular.every(seviyeler)).slice(0, 6) : [],
    ayar: { efekt: evet(a.efekt, true), muzik: evet(a.muzik, evet(a.ortam, true)), azHareket: evet(a.azHareket, az), sayi: evet(a.sayi, true), tema: TEMALAR.find((t) => t === a.tema) ?? 'sistem', dil: DILLER.find((t) => t === a.dil) ?? null },
  };
}
export const defterYaz = (d: Defter): void => yaz(DEFTER, d);
