/** Oyunun bütün denge sayıları burada. Simülasyonla ayarlandı. */
export const KURAL = {
  sutun: 5,
  satir: 7,
  /** Taşan parçanın sığabilmesi için mantığın tuttuğu toplam satır (7 + en uzun parça). */
  toplamSatir: 10,

  parca: { tekli: 0.2, ikili: 0.5, uclu: 0.3, ucluDuzOrani: 0.5 },
  seviyeAgirligi: 0.85,
  /** Gece yarısı (2048). Sayılar burada bitmez; bu seviyeden sonraki her birleşme bir şölendir. */
  solenSeviyesi: 11,

  tas: { baslangicTuru: 30, turBasina: 0.002, ustSinir: 0.7, darbe: 2 },

  egme: { baslangic: 1, kutuBasina: 2, enFazla: 3 },

  /** Tepsi taşınca oyun bitmez: en büyük birkaç lokum kalır, yeni vitrin başlar. */
  vitrin: { kalan: 3, enAzEgme: 1 },

  puan: { kutuCarpani: 5, solen: 10_000 },
} as const;

/** Gelebilecek en yüksek parça seviyesi. */
export function parcaSeviyeSiniri(tur: number, ulasilan: number): number {
  return Math.max(3, Math.min(6, ulasilan - 1, 3 + Math.floor(tur / 40)));
}

/** Bir parçada taş çıkma olasılığı. */
export function tasOlasiligi(tur: number): number {
  const { baslangicTuru, turBasina, ustSinir } = KURAL.tas;
  return tur <= baslangicTuru ? 0 : Math.min(ustSinir, (tur - baslangicTuru) * turBasina);
}
