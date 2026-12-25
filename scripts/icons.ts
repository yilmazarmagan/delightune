// Logoyu uygulama simgelerine ve açılış ekranının görseline çizer: node scripts/icons.ts
import { writeFileSync } from 'node:fs';
import { logoCiz } from './logo.ts';
import { png } from './png.ts';
const yaz = (ad: string, n: number, olcek: number, zeminli = true): void =>
  writeFileSync(new URL(`../public/${ad}.png`, import.meta.url), png(n, n, logoCiz(n, olcek, zeminli)));
yaz('ikon-180', 180, 1);
yaz('ikon-192', 192, 1);
yaz('ikon-512', 512, 1);
yaz('ikon-maske-512', 512, 0.8);
yaz('logo', 528, 1, false);
