import type { Lang } from './limits';

const en = {
  title: 'Dice',
  hint: 'Tap to throw, or drag and flick',
  hintKeys: 'Click or press Space to throw',
  count: 'Number of dice',
  fewer: 'Fewer dice',
  more: 'More dice',
  throw: 'Throw the dice',
  settings: 'Settings',
  language: 'Language',
  mode: 'Game',
  modes: { ivory: 'Ivory dice', colours: 'Colour dice', catan: 'Catan', spinner: 'Carrot' },
  spin: 'Spin the arrow',
  spinHint: 'Tap to spin, or flick the arrow',
  spinHintKeys: 'Click or press Space to spin',
  // The big word or number, the line under it, and the short form for earlier spins.
  sectors: {
    two: ['2', 'steps', '2'],
    plank: ['1', 'step or plank', '1 or plank'],
    three: ['3', 'steps', '3'],
    bridge: ['1', 'step or bridge', '1 or bridge'],
    mole: ['Mole', '', 'mole'],
  },
  events: { ship: 'Barbarians advance', trade: 'Yellow gate: trade', politics: 'Blue gate: politics', science: 'Green gate: science' },
  sound: 'Sound',
  shake: 'Shake to throw',
  shakeDenied: 'Motion access was not allowed',
  total: (sum: number, values: number[]) => (values.length > 1 ? `Total ${sum}: ${values.join(', ')}` : `${sum}`),
  history: 'Earlier throws',
  updateReady: 'New version available',
  reload: 'Reload',
  failed: 'The dice could not be loaded. Try reloading the page.',
};

const sl: typeof en = {
  title: 'Kocke',
  hint: 'Tapni za met ali povleci in vrzi',
  hintKeys: 'Klikni ali pritisni preslednico za met',
  count: 'Število kock',
  fewer: 'Manj kock',
  more: 'Več kock',
  throw: 'Vrzi kocke',
  settings: 'Nastavitve',
  language: 'Jezik',
  mode: 'Igra',
  modes: { ivory: 'Bele kocke', colours: 'Barvne kocke', catan: 'Catan', spinner: 'Korenček' },
  spin: 'Zavrti puščico',
  spinHint: 'Tapni ali zavrti puščico s prstom',
  spinHintKeys: 'Klikni ali pritisni preslednico za vrtenje',
  sectors: {
    two: ['2', 'koraka', '2'],
    plank: ['1', 'korak ali deska', '1 ali deska'],
    three: ['3', 'koraki', '3'],
    bridge: ['1', 'korak ali most', '1 ali most'],
    mole: ['Krt', '', 'krt'],
  },
  events: { ship: 'Barbari napredujejo', trade: 'Rumena vrata: trgovina', politics: 'Modra vrata: politika', science: 'Zelena vrata: znanost' },
  sound: 'Zvok',
  shake: 'Stresi za met',
  shakeDenied: 'Dostop do gibanja ni bil dovoljen',
  total: (sum, values) => (values.length > 1 ? `Skupaj ${sum}: ${values.join(', ')}` : `${sum}`),
  history: 'Prejšnji meti',
  updateReady: 'Na voljo je nova različica',
  reload: 'Osveži',
  failed: 'Kock ni bilo mogoče naložiti. Poskusi znova naložiti stran.',
};

/** `?lang=sl` or `?lang=en` in the address, else the choice in the settings, else the browser's language. */
const fromAddress = () => new URLSearchParams(location.search).get('lang');

export let lang: Lang;
export let t: typeof en;

export function setLang(chosen: Lang): void {
  lang = chosen;
  t = { en, sl }[chosen];
}

export function initLang(saved?: Lang): void {
  const wanted = fromAddress() ?? saved ?? navigator.languages?.[0] ?? navigator.language;
  setLang(wanted.toLowerCase().startsWith('sl') ? 'sl' : 'en');
}
