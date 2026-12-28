// Everything drawn in 3D: felt that fills the screen (its edges are the walls), or a dark table, and the dice.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { catanEvent, SIDE_VALUES, type CatanEvent } from './faces';
import { BARE, traySize, type DiceStyle, type Furniture } from './limits';
import { furnitureFor, type Board } from './board';
import { drawEvent, GATE_PRINT } from './catanArt';
import { drawScenery, logIcons, type Placed } from './spinnerArt';
import type { Past } from './ui';
import type { Pose } from './sim';

const FOV = 26;
/** Width of the settings icon printed on the felt, in CSS pixels. */
const PRINT_SIZE = 40;
const PRINT_HEIGHT = 64;
/** The least space between two earlier throws. */
const PRINT_GAP = 22;
const PRINT_SHARPNESS = 3;
/** The instructions printed on the table. */
const HINT_WIDTH = 280;
const HINT_LINE = 25;
const HINT_HEIGHT = 3 * HINT_LINE;
/** How far above the settings icon their middle is; on the spinner's ground, at least clear of the wheel. */
const HINT_RISE = 70;

function canvas(size: number, draw: (g: CanvasRenderingContext2D, size: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  return c;
}

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

function eachPip(value: number, size: number, draw: (x: number, y: number, r: number) => void): void {
  const r = size * (value === 1 ? 0.125 : 0.092);
  for (const [px, py] of PIPS[value]) draw(size / 2 + px * size * 0.235, size / 2 + py * size * 0.235, r);
}

/** Body and pip colours. */
interface Look { body: string; pip: [string, string] }

const DARK: [string, string] = ['#2e221a', '#0d0805'];
const LIGHT: [string, string] = ['#fffaf0', '#e6d8bd'];
const IVORY: Look = { body: '#f4e4c1', pip: DARK };
const RED: Look = { body: '#8e0b08', pip: LIGHT };
const YELLOW: Look = { body: '#e39c00', pip: DARK };
/** In dice order. Red and yellow come first, as in Catan. */
const COLOURS: Look[] = [
  RED,
  YELLOW,
  { body: '#1f5fb0', pip: LIGHT },
  { body: '#23804a', pip: LIGHT },
  IVORY,
  { body: '#2b2b30', pip: LIGHT },
];
const GATES: Record<Exclude<CatanEvent, 'ship'>, string> = { trade: '#f0b400', politics: '#1f62c4', science: '#1f8a43' };

/** A face of a die: `paint` draws on the body colour, `relief` draws what is sunk into it, black on white. */
function faceMaterial(
  body: string,
  anisotropy: number,
  paint: (g: CanvasRenderingContext2D, size: number) => void,
  relief: (g: CanvasRenderingContext2D, size: number) => void,
): THREE.Material {
  const map = new THREE.CanvasTexture(canvas(256, (g, s) => {
    g.fillStyle = body;
    g.fillRect(0, 0, s, s);
    paint(g, s);
  }));
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(canvas(256, (g, s) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, s, s);
    relief(g, s);
  }));
  map.anisotropy = bumpMap.anisotropy = anisotropy;
  // Coloured dice get less gloss: the lamp's glare would wash red out to salmon.
  const gloss = body === IVORY.body
    ? { specularIntensity: 1, clearcoat: 0.5, envMapIntensity: 0.55 }
    : { specularIntensity: 0.25, clearcoat: 0.15, envMapIntensity: 0.4 };
  return new THREE.MeshPhysicalMaterial({ map, bumpMap, bumpScale: 3, roughness: 0.34, clearcoatRoughness: 0.25, ...gloss });
}

function pipMaterial(value: number, { body, pip }: Look, anisotropy: number): THREE.Material {
  return faceMaterial(body, anisotropy, (g, s) => {
    eachPip(value, s, (x, y, r) => {
      const shade = g.createRadialGradient(x, y + r * 0.35, r * 0.1, x, y, r);
      // Only the ivory die has the traditional red one.
      const red = value === 1 && body === IVORY.body;
      shade.addColorStop(0, red ? '#c8452f' : pip[0]);
      shade.addColorStop(1, red ? '#7c1d12' : pip[1]);
      g.fillStyle = shade;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    });
  }, (g, s) => {
    // Pips are bowls sunk into the face.
    eachPip(value, s, (x, y, r) => {
      const bowl = g.createRadialGradient(x, y, 0, x, y, r * 1.12);
      bowl.addColorStop(0, '#000');
      bowl.addColorStop(0.6, '#555');
      bowl.addColorStop(1, '#fff');
      g.fillStyle = bowl;
      g.beginPath();
      g.arc(x, y, r * 1.12, 0, Math.PI * 2);
      g.fill();
    });
  });
}

function eventMaterial(event: CatanEvent, anisotropy: number): THREE.Material {
  const draw = (g: CanvasRenderingContext2D, s: number, ink: string) => {
    g.save();
    g.scale(s / 100, s / 100);
    // Kept clear of the rounded edges.
    g.translate(9, 9);
    g.scale(0.82, 0.82);
    drawEvent(g, event, ink);
    g.restore();
  };
  return faceMaterial(
    IVORY.body,
    anisotropy,
    (g, s) => draw(g, s, event === 'ship' ? DARK[1] : GATES[event]),
    (g, s) => draw(g, s, '#777'),
  );
}

function feltTexture(): THREE.Texture {
  const t = new THREE.CanvasTexture(canvas(512, (g, s) => {
    g.fillStyle = '#14573a';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 26000; i++) {
      const light = Math.random() > 0.5;
      g.strokeStyle = light ? 'rgba(110,190,140,0.09)' : 'rgba(0,25,12,0.16)';
      const x = Math.random() * s, y = Math.random() * s, a = Math.random() * Math.PI, l = 2 + Math.random() * 5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
  }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.22, 0.22);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function woodTexture(base: string, dark: string, light: string, scale: number): THREE.Texture {
  const t = new THREE.CanvasTexture(canvas(1024, (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      const y = Math.random() * s;
      const wave = 3 + Math.random() * 9;
      const phase = Math.random() * Math.PI * 2;
      g.strokeStyle = Math.random() > 0.4 ? dark : light;
      g.globalAlpha = 0.05 + Math.random() * 0.16;
      g.lineWidth = 0.6 + Math.random() * 2.6;
      // Whole periods across the tile, drawn above and below as well, so it repeats without seams.
      for (const shift of [-s, 0, s]) {
        g.beginPath();
        for (let x = 0; x <= s; x += 16) {
          g.lineTo(x, y + shift + Math.sin((x / s) * Math.PI * 2 + phase) * wave + Math.sin((x / s) * Math.PI * 6 + phase) * 2);
        }
        g.stroke();
      }
    }
  }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(scale, scale);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The settings icon: two sliders, printed on the felt so that dice roll over it. */
function settingsPrint(): THREE.Texture {
  const t = new THREE.CanvasTexture(canvas(128, (g, s) => {
    g.scale(s / PRINT_SIZE, s / PRINT_SIZE);
    g.strokeStyle = g.fillStyle = '#8fbfa5';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (const [y, knob] of [[12, 26], [28, 14]]) {
      g.beginPath();
      g.moveTo(4, y);
      g.lineTo(36, y);
      g.stroke();
      g.beginPath();
      g.arc(knob, y, 5, 0, Math.PI * 2);
      g.fill();
    }
  }));
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A ship, or a gate with the red die's number beside it. */
const markWidth = (mark: CatanEvent) => (mark === 'ship' ? 21 : 39);
/** Between the pictures of one spin. */
const ICON_GAP = 2;

/**
 * The throws so far, in a row ending at the right edge: the newest is the brightest, and what does not fit is left
 * out. Numbers are inked for the felt; spins are black pictures, on the ground under the spinner.
 */
function drawPast(g: CanvasRenderingContext2D, past: Past[], width: number): void {
  const ink = '#8fbfa5';
  const marked = past.some((p) => p.mark);
  const y = PRINT_HEIGHT / 2 - (marked ? 8 : 0);
  g.font = "600 26px ui-serif, 'New York', Cambria, 'Times New Roman', serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const newest = [...past].reverse().map((entry) => ({ ...entry, icons: entry.spin && logIcons(entry.spin.sector, entry.spin.used) }));
  // As wide as what is seen: the pictures of a spin, or the number, or the picture under it where that is wider.
  const widths = newest.map(({ text, mark, icons }) => (icons
    ? icons.reduce((sum, icon) => sum + icon.width + ICON_GAP, -ICON_GAP)
    : Math.max(mark ? markWidth(mark) : 0, g.measureText(text).width)));
  let count = 0;
  let used = -PRINT_GAP;
  while (count < widths.length && used + PRINT_GAP + widths[count] <= width) used += PRINT_GAP + widths[count++];
  // A full row is spread out to both ends.
  const gap = count < newest.length && count > 1 ? PRINT_GAP + (width - used) / (count - 1) : PRINT_GAP;
  let right = width;
  newest.slice(0, count).forEach(({ text, mark, red, icons }, age) => {
    const x = right - widths[age] / 2;
    right -= widths[age] + gap;
    g.globalAlpha = Math.max(0.4, 1 - age * 0.12);
    g.fillStyle = ink;
    if (!icons) g.fillText(text, x, y);
    let left = x - widths[age] / 2;
    for (const icon of icons ?? []) {
      g.save();
      g.translate(left + icon.width / 2, y);
      icon.draw(g);
      g.restore();
      left += icon.width + ICON_GAP;
    }
    if (mark) {
      g.save();
      // Not faded with age: a faded yellow gate on green felt looks green.
      g.globalAlpha = 1;
      g.translate(x - markWidth(mark) / 2, y + 25);
      // The same pictures as on the event die, centred.
      g.save();
      g.translate(10.5, 0);
      g.scale(0.25, 0.25);
      g.translate(mark === 'ship' ? -52 : -50, mark === 'ship' ? -48 : -52);
      drawEvent(g, mark, mark === 'ship' ? DARK[1] : GATE_PRINT[mark]);
      g.restore();
      if (mark !== 'ship') {
        // The red die's number, in the gate's colour.
        g.fillStyle = GATE_PRINT[mark];
        g.font = "700 22px system-ui, sans-serif";
        g.fillText(String(red), 31, 1);
      }
      g.restore();
    }
  });
}

/** Centred lines, as many words on each as fit. */
function drawHint(g: CanvasRenderingContext2D, text: string, ink: string): void {
  g.font = '600 19px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = ink;
  const lines: string[] = [];
  // About the same length each, so that no word is left alone.
  const total = g.measureText(text).width;
  const limit = Math.min(HINT_WIDTH, (total / Math.ceil(total / HINT_WIDTH)) * 1.2);
  for (const word of text.split(' ')) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && g.measureText(longer).width <= limit) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  lines.forEach((line, i) => g.fillText(line, HINT_WIDTH / 2, HINT_HEIGHT / 2 + (i - (lines.length - 1) / 2) * HINT_LINE));
}

export class TableScene {
  /** Half the width and depth of the table, between the screen edges. */
  hx = 3;
  hz = 4;
  furniture: Furniture = BARE;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 200);
  private lamp = new THREE.SpotLight('#ffd9a3', 1250, 0, 0.6, 0.75, 2);
  private dice: THREE.Mesh[] = [];
  private dieGeometry = new RoundedBoxGeometry(1, 1, 1, 6, 0.13);
  /** Six face materials for each kind of die, drawn when first needed. */
  private materials = new Map<string, THREE.Material[]>();
  private anisotropy: number;
  private felt: THREE.Mesh;
  private print: THREE.Mesh;
  /** The spinner's sky and ground, in place of the felt. */
  private ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }));
  private card: Placed = { x: 0, y: 0, scale: 1 };
  private past: Past[] = [];
  private pastPrint: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  /** Where the earlier throws are printed, in CSS pixels. */
  private pastArea = { x: 0, y: 0, width: 0 };
  private hint: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private hintText = '';
  /** The middle of the instructions, in CSS pixels. */
  private hintAt = { x: 0, y: 0 };
  /** The frame that goes on fading them out. */
  private fading = 0;

  constructor(private element: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas: element, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    this.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const wood = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.MeshStandardMaterial({ map: woodTexture('#3a2217', '#150a05', '#6b4430', 9), roughness: 0.62 }),
    );
    wood.rotation.x = -Math.PI / 2;
    wood.position.y = -0.12;
    wood.receiveShadow = true;

    const felt = feltTexture();
    felt.repeat.multiplyScalar(120);
    this.felt = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.MeshStandardMaterial({ map: felt, roughness: 1, envMapIntensity: 0.3 }),
    );
    this.felt.rotation.x = -Math.PI / 2;
    this.felt.receiveShadow = true;

    this.print = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ map: settingsPrint(), transparent: true, depthWrite: false, roughness: 1 }),
    );
    this.print.rotation.x = -Math.PI / 2;
    this.print.position.y = 0.002;
    this.print.receiveShadow = true;

    this.lamp.position.set(-7, 22, -8);
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(2048, 2048);
    this.lamp.shadow.camera.near = 8;
    this.lamp.shadow.camera.far = 45;
    this.lamp.shadow.bias = -0.0004;
    this.lamp.shadow.normalBias = 0.02;
    this.lamp.shadow.radius = 5;
    this.pastPrint = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1 }),
    );
    this.pastPrint.rotation.x = -Math.PI / 2;
    this.pastPrint.receiveShadow = true;
    this.pastPrint.visible = false;

    this.hint = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1 }),
    );
    this.hint.rotation.x = -Math.PI / 2;
    this.hint.receiveShadow = true;
    this.hint.visible = false;

    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = 0.001;
    this.ground.visible = false;

    this.scene.add(this.ground, wood, this.felt, this.print, this.pastPrint, this.hint, this.lamp, this.lamp.target, new THREE.HemisphereLight('#ffe9cc', '#2a1a10', 0.35));
  }

  /**
   * Fits the table for `count` dice to the screen. The camera looks straight down, and the walls are where the screen
   * edges are at the height of the top of a die, so that no die is ever cut off.
   */
  layout(count: number, board: Board, settings: DOMRect, tray: DOMRect): void {
    const w = this.element.clientWidth;
    const h = this.element.clientHeight;
    this.renderer.setSize(w, h, false);

    const { hx, hz } = traySize(count, w / Math.max(1, h));
    this.hx = hx;
    this.hz = hz;

    const cam = this.camera;
    cam.aspect = w / h;
    cam.position.set(0, 1 + hz / Math.tan(THREE.MathUtils.degToRad(FOV / 2)), 0);
    cam.up.set(0, 0, -1);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    this.furniture = furnitureFor(w, h, hz, board);

    // As the browser fits the spinner's drawing into the tray.
    const scale = Math.min(tray.width / 300, tray.height / 420);
    this.card = { x: tray.left + (tray.width - 300 * scale) / 2, y: tray.top + (tray.height - 420 * scale) / 2, scale };
    this.drawGround();

    const x = settings.left + settings.width / 2;
    const y = settings.top + settings.height / 2;
    const at = this.pick(x, y, 0);
    const size = this.pick(x + PRINT_SIZE, y, 0).x - at.x;
    this.print.position.set(at.x, 0.002, at.z);
    this.print.scale.set(size, size, 1);

    // In a row with the settings icon, as far from it as it is from the right edge of the screen.
    const end = 2 * x - w;
    this.pastArea = { x: end, y, width: Math.max(0, end - 16) };
    this.printPast();

    this.hintAt = { x: w / 2, y: y - HINT_RISE };
    this.printHint();

    this.lamp.angle = Math.atan((Math.max(hx, hz) + 3) / 20) + 0.12;
  }

  /** The dice roll on felt; the spinner stands in its own scenery. */
  showTray(shown: boolean): void {
    this.felt.visible = shown;
    this.ground.visible = !shown;
    // The settings icon is light, for the felt: darkened on the ground.
    (this.print.material as THREE.MeshStandardMaterial).color.set(shown ? '#ffffff' : '#4a2c10');
    this.drawGround();
    this.printPast();
    this.printHint();
  }

  private drawGround(): void {
    const w = this.element.clientWidth;
    const h = this.element.clientHeight;
    if (!this.ground.visible || !w || !h) return;
    const ratio = this.renderer.getPixelRatio();
    const c = document.createElement('canvas');
    c.width = w * ratio;
    c.height = h * ratio;
    const g = c.getContext('2d')!;
    g.scale(ratio, ratio);
    drawScenery(g, w, h, this.card);
    const material = this.ground.material;
    material.map?.dispose();
    material.map = new THREE.CanvasTexture(c);
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.needsUpdate = true;
    const from = this.pick(0, 0, 0);
    const to = this.pick(w, h, 0);
    this.ground.position.set((from.x + to.x) / 2, 0.001, (from.z + to.z) / 2);
    this.ground.scale.set(to.x - from.x, to.z - from.z, 1);
  }

  /** Prints the throws so far, oldest first, on the table. */
  showPast(past: Past[]): void {
    this.past = past;
    this.printPast();
  }

  private printPast(): void {
    const { x, y, width } = this.pastArea;
    const material = this.pastPrint.material;
    material.map?.dispose();
    material.map = null;
    this.pastPrint.visible = this.past.length > 0 && width > 0;
    if (!this.pastPrint.visible) return;
    const c = document.createElement('canvas');
    c.width = width * PRINT_SHARPNESS;
    c.height = PRINT_HEIGHT * PRINT_SHARPNESS;
    const g = c.getContext('2d')!;
    g.scale(PRINT_SHARPNESS, PRINT_SHARPNESS);
    drawPast(g, this.past, width);
    material.map = new THREE.CanvasTexture(c);
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.map.anisotropy = this.anisotropy;
    material.needsUpdate = true;
    const from = this.pick(x - width, y - PRINT_HEIGHT / 2, 0);
    const to = this.pick(x, y + PRINT_HEIGHT / 2, 0);
    this.pastPrint.position.set((from.x + to.x) / 2, 0.002, (from.z + to.z) / 2);
    this.pastPrint.scale.set(to.x - from.x, to.z - from.z, 1);
  }

  setHint(text: string): void {
    this.hintText = text;
    this.printHint();
  }

  showHint(): void {
    cancelAnimationFrame(this.fading);
    this.fading = 0;
    this.hint.material.opacity = 1;
    this.hint.visible = true;
  }

  /** Takes the instructions off the table over this many seconds, drawing by itself: a spin draws nothing here. */
  fadeHint(seconds: number): void {
    if (!this.hint.visible || this.fading) return;
    const began = performance.now();
    const step = (now: number) => {
      const left = seconds ? 1 - Math.max(0, now - began) / (seconds * 1000) : 0;
      this.hint.material.opacity = Math.max(0, left);
      this.hint.visible = left > 0;
      this.renderer.render(this.scene, this.camera);
      this.fading = left > 0 ? requestAnimationFrame(step) : 0;
    };
    if (seconds) this.fading = requestAnimationFrame(step);
    else step(began);
  }

  private printHint(): void {
    const { x } = this.hintAt;
    if (!this.hintText || !x) return;
    // The wheel reaches 404 of the drawing's 420 down, and would cover the words.
    const y = this.ground.visible ? Math.max(this.hintAt.y, this.card.y + 404 * this.card.scale + 1.3 * HINT_LINE) : this.hintAt.y;
    const c = document.createElement('canvas');
    c.width = HINT_WIDTH * PRINT_SHARPNESS;
    c.height = HINT_HEIGHT * PRINT_SHARPNESS;
    const g = c.getContext('2d')!;
    g.scale(PRINT_SHARPNESS, PRINT_SHARPNESS);
    // Light on the felt, dark on the spinner's ground, like the settings icon.
    drawHint(g, this.hintText, this.ground.visible ? '#4a2c10' : '#8fbfa5');
    const material = this.hint.material;
    material.map?.dispose();
    material.map = new THREE.CanvasTexture(c);
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.map.anisotropy = this.anisotropy;
    material.needsUpdate = true;
    const from = this.pick(x - HINT_WIDTH / 2, y - HINT_HEIGHT / 2, 0);
    const to = this.pick(x + HINT_WIDTH / 2, y + HINT_HEIGHT / 2, 0);
    this.hint.position.set((from.x + to.x) / 2, 0.002, (from.z + to.z) / 2);
    this.hint.scale.set(to.x - from.x, to.z - from.z, 1);
  }

  setDice(n: number, style: DiceStyle): void {
    while (this.dice.length > n) this.scene.remove(this.dice.pop()!);
    while (this.dice.length < n) {
      const die = new THREE.Mesh(this.dieGeometry);
      die.castShadow = die.receiveShadow = true;
      this.dice.push(die);
      this.scene.add(die);
    }
    this.dice.forEach((die, i) => { die.material = this.faces(i, style); });
  }

  private faces(index: number, style: DiceStyle): THREE.Material[] {
    const event = style === 'catan' && index === 2;
    const look = style === 'ivory' ? IVORY : COLOURS[index];
    const key = event ? 'event' : look.body;
    let faces = this.materials.get(key);
    if (!faces) {
      faces = SIDE_VALUES.map((v) =>
        event ? eventMaterial(catanEvent(v), this.anisotropy) : pipMaterial(v, look, this.anisotropy));
      this.materials.set(key, faces);
    }
    return faces;
  }

  render(poses: Pose[]): void {
    poses.forEach(({ p, q }, i) => {
      this.dice[i]?.position.set(p.x, p.y, p.z);
      this.dice[i]?.quaternion.set(q.x, q.y, q.z, q.w);
    });
    this.renderer.render(this.scene, this.camera);
  }

  /** The point at the given height that lies under a page position. */
  pick(clientX: number, clientY: number, height: number): { x: number; z: number } {
    const box = this.element.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2),
      this.camera,
    );
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -height), new THREE.Vector3());
    return { x: hit?.x ?? 0, z: hit?.z ?? 0 };
  }
}
