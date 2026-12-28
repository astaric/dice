// The spinner and the scenery behind it, drawn in code like the rest of the table. The carrot, the mole and the pictures are our own.
import { SECTOR_ANGLE, SECTORS, type Sector } from './spinner';

const CX = 150;
const CY = 278;
const R = 126;

const at = (angle: number, radius: number) => {
  const a = (angle * Math.PI) / 180;
  return [CX + Math.sin(a) * radius, CY - Math.cos(a) * radius].map((v) => v.toFixed(1));
};

const step = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="17" fill="#e9bf73" stroke="#9c5a2c" stroke-width="2"/>`;
const stepAt = (angle: number, radius: number) => { const [x, y] = at(angle, radius); return step(+x, +y); };
const picture = (angle: number, radius: number, body: string) => `<g transform="translate(${at(angle, radius).join(' ')})">${body}</g>`;

const PLANK = `<g transform="rotate(14)"><rect x="-19" y="-30" width="38" height="60" rx="5" fill="#7b4320" stroke="#3f1f0b" stroke-width="2.5"/>
<path d="M-9 -24 q5 20 0 48 M3 -26 q-4 24 2 50 M12 -20 v36" fill="none" stroke="#4d2710" stroke-width="1.5"/></g>`;

const BRIDGE = `<g transform="rotate(-12)"><path d="M-17 -34 q7 34 0 68 M17 -34 q-7 34 0 68" fill="none" stroke="#8a6a3c" stroke-width="4"/>
${[-28, -14, 0, 14, 28].map((y) => `<rect x="-22" y="${y - 5}" width="44" height="10" rx="3" fill="#c98b47" stroke="#6b3d18" stroke-width="2"/>`).join('')}</g>`;

const MOLE = `<ellipse cy="20" rx="34" ry="11" fill="#8b5a2b"/>
<path d="M-23 20 C-25 -34 25 -34 23 20 Z" fill="#5b5560" stroke="#2f2a33" stroke-width="2.5"/>
<circle cx="-8" cy="-9" r="3" fill="#15121a"/><circle cx="8" cy="-9" r="3" fill="#15121a"/>
<ellipse cy="1" rx="8" ry="6" fill="#ee8f9c"/>
<path d="M-12 2 l-13 -3 M-12 6 l-12 3 M12 2 l13 -3 M12 6 l12 3" stroke="#e8e2ea" stroke-width="1.2"/>
<ellipse cx="-19" cy="19" rx="9" ry="6" fill="#ee8f9c"/><ellipse cx="19" cy="19" rx="9" ry="6" fill="#ee8f9c"/>`;

const CONTENTS: Record<Sector, (mid: number) => string> = {
  two: (mid) => stepAt(mid - 17, 82) + stepAt(mid + 17, 82),
  plank: (mid) => stepAt(mid, 50) + picture(mid, 92, PLANK),
  three: (mid) => stepAt(mid, 52) + stepAt(mid - 15, 95) + stepAt(mid + 15, 95),
  bridge: (mid) => stepAt(mid, 50) + picture(mid, 91, BRIDGE),
  mole: (mid) => picture(mid, 80, MOLE),
};

/** The pictures for the scoreboard, in place of words: what the arrow stopped on. */
const icon = (box: string, body: string) => `<svg viewBox="${box}">${body}</svg>`;
const STEP_ICON = icon('-19 -19 38 38', step(0, 0));
/** A choice of two: each can be tapped to note which one was used. */
const choice = (use: string, body: string) => `<button type="button" data-use="${use}">${body}</button>`;
const or = (use: 'plank' | 'bridge', other: string) => `${choice('step', STEP_ICON)}<span>/</span>${choice(use, other)}`;
export const RESULT_ICONS: Record<Sector, string> = {
  two: STEP_ICON.repeat(2),
  plank: or('plank', icon('-28 -34 56 68', PLANK)),
  three: STEP_ICON.repeat(3),
  bridge: or('bridge', icon('-30 -38 60 76', BRIDGE)),
  mole: icon('-36 -28 72 60', MOLE),
};

const CARROT = `<g stroke="#2f6b25" stroke-width="3" stroke-linejoin="round">
<path d="M148 58 C118 46 104 22 108 8 C130 14 148 32 152 56 Z" fill="#4f9d3a"/>
<path d="M148 58 C138 30 146 8 164 2 C176 22 168 44 156 58 Z" fill="#66b848"/>
<path d="M150 60 C164 34 188 26 204 32 C198 50 178 62 154 64 Z" fill="#4f9d3a"/></g>
<path d="M150 52 C206 52 222 82 212 116 C204 148 184 190 150 214 C116 190 96 148 88 116 C78 82 94 52 150 52 Z" fill="#f2801f" stroke="#a84b0c" stroke-width="3.5"/>
<path d="M97 98 q16 4 24 -2 M203 122 q-18 6 -26 0 M108 142 q10 3 18 -1" fill="none" stroke="#c75f10" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="128" cy="94" rx="14" ry="17" fill="#fff"/><ellipse cx="172" cy="94" rx="14" ry="17" fill="#fff"/>
<circle cx="131" cy="97" r="8" fill="#3a2110"/><circle cx="169" cy="97" r="8" fill="#3a2110"/>
<circle cx="134" cy="93" r="3" fill="#fff"/><circle cx="172" cy="93" r="3" fill="#fff"/>
<path d="M124 119 Q150 158 176 119 Q150 127 124 119 Z" fill="#7a1f18" stroke="#a84b0c" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="108" cy="119" r="8" fill="#ff6a4d" opacity="0.45"/><circle cx="192" cy="119" r="8" fill="#ff6a4d" opacity="0.45"/>`;

const PAW = (x: number, tilt: number) => `<g transform="translate(${x} 158) rotate(${tilt})" fill="#f2801f" stroke="#a84b0c" stroke-width="3">
<ellipse rx="17" ry="12"/><path d="M-6 3 v8 M3 4 v8" fill="none" stroke-linecap="round"/></g>`;

const CLOUDS = 'M14 62 a18 18 0 0 1 28 -14 a22 22 0 0 1 36 10 a14 14 0 0 1 -2 26 h-52 a14 14 0 0 1 -10 -22 Z M226 112 a20 20 0 0 1 32 -12 a18 18 0 0 1 30 14 a13 13 0 0 1 -6 22 h-48 a14 14 0 0 1 -8 -24 Z';
const FLOWERS = [[20, 232, '#fff'], [278, 226, '#ff8ab0'], [14, 330, '#ffd94a'], [284, 344, '#fff'], [34, 398, '#ff8ab0'], [262, 408, '#ffd94a']] as const;

/** Which of a spin's two choices was used. */
export type Use = 'step' | 'plank' | 'bridge';

/** A small black picture for the printed log: how wide it is, and how to draw it centred on the origin. */
export interface LogIcon { width: number; draw(g: CanvasRenderingContext2D): void }

const INK = '#111';

/** Fills, or cuts out of what is already drawn so that the ground shows through. */
function paint(g: CanvasRenderingContext2D, cut: boolean, draw: () => void): void {
  g.save();
  g.fillStyle = g.strokeStyle = INK;
  if (cut) {
    g.globalCompositeOperation = 'destination-out';
    g.globalAlpha = 1;
  }
  draw();
  g.restore();
}

const oval = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry = rx) => {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
};

const stroke = (g: CanvasRenderingContext2D, path: string, width: number) => {
  g.lineWidth = width;
  g.stroke(new Path2D(path));
};

const dots = (width: number, r: number, centres: [number, number][]): LogIcon => ({
  width,
  draw: (g) => paint(g, false, () => centres.forEach(([x, y]) => oval(g, x, y, r))),
});

// The same shapes as on the card, in black, with the inner lines cut out.
const LOG_PLANK: LogIcon = {
  width: 20,
  draw(g) {
    g.scale(0.38, 0.38);
    g.rotate((14 * Math.PI) / 180);
    paint(g, false, () => {
      g.beginPath();
      g.roundRect(-19, -30, 38, 60, 5);
      g.fill();
    });
    paint(g, true, () => stroke(g, 'M-9 -24 q5 20 0 48 M3 -26 q-4 24 2 50 M12 -20 v36', 2.5));
  },
};

const LOG_BRIDGE: LogIcon = {
  width: 20,
  draw(g) {
    g.scale(0.34, 0.34);
    g.rotate((-12 * Math.PI) / 180);
    paint(g, false, () => {
      stroke(g, 'M-17 -34 q7 34 0 68 M17 -34 q-7 34 0 68', 4);
      for (const y of [-28, -14, 0, 14, 28]) {
        g.beginPath();
        g.roundRect(-22, y - 5, 44, 10, 3);
        g.fill();
      }
    });
  },
};

const LOG_MOLE: LogIcon = {
  width: 29,
  draw(g) {
    g.scale(0.42, 0.42);
    g.translate(0, -2);
    paint(g, false, () => {
      oval(g, 0, 20, 34, 11);
      g.fill(new Path2D('M-23 20 C-25 -34 25 -34 23 20 Z'));
    });
    paint(g, true, () => {
      oval(g, -8, -9, 3.5);
      oval(g, 8, -9, 3.5);
      oval(g, 0, 1, 8, 6);
      stroke(g, 'M-12 2 l-13 -3 M-12 6 l-12 3 M12 2 l13 -3 M12 6 l12 3', 2);
      for (const x of [-19, 19]) oval(g, x, 19, 10.5, 7.5);
    });
    paint(g, false, () => [-19, 19].forEach((x) => oval(g, x, 19, 8, 5)));
  },
};

const LOG_STEP = dots(14, 7, [[0, 0]]);
const LOG_SLASH: LogIcon = { width: 8, draw: (g) => paint(g, false, () => stroke(g, 'M-3 9 L3 -9', 2)) };

/** The pictures of one spin, left to right: a choice not yet made shows both. */
export function logIcons(sector: Sector, used?: Use): LogIcon[] {
  if (sector === 'two') return [dots(31, 7, [[-8.5, 0], [8.5, 0]])];
  if (sector === 'three') return [dots(26, 6, [[0, -6], [-7, 6], [7, 6]])];
  if (sector === 'mole') return [LOG_MOLE];
  const other = sector === 'plank' ? LOG_PLANK : LOG_BRIDGE;
  if (used) return [used === 'step' ? LOG_STEP : other];
  return [LOG_STEP, LOG_SLASH, other];
}

/** Where the spinner's 300 x 420 drawing is on the screen: its top left corner and its scale. */
export interface Placed { x: number; y: number; scale: number }

/** Sky and ground over the whole screen, with the horizon where it belongs behind the spinner. */
export function drawScenery(g: CanvasRenderingContext2D, width: number, height: number, { x, y, scale }: Placed): void {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  // The screen's edges in the drawing's units.
  const left = -x / scale;
  const right = (width - x) / scale;
  const top = -y / scale;
  const bottom = (height - y) / scale;
  const sky = g.createLinearGradient(0, top, 0, 214);
  sky.addColorStop(0, '#58a9e8');
  sky.addColorStop(1, '#cdeafa');
  const fill = (style: string | CanvasGradient, path: string) => {
    g.fillStyle = style;
    g.fill(new Path2D(path));
  };
  fill(sky, `M${left} ${top}H${right}V${bottom}H${left}Z`);
  g.globalAlpha = 0.9;
  fill('#fff', CLOUDS);
  g.globalAlpha = 1;
  fill('#6cae3c', `M${left} 214H0Q70 172 150 204T300 196H${right}V${bottom}H${left}Z`);
  fill('#dcb36d', `M${left} 372H0Q90 356 160 394T300 386H${right}V${bottom}H${left}Z`);
  for (const [cx, cy, colour] of FLOWERS) {
    for (const [r, style] of [[6, colour], [2, '#c7781a']] as const) {
      g.fillStyle = style;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

export const SPINNER_SVG = `<svg viewBox="0 0 300 420" aria-hidden="true">
${CARROT}
<circle cx="${CX}" cy="${CY}" r="${R}" fill="#f8e0a2" stroke="#9c5a2c" stroke-width="3"/>
<path d="${SECTORS.map((_, i) => `M${CX} ${CY}L${at(i * SECTOR_ANGLE, R).join(' ')}`).join('')}" stroke="#b9642f" stroke-width="2"/>
${SECTORS.map((s, i) => CONTENTS[s]((i + 0.5) * SECTOR_ANGLE)).join('')}
${PAW(112, 16)}${PAW(188, -16)}
<g id="needle">
<path d="M${CX} ${CY - 104} l25 32 h-15 v72 h-20 v-72 h-15 Z" fill="#ff6a13" stroke="#8f3300" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="${CX}" cy="${CY}" r="23" fill="#ff6a13" stroke="#8f3300" stroke-width="2.5"/>
</g>
<circle id="hub" cx="${CX}" cy="${CY}" r="13" fill="#ffe3d0" stroke="#c94f08" stroke-width="3"/>
<circle cx="${CX - 4}" cy="${CY - 4}" r="3.5" fill="#fff"/>
</svg>`;
