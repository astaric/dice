// The spinner card, drawn in code like the rest of the table. The carrot, the mole and the pictures are our own.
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

export const SPINNER_SVG = `<svg viewBox="0 0 300 420" aria-hidden="true">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#58a9e8"/><stop offset="1" stop-color="#cdeafa"/></linearGradient></defs>
<clipPath id="card"><rect width="300" height="420" rx="14"/></clipPath>
<g clip-path="url(#card)">
<rect width="300" height="420" fill="url(#sky)"/>
<path d="M14 62 a18 18 0 0 1 28 -14 a22 22 0 0 1 36 10 a14 14 0 0 1 -2 26 h-52 a14 14 0 0 1 -10 -22 Z M226 112 a20 20 0 0 1 32 -12 a18 18 0 0 1 30 14 a13 13 0 0 1 -6 22 h-48 a14 14 0 0 1 -8 -24 Z" fill="#fff" opacity="0.9"/>
<path d="M0 214 Q70 172 150 204 T300 196 V420 H0 Z" fill="#6cae3c"/>
<path d="M0 372 Q90 356 160 394 T300 386 V420 H0 Z" fill="#dcb36d"/>
${[[20, 232, '#fff'], [278, 226, '#ff8ab0'], [14, 330, '#ffd94a'], [284, 344, '#fff'], [34, 398, '#ff8ab0'], [262, 408, '#ffd94a']]
    .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="6" fill="${c}"/><circle cx="${x}" cy="${y}" r="2" fill="#c7781a"/>`).join('')}
</g>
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
