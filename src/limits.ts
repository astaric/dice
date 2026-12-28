// Shared by the page and the physics, without loading the physics.
export const MAX_DICE = 6;
/** ivory: all alike. colours: each its own colour. catan: red, yellow and the event die of Cities & Knights. */
export const DICE_STYLES = ['ivory', 'colours', 'catan'] as const;
export type DiceStyle = (typeof DICE_STYLES)[number];
export const CATAN_DICE = 3;
/** What is played with: one of the dice styles, or the carrot spinner. */
export const MODES = [...DICE_STYLES, 'spinner'] as const;
export type Mode = (typeof MODES)[number];
/** Floor of the table for 1 to 6 dice, in die sides squared. Smaller means larger dice on screen; the dice still need room to roll. */
const TRAY_AREAS = [50, 54, 62, 68, 74, 80];
/** Room needed for dice held side by side, as half the width and depth. */
const MIN_HX = 2.5;
const MIN_HZ = 2.2;

/** Half the width and depth of the table for a number of dice. The walls are the screen edges, so the ratio is kept. */
export function traySize(count: number, ratio: number): { hx: number; hz: number } {
  const area = TRAY_AREAS[count - 1];
  const hx = Math.sqrt(area * ratio) / 2;
  const hz = area / (hx * 4);
  const k = Math.max(1, MIN_HX / hx, MIN_HZ / hz);
  return { hx: hx * k, hz: hz * k };
}

/** What stands on the table besides the walls, in table units. */
export interface Furniture {
  /** Upright blocks that dice bounce off: centre, half sizes and the rounding of their edges. */
  blocks: { x: number; z: number; hx: number; hz: number; round: number }[];
  /** Rounded inner corners, each at the point where its two straight edges would meet, the black above and `toward` one side. */
  nooks: { x: number; z: number; round: number; toward: -1 | 1 }[];
  /** Radius of the rounded screen corners. */
  corner: number;
}
export const BARE: Furniture = { blocks: [], nooks: [], corner: 0 };
/** How high dice are carried. */
export const HOLD_HEIGHT = 2.6;

export const LANGS = ['sl', 'en'] as const;
export type Lang = (typeof LANGS)[number];
