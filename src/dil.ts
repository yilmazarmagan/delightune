/** Oyundaki bütün metinler. İki dil aynı biçimi paylaşır: birinde eksik kalan satır derlenmez. */
export const AD = 'Delightune';
export const DILLER = ['tr', 'en'] as const;
export type Dil = (typeof DILLER)[number];

const tr = {
  tanitim: 'Lokumları birleştir, büyüt, kutula.',
  puan: 'Puan', enBuyuk: 'En büyük', sirada: 'Sırada',
  ayarlar: 'Ayarlar', solaEg: 'Sola eğ', sagaEg: 'Sağa eğ', tepsi: 'Oyun tepsisi',
  egmeHakki: (n: number) => `${n} eğme hakkı`,

  karsilama: 'Hoş geldin. Lokumları birleştir, kutuların şarkısını dinle.', basla: 'Başla',

  sonEgme: 'Tepsi taştı. Son bir eğme?',
  ipucuBirak: (dokun: boolean): string => (dokun ? 'Aşağı kaydır, tepsiye insin' : 'Tıkla, tepsiye insin'),
  ipucuBirles: 'Aynı sayının üstüne bırak: 4 + 4 = 8',
  ipucuDondur: (dokun: boolean): string => (dokun ? 'Dokun, parça dönsün' : 'Sağ tıkla, parça dönsün'),
  ipucuYanina: '8’i 8’in yanına ya da üstüne getir',
  ipucuKutu: 'Yan yana beş farklı sayı bir kutu olur',
  ipucuEg: 'Tepsiyi eğ, her şey o yana kaysın',
  kutuCikti: 'Kutun rafa çıktı. Her kutu şarkına bir ezgi ekler',
  yeniLokum: (ad: string, sayi: string) => `Yeni lokum: ${ad}, ${sayi}`,
  solen: 'Şölen',

  muzik: 'Müzik', muzikAlt: 'Arkada çalan sakin kalimba',
  efekt: 'Ses efektleri', efektAlt: 'Birleşme notaları, iniş, kutu',
  sayiAyar: 'Lokumlarda sayı', sayiAlt: 'Kapalıyken içlerinde desen görünür',
  azHareket: 'Az hareket', azHareketAlt: 'Sallanma ve parıltı azalır',
  tema: 'Tema', sistem: 'Sistem', acik: 'Açık', koyu: 'Koyu', dil: 'Dil',
  oyunaDon: 'Oyuna dön', ayarlaraDon: 'Ayarlara dön', nasil: 'Nasıl oynanır', koleksiyon: 'Koleksiyon',
  bastan: 'Baştan başla', bastanEmin: 'Puan sıfırlansın mı? Evet',

  yerlestir: 'Yerleştir',
  yerlestirAlt: (dokun: boolean): string => (dokun
    ? 'Yana kaydırınca parça gider, dokununca döner, aşağı kaydırınca tepsiye iner. Süre yok, istediğin kadar düşün.'
    : 'Fareyle yerini seç. Sol tık bırakır, sağ tık döndürür. Klavyede yan oklar taşır, yukarı ok döndürür, boşluk bırakır. Süre yok, istediğin kadar düşün.'),
  birlestir: 'Birleştir',
  birlestirAlt: 'Yan yana ya da üst üste gelen aynı sayılar birleşip büyür. Dördü birden birleşirse sayı iki basamak atlar.',
  kutula: 'Kutula',
  kutulaAlt: 'Bir sırada beş farklı sayı varsa kutu olur. En büyüğü tepside kalır, kutu rafa çıkar ve vitrinin şarkısına bir ezgi ekler.',
  eg: 'Tepsiyi eğ',
  egAlt: (dokun: boolean, kutu: number, enCok: number) =>
    `${dokun ? 'Alttaki oklar' : 'Oklu düğmeler ya da Q ve E'} her şeyi o yana kaydırır. Noktalar kalan hakkın: her ${kutu} kutuda bir tane kazanırsın, en çok ${enCok} tane birikir.`,
  tas: 'Şeker taşını kır',
  tasAlt: 'Taş birleşmez. Yanında iki kez birleşme ya da kutu olunca kırılır.',
  vitrinDolunca: 'Vitrin dolunca',
  vitrinDoluncaAlt: (kalan: number) => `Tepsi taşarsa eğme hakkın son bir şans verir. Yetmezse oyun bitmez: puanın ve en büyük ${kalan} lokumun yeni vitrine geçer.`,

  hepsi: 'Hepsini buldun.', kacTane: (n: number, seri: number) => `${seri} lokumdan ${n} tanesi sende.`,
  dokunCalsin: 'Dokun, notasını çalsın.', kesfedilmedi: 'Henüz keşfedilmedi', pudrali: 'pudralı',
  sarkilar: 'Vitrin şarkıların', vitrinNo: (n: number) => `${n}. vitrin`, kutuSayisi: (n: number) => `${n} kutu`,
  dinle: 'Dinle', durdur: 'Durdur',

  vitrinDoldu: (n: number) => `${n}. vitrin doldu`,
  vitrinOzet: (kutu: number, buyuk: string, kalan: number) => `${kutu ? `${kutu} kutu, en` : 'En'} büyük ${buyuk}. En iri ${kalan} lokumun seninle geliyor.`,
  sarkiyiDinle: 'Vitrinin şarkısını dinle', enIyiEzgi: 'En iyi kutunun ezgisi', yeniVitrin: 'Yeni vitrine geç',
};

const en: typeof tr = {
  tanitim: 'Merge, grow and box Turkish delight.',
  puan: 'Score', enBuyuk: 'Biggest', sirada: 'Next',
  ayarlar: 'Settings', solaEg: 'Tilt left', sagaEg: 'Tilt right', tepsi: 'Game tray',
  egmeHakki: (n) => `${n} ${n === 1 ? 'tilt' : 'tilts'} left`,

  karsilama: 'Welcome. Merge the sweets and hear your boxes sing.', basla: 'Start',

  sonEgme: 'The tray is full. One last tilt?',
  ipucuBirak: (dokun) => (dokun ? 'Swipe down to drop it in' : 'Click to drop it in'),
  ipucuBirles: 'Drop it on the same number: 4 + 4 = 8',
  ipucuDondur: (dokun) => (dokun ? 'Tap to turn the piece' : 'Right-click to turn the piece'),
  ipucuYanina: 'Bring the 8 next to or on top of the 8',
  ipucuKutu: 'Five different numbers in a row make a box',
  ipucuEg: 'Tilt the tray and everything slides that way',
  kutuCikti: 'Your box is on the shelf. Each one adds a tune to your song',
  yeniLokum: (ad, sayi) => `New flavour: ${ad}, ${sayi}`,
  solen: 'Feast',

  muzik: 'Music', muzikAlt: 'Calm kalimba in the background',
  efekt: 'Sound effects', efektAlt: 'Merge notes, drops, boxes',
  sayiAyar: 'Numbers on sweets', sayiAlt: 'When off, you see patterns inside',
  azHareket: 'Less motion', azHareketAlt: 'Softer wobble and sparkle',
  tema: 'Theme', sistem: 'System', acik: 'Light', koyu: 'Dark', dil: 'Language',
  oyunaDon: 'Back to the game', ayarlaraDon: 'Back to settings', nasil: 'How to play', koleksiyon: 'Collection',
  bastan: 'Start over', bastanEmin: 'Reset your score? Yes',

  yerlestir: 'Place',
  yerlestirAlt: (dokun) => (dokun
    ? 'Swipe sideways to move the piece, tap to turn it, swipe down to drop it. There is no timer, so take as long as you like.'
    : 'Pick a spot with the mouse. Left-click drops, right-click turns. On the keyboard, side arrows move, the up arrow turns and space drops. There is no timer, so take as long as you like.'),
  birlestir: 'Merge',
  birlestirAlt: 'Matching numbers that touch side by side or stacked merge and grow. Merge four at once and the number jumps two steps.',
  kutula: 'Box',
  kutulaAlt: 'Five different numbers in a row become a box. The biggest stays in the tray, the box goes to the shelf and adds a tune to your showcase song.',
  eg: 'Tilt the tray',
  egAlt: (dokun, kutu, enCok) =>
    `${dokun ? 'The arrows below slide' : 'The arrow buttons, or Q and E, slide'} everything that way. The dots are your tilts: you earn one for every ${kutu} boxes and can hold up to ${enCok}.`,
  tas: 'Break the sugar rock',
  tasAlt: 'Rocks never merge. Two merges or boxes right beside one will break it.',
  vitrinDolunca: 'When the showcase is full',
  vitrinDoluncaAlt: (kalan) => `If the tray overflows, a spare tilt gives you one last chance. If that is not enough, the game still goes on: your score and your ${kalan} biggest sweets move to a new showcase.`,

  hepsi: 'You found them all.', kacTane: (n, seri) => `You have ${n} of ${seri} flavours.`,
  dokunCalsin: 'Tap one to hear its note.', kesfedilmedi: 'Not discovered yet', pudrali: 'powdered',
  sarkilar: 'Your showcase songs', vitrinNo: (n) => `Showcase ${n}`, kutuSayisi: (n) => `${n} ${n === 1 ? 'box' : 'boxes'}`,
  dinle: 'Play', durdur: 'Stop',

  vitrinDoldu: (n) => `Showcase ${n} is full`,
  vitrinOzet: (kutu, buyuk, kalan) => `${kutu ? `${kutu} ${kutu === 1 ? 'box' : 'boxes'}, biggest` : 'Biggest'} ${buyuk}. Your ${kalan} biggest sweets come with you.`,
  sarkiyiDinle: 'Play the showcase song', enIyiEzgi: 'Tune of your best box', yeniVitrin: 'Open a new showcase',
};

export const METIN = { tr, en } as const;
let secili: Dil = 'tr';
export const dil = (): Dil => secili;
export const dilAyarla = (d: Dil): void => { secili = d; };
/** Oyuncu seçmediyse cihazın dili: Türkçe ise Türkçe, değilse İngilizce. */
export const cihazDili = (diller: readonly string[]): Dil => (/^tr\b/i.test(diller[0] ?? '') ? 'tr' : 'en');
/** Seçili dilin metinleri. */
export const m = (): typeof tr => METIN[secili];
export const sayi = (n: number): string => n.toLocaleString(secili === 'tr' ? 'tr-TR' : 'en-US');
