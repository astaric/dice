const en = {
  title: 'Dice',
  hint: 'Tap to throw, or drag and flick',
  hintKeys: 'Click or press Space to throw',
  dice: (n: number): string => (n === 1 ? 'die' : 'dice'),
  fewer: 'Fewer dice',
  more: 'More dice',
  throw: 'Throw the dice',
  settings: 'Settings',
  sound: 'Sound',
  shake: 'Shake to throw',
  shakeDenied: 'Motion access was not allowed',
  total: (sum: number, values: number[]) => (values.length > 1 ? `Total ${sum}: ${values.join(', ')}` : `${sum}`),
  history: 'Earlier throws',
  failed: 'The dice could not be loaded. Try reloading the page.',
};

const sl: typeof en = {
  title: 'Kocke',
  hint: 'Tapni za met ali povleci in vrzi',
  hintKeys: 'Klikni ali pritisni preslednico za met',
  dice: (n) => (n === 1 ? 'kocka' : n === 2 ? 'kocki' : n <= 4 ? 'kocke' : 'kock'),
  fewer: 'Manj kock',
  more: 'Več kock',
  throw: 'Vrzi kocke',
  settings: 'Nastavitve',
  sound: 'Zvok',
  shake: 'Stresi za met',
  shakeDenied: 'Dostop do gibanja ni bil dovoljen',
  total: (sum, values) => (values.length > 1 ? `Skupaj ${sum}: ${values.join(', ')}` : `${sum}`),
  history: 'Prejšnji meti',
  failed: 'Kock ni bilo mogoče naložiti. Poskusi znova naložiti stran.',
};

/** `?lang=sl` or `?lang=en` in the address overrides the browser's language. */
const wanted = new URLSearchParams(location.search).get('lang') ?? navigator.languages?.[0] ?? navigator.language;
const slovene = wanted.toLowerCase().startsWith('sl');
export const lang = slovene ? 'sl' : 'en';
export const t = slovene ? sl : en;
