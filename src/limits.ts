// Shared by the page and the physics, without loading the physics.
export const MAX_DICE = 6;
/** ivory: all alike. colours: each its own colour. catan: red, yellow and the event die of Cities & Knights. */
export const DICE_STYLES = ['ivory', 'colours', 'catan'] as const;
export type DiceStyle = (typeof DICE_STYLES)[number];
export const CATAN_DICE = 3;
/** What is played with: one of the dice styles, or the carrot spinner. */
export const MODES = [...DICE_STYLES, 'spinner'] as const;
export type Mode = (typeof MODES)[number];
/** Floor of the tray for 1 to 6 dice, in die sides squared. Smaller means larger dice on screen; the dice still need room to roll. */
const TRAY_AREAS = [26, 29, 36, 38, 40, 42];

/** Half the width and depth of the tray for a number of dice and a width/height ratio. */
export function traySize(count: number, ratio: number): { hx: number; hz: number } {
  const area = TRAY_AREAS[count - 1];
  const hx = Math.sqrt(area * Math.min(2, Math.max(0.64, ratio))) / 2;
  return { hx, hz: area / (hx * 4) };
}
/** How high dice are carried. */
export const HOLD_HEIGHT = 2.6;

export const LANGS = ['sl', 'en'] as const;
export type Lang = (typeof LANGS)[number];
