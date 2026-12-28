// The barbarians of Cities & Knights: they attack on the seventh move of their ship, and then set out again. The count
// is kept in the browser, so that a reload in the middle of a game does not lose it.

export const TRACK = 7;
const KEY = 'barbarians';

/** Moves made towards the next attack: 0 to TRACK, where TRACK is the attack itself. */
function moves(): number {
  try {
    const saved = Number(localStorage.getItem(KEY));
    return Number.isInteger(saved) && saved >= 0 && saved <= TRACK ? saved : 0;
  } catch {
    return 0;
  }
}

let count: number | null = null;

function set(value: number): number {
  count = value;
  try {
    localStorage.setItem(KEY, String(value));
  } catch {
    /* private mode: kept until the page is closed */
  }
  return stepsLeft();
}

const current = () => (count ??= moves());

/** How many moves of the ship are left until the attack: 0 when they are attacking. */
export const stepsLeft = () => TRACK - current();
/** The ship moves. After an attack it starts from the beginning. */
export const sail = () => set(current() >= TRACK ? 1 : current() + 1);
/** Takes a move back, after a throw that did not count. */
export const stepBack = () => set(Math.max(0, current() - 1));
export const startOver = () => set(0);
