/** Dokunma, fare ve klavyeyi oyunun dört hamlesine çevirir. */
export interface Hamleler {
  kaydir(d: number): void;
  sutuna(x: number): void;
  dondur(): void;
  birak(): void;
  eg(d: -1 | 1): void;
  egim(oran: number): void;
  hucre(): number;
}

export function kontrolBagla(el: HTMLElement, h: Hamleler, etkin: () => boolean): void {
  let id = -1, x0 = 0, y0 = 0, adimX = 0, t0 = 0;
  let yon: 'yok' | 'yatay' | 'dikey' | 'bitti' = 'yok';
  let iz: { x: number; y: number; t: number }[] = [];

  el.addEventListener('pointerdown', (e) => {
    if (!etkin()) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      h.sutuna(e.clientX);
      if (e.button === 0) h.birak();
      if (e.button === 2) h.dondur();
      return;
    }
    if (id !== -1) return;
    id = e.pointerId; x0 = adimX = e.clientX; y0 = e.clientY; t0 = e.timeStamp; yon = 'yok';
    iz = [{ x: x0, y: y0, t: t0 }];
    try { el.setPointerCapture(id); } catch { /* parmak çoktan kalkmış */ }
  });

  let fareX = -1;
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      if (etkin() && e.clientX !== fareX) h.sutuna(e.clientX);
      fareX = e.clientX;
      return;
    }
    if (e.pointerId !== id || yon === 'bitti') return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    iz.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    iz = iz.filter((p) => e.timeStamp - p.t < 90);
    if (yon === 'yok' && Math.hypot(dx, dy) > 10) {
      yon = Math.abs(dy) > Math.abs(dx) * 1.2 ? 'dikey' : 'yatay';
      adimX = e.clientX;
    }
    const ilk = iz[0], ms = Math.max(8, e.timeStamp - ilk.t);
    const vy = (e.clientY - ilk.y) / ms, vx = (e.clientX - ilk.x) / ms;
    // Aşağı kaydırma: baştan dikey hareket ya da sürüklemenin sonunda kararlı bir fiske
    if ((yon === 'dikey' && dy > 44) || (yon === 'yatay' && vy > 0.75 && vy > Math.abs(vx) * 2.2 && e.clientY - ilk.y > 34)) {
      yon = 'bitti'; h.egim(0); h.birak();
      return;
    }
    if (yon !== 'yatay') return;
    const adim = h.hucre() * 0.82;
    while (Math.abs(e.clientX - adimX) >= adim * 0.6) {
      const d = Math.sign(e.clientX - adimX);
      h.kaydir(d);
      adimX += d * adim;
    }
    h.egim(Math.max(-1, Math.min(1, (e.clientX - adimX) / adim)));
  });

  const bitir = (e: PointerEvent, iptal: boolean) => {
    if (e.pointerId !== id) return;
    id = -1;
    h.egim(0);
    if (!iptal && yon === 'yok' && e.timeStamp - t0 < 500) h.dondur();
  };
  el.addEventListener('pointerup', (e) => bitir(e, false));
  el.addEventListener('pointercancel', (e) => bitir(e, true));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  // iOS: sayfa kaymasın, yakınlaşmasın. Uzun bir levha (koleksiyon, nasıl oynanır) ise tek parmakla kayar.
  document.addEventListener('touchmove', (e) => {
    const levha = (e.target as Element | null)?.closest?.('#levha');
    if (levha && levha.scrollHeight > levha.clientHeight && e.touches.length === 1) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (!etkin() || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLocaleLowerCase('en');
    if (k === 'arrowleft') h.kaydir(-1);
    else if (k === 'arrowright') h.kaydir(1);
    else if (e.repeat) { if (k !== ' ' && !k.startsWith('arrow')) return; }
    else if (k === 'arrowup') h.dondur();
    else if (k === 'arrowdown' || k === ' ') h.birak();
    else if (k === 'q') h.eg(-1);
    else if (k === 'e') h.eg(1);
    else return;
    e.preventDefault();
  });
}
