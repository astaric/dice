// The pictures of the Catan event die, drawn on a 100 x 100 face: on the die, in the printed log and on the scoreboard.
import type { CatanEvent } from './faces';

/** The barbarian ship: hull, mast, sail and flag. */
const SHIP = [
  'M10 62 Q16 66 24 66 L76 66 Q86 64 90 50 L94 52 Q92 76 72 84 L30 84 Q14 80 10 62 Z',
  'M48 12 h4 v54 h-4 Z',
  'M26 22 Q50 30 74 22 Q66 40 74 56 Q50 62 26 56 Q34 40 26 22 Z',
  'M52 10 L68 14 L52 19 Z',
];
/** A city gate: two towers, the wall between them and an open doorway. */
const GATE = ['M12 84 V20 h7 v8 h5 v-8 h7 v8 h5 v-8 h5 v26 h4 v-7 h10 v7 h4 V20 h5 v8 h5 v-8 h7 v8 h5 v-8 h7 v64 H62 V68 a12 12 0 0 0 -24 0 v16 Z'];

const pathsOf = (event: CatanEvent) => (event === 'ship' ? SHIP : GATE);

/** Gate colours that read on a dark background. */
export const GATE_PRINT: Record<Exclude<CatanEvent, 'ship'>, string> = { trade: '#ffcb3d', politics: '#7fb2ff', science: '#6fd694' };

export function drawEvent(g: CanvasRenderingContext2D, event: CatanEvent, ink: string): void {
  g.fillStyle = ink;
  for (const path of pathsOf(event)) g.fill(new Path2D(path));
}

/**
 * For the scoreboard: the ship, or the gate with the red die's number, which in Cities & Knights says who draws a card.
 */
export function eventHtml(event: CatanEvent, red: number): string {
  const ink = event === 'ship' ? '#f8ecd4' : GATE_PRINT[event];
  const picture = `<svg viewBox="6 6 92 82" fill="${ink}">${pathsOf(event).map((d) => `<path d="${d}"/>`).join('')}</svg>`;
  return event === 'ship' ? picture : `${picture}<span style="color: ${ink}">${red}</span>`;
}
