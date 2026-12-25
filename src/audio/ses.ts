import { lokum } from '../lokumlar.ts';
import * as T from './tini.ts';

type Ad = 'pit' | 'kurdele' | 'catlak' | 'kristal' | 'tepsi' | 'ufle';
/** Re majör pentatonik; zincirde üste eklenen sesler buradan gelir. */
const DIZI = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86].map((m) => 440 * 2 ** ((m - 69) / 12));
const EN_COK = 18;

interface Kanal { src: AudioBufferSourceNode; g: GainNode; bit: number }

/** Ses grafiği. Hem canlı hem çevrimdışı (ölçüm için) bağlamda kurulabilir. */
export class Grafik {
  readonly efekt: GainNode;
  readonly ortam: GainNode;
  readonly sarki: GainNode;
  readonly muzik: GainNode;
  private kanallar: Kanal[] = [];
  private bellek = new Map<string, AudioBuffer>();
  readonly ac: BaseAudioContext;

  constructor(ac: BaseAudioContext) {
    this.ac = ac;
    const son = ac.createGain();
    son.gain.value = 1;
    const sinir = ac.createDynamicsCompressor();
    sinir.threshold.value = -9; sinir.knee.value = 6; sinir.ratio.value = 20; sinir.attack.value = 0.002; sinir.release.value = 0.16;
    // Son emniyet: yumuşak doyma, tam ölçeği asla geçmez.
    const doy = ac.createWaveShaper();
    const e = new Float32Array(2049);
    for (let i = 0; i < e.length; i++) { const x = (i / 1024 - 1) * 1.5; e[i] = Math.tanh(x) * 0.86; }
    doy.curve = e;
    const olcek = ac.createGain();
    olcek.gain.value = 1 / 1.5;
    son.connect(sinir).connect(olcek).connect(doy).connect(ac.destination);

    const yanki = ac.createConvolver();
    const kanallar = [0, 1].map((k) => T.oda(k, ac.sampleRate) as Float32Array<ArrayBuffer>);
    const ir = ac.createBuffer(2, kanallar[0].length, ac.sampleRate);
    kanallar.forEach((d, k) => ir.copyToChannel(d, k));
    yanki.buffer = ir;
    const islak = ac.createGain();
    islak.gain.value = 0.3;
    yanki.connect(islak).connect(son);

    const yol = (g: number): GainNode => { const n = ac.createGain(); n.gain.value = g; n.connect(son); n.connect(yanki); return n; };
    this.efekt = yol(1);
    this.sarki = yol(1);
    this.muzik = yol(0);
    this.ortam = ac.createGain();
    this.ortam.gain.value = 0;
    this.ortam.connect(son);
  }

  private tampon(ad: string, uret: () => Float32Array): AudioBuffer {
    let b = this.bellek.get(ad);
    if (!b) {
      const d = uret();
      b = this.ac.createBuffer(1, d.length, T.HIZ);
      b.copyToChannel(d as Float32Array<ArrayBuffer>, 0);
      this.bellek.set(ad, b);
    }
    return b;
  }
  notaTampon = (hz: number): AudioBuffer => this.tampon('n' + hz.toFixed(1), () => T.nota(hz));
  sesTampon = (ad: Ad | 'ortam'): AudioBuffer => this.tampon(ad, T[ad]);

  /** Tek ses. Perde ve şiddet her seferinde çok az oynar; ses sayısı sınırlıdır. */
  cal(b: AudioBuffer, g: number, o: { t?: number; hiz?: number; oynama?: number; yol?: GainNode; pan?: number } = {}): void {
    const { ac } = this, t = Math.max(ac.currentTime, o.t ?? 0);
    this.kanallar = this.kanallar.filter((k) => k.bit > ac.currentTime);
    if (this.kanallar.length >= EN_COK) {
      const eski = this.kanallar.shift()!;
      eski.g.gain.setTargetAtTime(0, ac.currentTime, 0.012);
      eski.src.stop(ac.currentTime + 0.08);
    }
    const src = ac.createBufferSource(), n = ac.createGain();
    src.buffer = b;
    const r = (o.hiz ?? 1) * (1 + (Math.random() * 2 - 1) * (o.oynama ?? 0.004));
    src.playbackRate.value = r;
    n.gain.value = g * (0.92 + Math.random() * 0.16);
    src.connect(n);
    let cikis: AudioNode = n;
    if (o.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = o.pan; n.connect(p); cikis = p; }
    cikis.connect(o.yol ?? this.efekt);
    src.start(t);
    this.kanallar.push({ src, g: n, bit: t + b.duration / r });
  }

  // ---------- oyunun sesleri ----------

  nota(lv: number, g = 0.42, o: { t?: number; pan?: number; yol?: GainNode } = {}): void {
    const l = lokum(lv);
    this.cal(this.notaTampon(l.hz), g, o);
    // 2048'in ötesinde notaya bir oktav alttan derinlik eklenir.
    if (lv > 11) this.cal(this.notaTampon(l.hz / 2), g * 0.6, o);
  }
  /** Yeni lokumun notası; her zincir adımında üstüne bir ses daha. */
  birlesme(lv: number, zincir: number, pan = 0): void {
    const t = this.ac.currentTime;
    this.nota(lv, 0.44, { pan });
    const kok = Math.max(0, DIZI.findIndex((h) => Math.abs(h - lokum(lv).hz) < 1));
    for (let i = 1; i < Math.min(zincir, 5); i++) {
      let k = kok + i * 2;
      while (k >= DIZI.length) k -= 5; // dizinin dışına taşan ses bir oktav aşağı katlanır
      this.cal(this.notaTampon(DIZI[k]), 0.27 - i * 0.025, { t: t + i * 0.042, pan });
    }
  }
  inis(boy: number): void { this.cal(this.sesTampon('pit'), 0.5 + boy * 0.06, { hiz: [1.3, 1.3, 1.06, 0.86][boy] ?? 1, oynama: 0.05 }); }
  kurdele(): void { this.cal(this.sesTampon('kurdele'), 0.2, { oynama: 0.05 }); }
  tas(kirildi: boolean): void { this.cal(this.sesTampon(kirildi ? 'kristal' : 'catlak'), kirildi ? 0.32 : 0.3, { oynama: 0.05 }); }
  egme(yon: number): void { this.cal(this.sesTampon('tepsi'), 0.42, { oynama: 0.04, pan: yon * 0.25 }); }
  hak(): void { const t = this.ac.currentTime; this.nota(4, 0.2, { t: t + 0.05 }); this.nota(6, 0.2, { t: t + 0.15 }); }
  /** Şölen: bütün notalardan ağır ağır açılan akor. */
  solen(): void {
    const t = this.ac.currentTime;
    this.cal(this.notaTampon(DIZI[0] / 2), 0.4, { t });
    DIZI.forEach((hz, i) => this.cal(this.notaTampon(hz), 0.3 - i * 0.012, { t: t + 0.12 + i * 0.13, pan: (i / 10 - 0.5) * 0.6 }));
    for (const k of [0, 2, 5, 7]) this.cal(this.notaTampon(DIZI[k]), 0.2, { t: t + 1.75 });
  }
  /** Vitrin dolunca: günü kapatan sakin üç nota. */
  kapanis(): void {
    const t = this.ac.currentTime + 0.1;
    this.cal(this.sesTampon('ufle'), 0.22, { t });
    [DIZI[3], DIZI[2], DIZI[0]].forEach((hz, i) => this.cal(this.notaTampon(hz), 0.36, { t: t + 0.25 + i * 0.42 }));
    this.cal(this.notaTampon(DIZI[0] / 2), 0.26, { t: t + 1.09 });
  }

  // ---------- vitrinin şarkısı ----------

  /** Bir kutunun beş notasını, altına yumuşak bir bas koyarak bir ölçü halinde çalar. Süresini döndürür. */
  olcu(levels: number[], sira: number, t: number, sonuncu = false): number {
    const v = 0.215, tepe = levels.indexOf(Math.max(...levels));
    // Ritmi kutunun kendisi seçer: en büyük lokum nerede duruyorsa vurgu oradadır.
    const ritim = [[0, 2, 3, 4, 6], [0, 1, 3, 4, 6], [0, 1, 2, 4, 6], [0, 2, 3, 4.5, 6], [0, 1, 2, 3, 4]][tepe] ?? [0, 1, 2, 3, 4];
    const bas = [62, 59, 55, 57][sira % 4];
    const f = (m: number): number => 440 * 2 ** ((m - 69) / 12);
    levels.forEach((lv, i) => this.nota(lv, i === tepe ? 0.4 : 0.29, { t: t + ritim[i] * v, yol: this.sarki, pan: (i - 2) * 0.12 }));
    this.cal(this.notaTampon(f(bas - 12)), 0.3, { t, yol: this.sarki });
    this.cal(this.notaTampon(f(bas - 5)), 0.15, { t: t + 4 * v, yol: this.sarki });
    if (sonuncu) [62, 66, 69, 74].forEach((m, i) => this.cal(this.notaTampon(f(m)), 0.24, { t: t + 8 * v + i * 0.06, yol: this.sarki }));
    return 8 * v;
  }
}

/** Dört akorluk sakin döngü. Her ölçüde bas ve akordan rastgele iki üç nota; hiçbir tur ötekinin aynısı olmaz. */
const AKOR = [[50, 62, 66, 69, 74], [47, 62, 66, 69, 71], [43, 62, 67, 71, 74], [45, 64, 69, 71, 76]];
export const VURUS = 0.62;
export function muzikOlcusu(i: number, rast: () => number = Math.random): { hz: number; vurus: number; g: number }[] {
  const [bas, ...ust] = AKOR[i % 4], f = (m: number): number => 440 * 2 ** ((m - 69) / 12);
  const notalar = [{ hz: f(bas), vurus: 0, g: 0.2 }];
  // Her dördüncü turun son ölçüsü nefes alır.
  if (i % 16 === 15) return notalar;
  let k = Math.floor(rast() * ust.length);
  for (const v of [0.5, 1.5, 2, 3, 3.5]) {
    if (rast() < 0.42) continue;
    k = Math.max(0, Math.min(ust.length - 1, k + (rast() < 0.5 ? -1 : 1)));
    notalar.push({ hz: f(ust[k]), vurus: v, g: 0.1 + rast() * 0.05 });
  }
  return notalar;
}

/** Tarayıcının ses izni, uykuya dalma ve geri dönme işleri. */
export class Ses {
  private g: Grafik | null = null;
  private ac: AudioContext | null = null;
  private ortamSrc: AudioBufferSourceNode | null = null;
  private acik = { efekt: true, muzik: true };
  private calan = 0;
  private olcuNo = 0;
  private olcuT = 0;

  constructor() {
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const) window.addEventListener(e, this.uyan, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ac?.suspend().catch(() => {});
      else void this.ac?.resume().catch(() => {});
    });
    setInterval(this.muzikYurut, 500);
    window.addEventListener('pageshow', () => void this.ac?.resume().catch(() => {}));
  }

  /** İlk dokunuşta ses açılır; arama ya da kilit ekranından dönünce de buradan canlanır. */
  private uyan = (): void => {
    if (this.ac?.state === 'running') return;
    if (this.ac) {
      const eski = this.ac;
      void eski.resume().catch(() => {});
      // iOS bazen bağlamı geri vermez; o zaman sonraki dokunuşta yenisi kurulur.
      setTimeout(() => { if (this.ac === eski && eski.state !== 'running' && !document.hidden) { void eski.close().catch(() => {}); this.ac = this.g = this.ortamSrc = null; } }, 700);
      return;
    }
    try {
      // Sessiz anahtarına uyar, dinlenen müziği kesmez.
      const n = navigator as Navigator & { audioSession?: { type: string } };
      if (n.audioSession) n.audioSession.type = 'ambient';
      this.ac = new AudioContext({ latencyHint: 'interactive' });
      this.g = new Grafik(this.ac);
      void this.ac.resume().catch(() => {});
      this.uygula();
      void this.isit();
    } catch (e) { console.warn('Ses açılamadı', e); this.ac = this.g = null; }
  };

  /** Tamponları oyun akarken, kare atlatmadan hazırlar. */
  private async isit(): Promise<void> {
    const g = this.g!;
    const isler = [() => g.sesTampon('pit'), ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((l) => () => g.notaTampon(lokum(l).hz)),
      ...(['tepsi', 'kurdele', 'catlak', 'kristal', 'ufle'] as const).map((a) => () => g.sesTampon(a)),
      ...[...new Set(AKOR.flat())].map((m) => () => g.notaTampon(440 * 2 ** ((m - 69) / 12)))];
    for (const i of isler) { if (this.g !== g) return; i(); await new Promise((r) => setTimeout(r, 24)); }
    if (this.g === g) { g.sesTampon('ortam'); this.uygula(); }
  }

  ayarla(efekt: boolean, muzik: boolean): void { this.acik = { efekt, muzik }; this.uygula(); }
  /** Bir sonraki ölçüyü biraz önceden yazar. Vitrinin şarkısı çalarken müzik susar. */
  private muzikYurut = (): void => {
    const { g, ac } = this;
    if (!g || !ac || ac.state !== 'running' || !this.acik.muzik || this.sarkida) return;
    if (this.olcuT < ac.currentTime) this.olcuT = ac.currentTime + 0.4;
    while (this.olcuT < ac.currentTime + 1.3) {
      for (const n of muzikOlcusu(this.olcuNo)) g.cal(g.notaTampon(n.hz), n.g, { t: this.olcuT + n.vurus * VURUS, yol: g.muzik, oynama: 0.002 });
      this.olcuNo++;
      this.olcuT += 4 * VURUS;
    }
  };
  private sarkida = false;
  private uygula(): void {
    const { g, ac } = this;
    if (!g || !ac) return;
    g.efekt.gain.setTargetAtTime(this.acik.efekt ? 1 : 0, ac.currentTime, 0.03);
    const calsin = this.acik.muzik && !this.sarkida;
    g.muzik.gain.setTargetAtTime(calsin ? 0.55 : 0, ac.currentTime, calsin ? 0.5 : 0.08);
    g.ortam.gain.setTargetAtTime(calsin ? 0.04 : 0, ac.currentTime, calsin ? 0.8 : 0.08);
    if (this.acik.muzik && !this.ortamSrc) {
      this.ortamSrc = ac.createBufferSource();
      this.ortamSrc.buffer = g.sesTampon('ortam');
      this.ortamSrc.loop = true;
      this.ortamSrc.connect(g.ortam);
      this.ortamSrc.start();
    }
  }

  /** Ses hazırsa çalar, değilse sessizce geçer. */
  ver(f: (g: Grafik) => void): void {
    if (!this.g || this.ac?.state !== 'running' || !this.acik.efekt) return;
    f(this.g);
  }
  /** Koleksiyonda bilerek dokunulan nota: efektler kapalı olsa da duyulur. */
  dinlet(lv: number): void { if (this.g) this.g.nota(lv, 0.42, { yol: this.g.sarki }); }

  /** Kutuları sırayla çalar. `vur` her ölçünün başında çağrılır. Döndürdüğü işlev durdurur. */
  sarki(kutular: number[][], vur: (i: number) => void, bitti: () => void): () => void {
    const no = ++this.calan;
    this.sarkida = true; this.uygula();
    const son = (): void => { this.sarkida = false; this.uygula(); bitti(); };
    const { g, ac } = this;
    let zaman = 0;
    const dur = (): void => {
      if (this.calan !== no) return;
      this.calan++;
      clearTimeout(zaman);
      if (g && ac) { g.sarki.gain.setTargetAtTime(0, ac.currentTime, 0.06); setTimeout(() => g.sarki.gain.setTargetAtTime(1, ac.currentTime, 0.01), 420); }
      son();
    };
    let i = 0, t = (ac?.currentTime ?? 0) + 0.12;
    const adim = (): void => {
      if (this.calan !== no) return;
      if (i >= kutular.length) { this.calan++; son(); return; }
      const sure = g && ac ? g.olcu(kutular[i], i, Math.max(t, ac.currentTime), i === kutular.length - 1) : 1.72;
      vur(i++);
      t += sure;
      zaman = window.setTimeout(adim, i === kutular.length ? sure * 1000 + 1300 : Math.max(200, ac ? (t - ac.currentTime) * 1000 - 40 : sure * 1000));
    };
    adim();
    return dur;
  }
}
