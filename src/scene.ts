// Everything drawn in 3D: a felt tray with a wooden rim on a dark table, and the dice.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { catanEvent, SIDE_VALUES, type CatanEvent } from './faces';
import { traySize, type DiceStyle } from './limits';
import type { Pose } from './sim';

const RIM_HEIGHT = 0.7;
const TILT = 0.2;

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

/** The barbarian ship, drawn on a 100 x 100 face. */
function drawShip(g: CanvasRenderingContext2D, ink: string): void {
  g.fillStyle = ink;
  g.fill(new Path2D('M10 62 Q16 66 24 66 L76 66 Q86 64 90 50 L94 52 Q92 76 72 84 L30 84 Q14 80 10 62 Z'));
  g.fill(new Path2D('M48 12 h4 v54 h-4 Z'));
  g.fill(new Path2D('M26 22 Q50 30 74 22 Q66 40 74 56 Q50 62 26 56 Q34 40 26 22 Z'));
  g.fill(new Path2D('M52 10 L68 14 L52 19 Z'));
}

/** A city gate: two towers, the wall between them and an open doorway. */
function drawGate(g: CanvasRenderingContext2D, ink: string): void {
  g.fillStyle = ink;
  g.fill(new Path2D(
    'M12 84 V20 h7 v8 h5 v-8 h7 v8 h5 v-8 h5 v26 h4 v-7 h10 v7 h4 V20 h5 v8 h5 v-8 h7 v8 h5 v-8 h7 v64 '
    + 'H62 V68 a12 12 0 0 0 -24 0 v16 Z',
  ));
}

function eventMaterial(event: CatanEvent, anisotropy: number): THREE.Material {
  const draw = (g: CanvasRenderingContext2D, s: number, ink: string) => {
    g.save();
    g.scale(s / 100, s / 100);
    // Kept clear of the rounded edges.
    g.translate(9, 9);
    g.scale(0.82, 0.82);
    if (event === 'ship') drawShip(g, ink);
    else drawGate(g, ink);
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

function roundedRect<T extends THREE.Path>(path: T, hx: number, hz: number, r: number): T {
  path.moveTo(-hx + r, -hz);
  path.lineTo(hx - r, -hz);
  path.absarc(hx - r, -hz + r, r, -Math.PI / 2, 0, false);
  path.lineTo(hx, hz - r);
  path.absarc(hx - r, hz - r, r, 0, Math.PI / 2, false);
  path.lineTo(-hx + r, hz);
  path.absarc(-hx + r, hz - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-hx, -hz + r);
  path.absarc(-hx + r, -hz + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

export class TableScene {
  /** Half the inside of the tray. */
  hx = 3;
  hz = 4;
  /** Width of the wooden rim. */
  private rimWidth = 0.5;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 1, 200);
  private lamp = new THREE.SpotLight('#ffd9a3', 1250, 0, 0.6, 0.75, 2);
  private dice: THREE.Mesh[] = [];
  private dieGeometry = new RoundedBoxGeometry(1, 1, 1, 6, 0.13);
  /** Six face materials for each kind of die, drawn when first needed. */
  private materials = new Map<string, THREE.Material[]>();
  private anisotropy: number;
  private felt: THREE.Mesh;
  private rim: THREE.Mesh;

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

    this.felt = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshStandardMaterial({ map: feltTexture(), roughness: 1, envMapIntensity: 0.3 }),
    );
    this.felt.rotation.x = -Math.PI / 2;
    this.felt.receiveShadow = true;

    this.rim = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshPhysicalMaterial({
        map: woodTexture('#8a5230', '#3f1f0d', '#c98a58', 0.12), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35,
      }),
    );
    this.rim.rotation.x = -Math.PI / 2;
    this.rim.castShadow = this.rim.receiveShadow = true;

    this.lamp.position.set(-7, 22, -8);
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(2048, 2048);
    this.lamp.shadow.camera.near = 8;
    this.lamp.shadow.camera.far = 45;
    this.lamp.shadow.bias = -0.0004;
    this.lamp.shadow.normalBias = 0.02;
    this.lamp.shadow.radius = 5;
    this.scene.add(wood, this.felt, this.rim, this.lamp, this.lamp.target, new THREE.HemisphereLight('#ffe9cc', '#2a1a10', 0.35));
  }

  /** Fits a tray for `count` dice into `area` (page pixels). Its proportions follow the space available. */
  layout(area: DOMRect, count: number): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);

    const { hx, hz } = traySize(count, area.width / Math.max(1, area.height));
    this.hx = hx;
    this.hz = hz;
    // In proportion to the tray, so the rim looks the same for any number of dice.
    this.rimWidth = Math.sqrt(hx * hz) * 0.14;
    this.buildTray();

    // Back the camera off until every corner of the rim is inside the area, then slide the picture over to it.
    const cam = this.camera;
    cam.clearViewOffset();
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const measure = (distance: number) => {
      cam.position.set(0, Math.cos(TILT) * distance, Math.sin(TILT) * distance);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      const box = new THREE.Box2();
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, RIM_HEIGHT]) {
        const v = new THREE.Vector3(sx * (this.hx + this.rimWidth + 0.1), y, sz * (this.hz + this.rimWidth + 0.1)).project(cam);
        box.expandByPoint(new THREE.Vector2(((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h));
      }
      return box;
    };
    let near = 5;
    let far = 150;
    for (let i = 0; i < 30; i++) {
      const mid = (near + far) / 2;
      const size = measure(mid).getSize(new THREE.Vector2());
      if (size.x > area.width || size.y > area.height) near = mid;
      else far = mid;
    }
    const centre = measure(far).getCenter(new THREE.Vector2());
    cam.setViewOffset(w, h, centre.x - (area.left + area.width / 2), centre.y - (area.top + area.height / 2), w, h);
    cam.updateMatrixWorld();
  }

  /** The spinner lies on the bare table. */
  showTray(shown: boolean): void {
    this.felt.visible = this.rim.visible = shown;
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

  private buildTray(): void {
    const { hx, hz, rimWidth: rim } = this;
    const inner = 0.3;
    this.felt.geometry.dispose();
    this.felt.geometry = new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), hx + 0.1, hz + 0.1, inner));
    const bevel = 0.1;
    const shape = roundedRect(new THREE.Shape(), hx + rim - bevel, hz + rim - bevel, inner + rim);
    shape.holes.push(roundedRect(new THREE.Path(), hx + bevel, hz + bevel, inner));
    this.rim.geometry.dispose();
    this.rim.geometry = new THREE.ExtrudeGeometry(shape, {
      depth: RIM_HEIGHT - bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 16,
    });
    const reach = Math.max(hx, hz) + 3;
    this.lamp.angle = Math.atan(reach / 20) + 0.12;
  }
}
