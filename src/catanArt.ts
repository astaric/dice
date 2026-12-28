// The pictures of the Catan event die, drawn on a 100 x 100 face: on the die, in the printed log and on the scoreboard.
import type { CatanEvent } from './faces';

/** The barbarian ship: hull, mast, sail and flag. */
const SHIP = [
  'M10 62 Q16 66 24 66 L76 66 Q86 64 90 50 L94 52 Q92 76 72 84 L30 84 Q14 80 10 62 Z',
  'M48 12 h4 v54 h-4 Z',
  'M26 22 Q50 30 74 22 Q66 40 74 56 Q50 62 26 56 Q34 40 26 22 Z',
  'M52 10 L68 14 L52 19 Z',
];
/** A city gate on the die: two towers, the wall between them and an open doorway. */
const GATE = ['M12 84 V20 h7 v8 h5 v-8 h7 v8 h5 v-8 h5 v26 h4 v-7 h10 v7 h4 V20 h5 v8 h5 v-8 h7 v8 h5 v-8 h7 v64 H62 V68 a12 12 0 0 0 -24 0 v16 Z'];

/** The gate on the scoreboard and in the log, with a doorway wide enough for the red die's number. */
const NUMBERED_GATE = 'M4 86 V8 h6 v9 h3 v-9 h6 v9 h3 v-9 h6 v14 h44 V8 h6 v9 h3 v-9 h6 v9 h3 v-9 h6 v78 H80 V56 a30 30 0 0 0 -60 0 v30 Z';
/** The middle of that gate. */
const GATE_CENTRE = { x: 50, y: 47 };

/**
 * The ship on the scoreboard and in the log, with a sail wide enough for the moves left until the attack. The die
 * keeps the plain one.
 */
const NUMBERED_SHIP = {
  rigging: 'M48 2h4v12h-4Z M52 3l18 5-18 5Z M4 66Q12 71 22 71H78Q90 69 93 54L98 56Q96 82 74 90H28Q9 85 4 66Z',
  sail: 'M17 13Q50 21 83 13Q73 40 83 66Q50 74 17 66Q27 40 17 13Z',
};
/** The middle of that ship. */
const SHIP_CENTRE = { x: 51, y: 46 };
/** The numbers in the gate and the ship: one font and size for both. */
const NUMBER = { font: '700 56px system-ui, sans-serif' };
/** The baseline of a number: in the doorway of the gate, and in the sail of the ship. */
const IN_DOORWAY = { x: 50, y: 84 };
const IN_SAIL = { x: 50, y: 60 };

/** Draws a number in the given place, with the current fill. */
function fillNumber(g: CanvasRenderingContext2D, value: number, at: { x: number; y: number }): void {
  g.font = NUMBER.font;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText(String(value), at.x, at.y);
}

/** The same for the scoreboard. */
const numberSvg = (value: number, at: { x: number; y: number }, ink: string) =>
  `<text x="${at.x}" y="${at.y}" text-anchor="middle" fill="${ink}" style="font: ${NUMBER.font}">${value}</text>`;

/** Crossed swords, in place of the number when the barbarians attack. */
const ATTACK = { path: 'M36 27L64 53M64 27L36 53', width: 6, ink: '#ff5a4d' };

/** The ship with the moves left in its sail, cut out of it. Drawn around the middle of the ship. */
export function drawShip(g: CanvasRenderingContext2D, left: number, ink: string): void {
  g.save();
  g.translate(-SHIP_CENTRE.x, -SHIP_CENTRE.y);
  g.fillStyle = left ? ink : ATTACK.ink;
  g.fill(new Path2D(NUMBERED_SHIP.rigging));
  g.fill(new Path2D(NUMBERED_SHIP.sail));
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = g.strokeStyle = '#000';
  if (left) {
    fillNumber(g, left, IN_SAIL);
  } else {
    g.lineWidth = ATTACK.width;
    g.stroke(new Path2D(ATTACK.path));
  }
  g.restore();
}

/** The same for the scoreboard, which is black: there the number is simply drawn in black. */
export function shipSvg(left: number): string {
  const cut = left
    ? numberSvg(left, IN_SAIL, '#000')
    : `<path d="${ATTACK.path}" fill="none" stroke="#000" stroke-width="${ATTACK.width}"/>`;
  return `<svg aria-hidden="true" viewBox="2 0 98 92" fill="${left ? '#f8ecd4' : ATTACK.ink}">`
    + `<path d="${NUMBERED_SHIP.rigging}"/><path d="${NUMBERED_SHIP.sail}"/>${cut}</svg>`;
}

const pathsOf = (event: CatanEvent) => (event === 'ship' ? SHIP : GATE);

/** Gate colours that read on a dark background. */
export const GATE_PRINT: Record<Exclude<CatanEvent, 'ship'>, string> = { trade: '#ffcb3d', politics: '#7fb2ff', science: '#6fd694' };

export function drawEvent(g: CanvasRenderingContext2D, event: CatanEvent, ink: string): void {
  g.fillStyle = ink;
  for (const path of pathsOf(event)) g.fill(new Path2D(path));
}

/**
 * The gate with the red die's number in its doorway, which in Cities & Knights says who draws a card. Drawn around
 * the middle of the gate, in the same units as the die's pictures.
 */
export function drawGate(g: CanvasRenderingContext2D, event: Exclude<CatanEvent, 'ship'>, red: number): void {
  g.save();
  g.translate(-GATE_CENTRE.x, -GATE_CENTRE.y);
  g.fillStyle = GATE_PRINT[event];
  g.fill(new Path2D(NUMBERED_GATE));
  fillNumber(g, red, IN_DOORWAY);
  g.restore();
}

/** For the scoreboard: the gate with the red die's number. */
export function gateSvg(event: Exclude<CatanEvent, 'ship'>, red: number): string {
  return `<svg class="gate" aria-hidden="true" viewBox="2 6 96 82" fill="${GATE_PRINT[event]}"><path d="${NUMBERED_GATE}"/>`
    + `${numberSvg(red, IN_DOORWAY, GATE_PRINT[event])}</svg>`;
}
