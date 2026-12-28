// Whose turn it is, as a place in the order of the players. Kept in the browser, so that a reload in the middle of a
// game does not lose it.

const KEY = 'turn';

function saved(): number {
  try {
    const value = Number(localStorage.getItem(KEY));
    return Number.isInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

let turn: number | null = null;

function set(value: number): number {
  turn = value;
  try {
    localStorage.setItem(KEY, String(value));
  } catch {
    /* private mode: kept until the page is closed */
  }
  return value;
}

export const currentTurn = (players: number) => (turn ??= saved()) % players;
/** On to the next player, or with -1 back to the one before. */
export const passTurn = (players: number, by: 1 | -1 = 1) => set((currentTurn(players) + by + players) % players);
export const firstTurn = () => set(0);
