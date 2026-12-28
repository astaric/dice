// The dice physics, with no rendering, so it can be tested headless. One unit is the side of a die.
import RAPIER from '@dimforge/rapier3d-compat';
import { readTop, type Quat } from './faces';
import { BARE, HOLD_HEIGHT, type Furniture } from './limits';
import { cryptoRandom } from './random';

export interface Vec { x: number; y: number; z: number }
export interface Pose { p: Vec; q: Quat }
/** ready: lined up, never thrown. held: in the hand. shaken: rattling with the phone. rolling: on the table. done: at rest and read. */
export type State = 'ready' | 'held' | 'shaken' | 'rolling' | 'done';

export const MAX_SPEED = 32;
const STEP = 1 / 120;
const GRAVITY = 45;
const ROUND = 0.1;
const SPACING = 1.5;
/** Half the thickness of the blocks that round off the corners. */
const CORNER_DEPTH = 0.5;
/** Upward speed of dice tossed in from off the screen: enough to clear the rim, not enough to hit the glass. */
const TOSS_LIFT = 7;

/** Phone acceleration (m/s²) that starts a shake, and that keeps it going. */
const SHAKE_START = 14;
const SHAKE_KEEP = 5;
/** Seconds without real shaking until the dice are left to settle. */
const SHAKE_END = 0.3;
/** Table units per metre. Gravity is slowed down to look right on screen; shaking needs more, or the dice would barely leave the felt. */
const TILT_SCALE = GRAVITY / 9.8;
const SHAKE_SCALE = 20;
const MAX_FORCE = 700;
const MAX_SHAKE_SPEED = 45;
const NO_FORCE: Vec = { x: 0, y: 0, z: 0 };

/**
 * A stuck die is freed by jiggling the tray in small circles. The first jiggle is too weak to turn over a die that
 * lies flat; each further one in the same throw is stronger. Strengths are in units of gravity.
 */
const NUDGE_TIME = 0.6;
/** Slow, so that a die on top of another slides off it: at quick jiggles the two move as one. */
const NUDGE_HZ = 2;
const NUDGE_FIRST = 0.7;
const NUDGE_MORE = 0.2;
const NUDGE_MAX = 1.7;
/**
 * A die can jam in a slot narrower than its diagonal, squeezed so hard that no push moves it. After this many jiggles
 * it is lifted out towards the middle and dropped.
 */
const NUDGES_BEFORE_LIFT = 5;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export class DiceSim {
  state: State = 'ready';
  poses: Pose[] = [];
  /** Called with the strength (speed change) of a knock. */
  onImpact: (strength: number) => void = () => {};

  private world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
  private walls: RAPIER.Collider[] = [];
  private furniture = BARE;
  /** Blocks against the right wall, which dice tossed in from there must pass. */
  private doorway: RAPIER.Collider[] = [];
  private bodies: RAPIER.RigidBody[] = [];
  private hold = { x: 0, z: 0 };
  private spins: Vec[] = [];
  private left = 0;
  private still = 0;
  private rolled = 0;
  /** Latest phone motion in table axes (m/s²): the push the dice feel, and gravity. */
  private push = NO_FORCE;
  private tilt = NO_FORCE;
  private calm = 0;
  private silent = 0;
  /** While dice are on their way in from outside, the right wall is out of their way. */
  private entering = false;
  /** Seconds left of the current jiggle, its strength and where on its circle it started, and jiggles so far. */
  private nudge = 0;
  private strength = 0;
  private phase = 0;
  private nudges = 0;

  static async create(hx: number, hz: number, random = cryptoRandom): Promise<DiceSim> {
    await RAPIER.init();
    return new DiceSim(hx, hz, random);
  }

  private constructor(private hx: number, private hz: number, private random: () => number) {
    this.world.timestep = STEP;
    this.buildWalls();
    this.setCount(1);
  }

  /** The values facing up, in dice order. Only meaningful in the `done` state. */
  get values(): number[] {
    return this.poses.map(({ q }) => readTop(q).value);
  }

  setCount(n: number): void {
    for (const b of this.bodies) this.world.removeRigidBody(b);
    this.bodies = [];
    this.poses = [];
    for (let i = 0; i < n; i++) {
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(false));
      const half = 0.5 - ROUND;
      this.world.createCollider(
        RAPIER.ColliderDesc.roundCuboid(half, half, half, ROUND).setRestitution(0.35).setFriction(0.45).setDensity(1),
        body,
      );
      this.bodies.push(body);
      this.poses.push({ p: { x: 0, y: 0.5, z: 0 }, q: { x: 0, y: 0, z: 0, w: 1 } });
    }
    this.setEntering(false);
    this.lineUp();
    // Laid out by hand: each shows a different face, slightly turned.
    this.poses.forEach((pose, i) => {
      const yaw = (this.random() - 0.5) * 0.7;
      const roll = [0, Math.PI, Math.PI / 2, -Math.PI / 2][i % 4];
      const [c, s, a, b] = [Math.cos(yaw / 2), Math.sin(yaw / 2), Math.cos(roll / 2), Math.sin(roll / 2)];
      pose.q = { x: c * b, y: s * a, z: -s * b, w: c * a };
    });
    this.state = 'ready';
  }

  /** Resizes the table. Dice at rest keep their faces; if any would be left outside, they are lined up. */
  resize(hx: number, hz: number, furniture: Furniture = this.furniture): void {
    this.hx = hx;
    this.hz = hz;
    this.furniture = furniture;
    this.buildWalls();
    const misplaced = this.poses.some(({ p }) => Math.abs(p.x) > hx - 0.45 || Math.abs(p.z) > hz - 0.45
      || furniture.blocks.some((b) => Math.abs(p.x - b.x) < b.hx + 0.4 && Math.abs(p.z - b.z) < b.hz + 0.4));
    if (!misplaced) return;
    if (this.state === 'rolling' || this.state === 'shaken') {
      this.grab(0, 0);
      this.release(0, 0);
    } else if (this.state !== 'held') this.lineUp();
  }

  /** Picks the dice up. Each gets a new, uniformly random orientation, so nothing carries over between throws. */
  grab(x: number, z: number): void {
    this.setEntering(false);
    this.state = 'held';
    this.moveHold(x, z);
    this.spins = this.poses.map(() => this.direction(6 + this.random() * 5));
    this.poses.forEach((pose) => { pose.q = this.orientation(); });
  }

  moveHold(x: number, z: number): void {
    const { cols, rows } = this.grid();
    const mx = Math.max(0, this.hx - ((cols - 1) * SPACING) / 2 - 0.9);
    const mz = Math.max(0, this.hz - ((rows - 1) * SPACING) / 2 - 0.9);
    this.hold = { x: clamp(x, -mx, mx), z: clamp(z, -mz, mz) };
    // Dice must not be let go inside a block: the hand is moved off it, the shorter way towards the middle.
    const reachX = ((cols - 1) * SPACING) / 2 + 0.9;
    const reachZ = ((rows - 1) * SPACING) / 2 + 0.9;
    for (const b of this.furniture.blocks) {
      const overX = b.hx + reachX - Math.abs(this.hold.x - b.x);
      const overZ = b.hz + reachZ - Math.abs(this.hold.z - b.z);
      if (overX <= 0 || overZ <= 0) continue;
      if (overX < overZ && Math.abs(b.x) > Math.abs(b.z)) this.hold.x -= Math.sign(b.x) * overX;
      else this.hold.z -= (Math.sign(b.z) || 1) * overZ;
    }
  }

  /** Lets go with the given table velocity (units per second). */
  release(vx: number, vz: number): void {
    const speed = Math.hypot(vx, vz);
    const k = speed > MAX_SPEED ? MAX_SPEED / speed : 1;
    this.bodies.forEach((b, i) => {
      const slot = this.slot(i);
      this.poses[i].p = slot;
      b.setTranslation(slot, true);
      b.setRotation(this.poses[i].q, true);
      const vary = () => 0.55 + this.random() * 0.6;
      b.setLinvel({ x: vx * k * vary(), y: -2 + this.random() * 3, z: vz * k * vary() }, true);
      b.setAngvel(this.direction(12 + this.random() * 12), true);
    });
    this.state = 'rolling';
    this.still = this.rolled = this.left = 0;
    this.nudge = this.nudges = 0;
  }

  /**
   * A throw that starts outside the tray, past its right edge at `fromX`, and flies in over the rim. Like any throw,
   * each die starts from a random orientation.
   */
  toss(fromX: number): void {
    this.grab(0, 0);
    this.release(0, 0);
    this.setEntering(true);
    const flight = (TOSS_LIFT + Math.sqrt(TOSS_LIFT ** 2 + 2 * GRAVITY * (HOLD_HEIGHT - 0.5))) / GRAVITY;
    // Not too far out: a die that lands short of the tray would drop off the edge of the floor.
    const from = clamp(fromX, this.hx + 1, this.hx + 8);
    const speed = Math.min(MAX_SPEED, (from + this.hx * 0.3) / flight);
    this.bodies.forEach((b, i) => {
      const { x, z } = this.offset(i);
      const p = { x: from + x + ((this.grid().cols - 1) * SPACING) / 2, y: HOLD_HEIGHT, z: z + (this.random() - 0.5) * 0.3 };
      this.poses[i].p = p;
      b.setTranslation(p, true);
      b.setLinvel({ x: -speed * (0.95 + this.random() * 0.15), y: TOSS_LIFT, z: (this.random() - 0.5) * 3 }, true);
    });
  }

  /**
   * Feeds in the phone's motion, in table axes and m/s². A hard enough push starts a shake: the tray moves with the
   * phone and the dice are thrown about in it until the phone calms down. Returns true when a shake starts.
   */
  shake(push: Vec, tilt: Vec): boolean {
    // The tray is still open for dice on their way in.
    if (this.entering) return false;
    const strength = Math.hypot(push.x, push.y, push.z);
    const starts = this.state !== 'shaken' && this.state !== 'held' && strength > SHAKE_START;
    if (starts) {
      const resting = this.state !== 'rolling';
      this.bodies.forEach((b, i) => {
        if (!resting) return;
        // Hard shaking pins dice to a wall, where they slide without turning over. So, as with any throw, each one
        // starts from a new random orientation; the jolt hides the change. Raised to keep its corners off the felt.
        b.setTranslation({ ...this.poses[i].p, y: 0.95 }, true);
        b.setRotation(this.orientation(), true);
        b.setLinvel({ x: 0, y: 6 + this.random() * 4, z: 0 }, true);
        b.setAngvel(this.direction(12 + this.random() * 12), true);
      });
      this.state = 'shaken';
      this.left = 0;
      this.nudge = this.nudges = 0;
    }
    if (this.state !== 'shaken') return false;
    this.push = push;
    this.tilt = tilt;
    this.silent = 0;
    if (strength > SHAKE_KEEP) this.calm = 0;
    return starts;
  }

  /** Advances by real time. */
  advance(dt: number): void {
    if (this.state === 'held') this.carry(dt);
    if (this.state !== 'rolling' && this.state !== 'shaken') return;
    this.left += Math.min(dt, 0.05);
    while (this.left >= STEP && (this.state === 'rolling' || this.state === 'shaken')) {
      this.left -= STEP;
      this.step();
    }
  }

  /** Runs a throw to its end at once. */
  finish(): void {
    while (this.state === 'rolling') this.step();
  }

  /** What pulls on the dice now: straight down, plus any jiggle, or while shaken, the phone's tilt and movement. */
  private pull(): Vec {
    if (this.state !== 'shaken') {
      if (this.nudge <= 0) return { x: 0, y: -GRAVITY, z: 0 };
      this.nudge -= STEP;
      const t = NUDGE_TIME - this.nudge;
      // Swells and dies away, so that nothing is jerked.
      const a = this.strength * GRAVITY * Math.sin(Math.PI * clamp(t / NUDGE_TIME, 0, 1));
      const turn = this.phase + 2 * Math.PI * NUDGE_HZ * t;
      return { x: a * Math.cos(turn), y: -GRAVITY, z: a * Math.sin(turn) };
    }
    this.calm += STEP;
    this.silent += STEP;
    if (this.calm >= SHAKE_END) {
      this.state = 'rolling';
      this.still = this.rolled = 0;
      return { x: 0, y: -GRAVITY, z: 0 };
    }
    // The tilt fades out as the shake ends, so dice lie flat however the phone is held.
    const w = 1 - this.calm / SHAKE_END;
    const push = this.silent < 0.1 ? this.push : NO_FORCE;
    const k = SHAKE_SCALE * Math.min(1, MAX_FORCE / (SHAKE_SCALE * Math.max(1, Math.hypot(push.x, push.y, push.z))));
    return {
      x: this.tilt.x * TILT_SCALE * w + push.x * k,
      y: this.tilt.y * TILT_SCALE * w - GRAVITY * (1 - w) + push.y * k,
      z: this.tilt.z * TILT_SCALE * w + push.z * k,
    };
  }

  private step(): void {
    const g = this.pull();
    this.world.gravity = g;
    const before = this.bodies.map((b) => b.linvel());
    this.world.step();
    this.rolled += STEP;
    if (this.entering && this.bodies.every((b) => b.translation().x < this.hx - 0.6)) this.setEntering(false);
    let moving = false;
    this.bodies.forEach((b, i) => {
      const v = b.linvel();
      const w = b.angvel();
      const u = before[i];
      const knock = Math.hypot(v.x - u.x - g.x * STEP, v.y - u.y - g.y * STEP, v.z - u.z - g.z * STEP);
      if (knock > 1.5) this.onImpact(knock);
      if (Math.hypot(v.x, v.y, v.z) > 0.08 || Math.hypot(w.x, w.y, w.z) > 0.12) moving = true;
      this.poses[i] = { p: { ...b.translation() }, q: { ...b.rotation() } };
      const speed = Math.hypot(v.x, v.y, v.z);
      if (this.state === 'shaken' && speed > MAX_SHAKE_SPEED) {
        const k = MAX_SHAKE_SPEED / speed;
        b.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true);
      }
    });
    // A jiggle runs its course before the dice are looked at again.
    if (this.state === 'shaken' || this.nudge > 0) return;
    this.still = moving ? 0 : this.still + STEP;
    if (this.entering) {
      // A die that fell short or bounced back out hops in after the others.
      if (this.still >= 0.12 || this.rolled > 1.5) this.hopIn();
      return;
    }
    if (this.still < 0.12 && this.rolled < 6) return;

    // At rest: if a die leans on something or sits on another one, the tray is jiggled until it drops.
    const cocked = this.bodies.filter((_, i) => readTop(this.poses[i].q).flatness < 0.995 || Math.abs(this.poses[i].p.y - 0.5) > 0.06);
    if (cocked.length === 0) {
      this.state = 'done';
      return;
    }
    if (this.nudges >= NUDGES_BEFORE_LIFT) {
      for (const b of cocked) {
        b.setTranslation(this.clearSpot(b), true);
        b.setAngvel(this.direction(10), true);
      }
    }
    this.strength = Math.min(NUDGE_MAX, NUDGE_FIRST + NUDGE_MORE * this.nudges++);
    this.phase = this.random() * 2 * Math.PI;
    this.nudge = NUDGE_TIME;
    this.still = this.rolled = 0;
  }

  /** A place just above the felt near the middle, with no other die under it. */
  private clearSpot(die: RAPIER.RigidBody): Vec {
    let spot = { x: 0, y: 1.6, z: 0 };
    for (let i = 0; i < 20; i++) {
      spot = { x: (this.random() - 0.5) * this.hx, y: 1.6, z: (this.random() - 0.5) * this.hz };
      if (this.bodies.every((b) => b === die || Math.hypot(b.translation().x - spot.x, b.translation().z - spot.z) > 1.5)) break;
    }
    return spot;
  }

  private hopIn(): void {
    for (const b of this.bodies) {
      const p = b.translation();
      if (p.x < this.hx - 0.6) continue;
      b.setLinvel({ x: (-this.hx * 0.3 - p.x) * 2, y: TOSS_LIFT, z: -p.z }, true);
      b.setAngvel(this.direction(14), true);
    }
    this.still = this.rolled = 0;
  }

  /** Dice drift to the hand and tumble in it. */
  private carry(dt: number): void {
    const k = 1 - Math.exp(-dt * 18);
    this.poses.forEach((pose, i) => {
      const to = this.slot(i);
      pose.p = {
        x: pose.p.x + (to.x - pose.p.x) * k,
        y: pose.p.y + (to.y - pose.p.y) * k,
        z: pose.p.z + (to.z - pose.p.z) * k,
      };
      pose.q = spin(pose.q, this.spins[i], dt);
    });
  }

  private grid(): { cols: number; rows: number } {
    const cols = Math.min(3, this.poses.length);
    return { cols, rows: Math.ceil(this.poses.length / 3) };
  }

  private offset(i: number): { x: number; z: number } {
    const { rows } = this.grid();
    const row = Math.floor(i / 3);
    const inRow = Math.min(3, this.poses.length - row * 3);
    return { x: ((i % 3) - (inRow - 1) / 2) * SPACING, z: (row - (rows - 1) / 2) * SPACING };
  }

  private slot(i: number): Vec {
    const o = this.offset(i);
    return { x: this.hold.x + o.x, y: HOLD_HEIGHT, z: this.hold.z + o.z };
  }

  private lineUp(): void {
    this.poses.forEach((pose, i) => { pose.p = { ...this.offset(i), y: 0.5 }; });
  }

  private buildWalls(): void {
    for (const c of this.walls) this.world.removeCollider(c, false);
    const { hx, hz } = this;
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, bounce: number, friction: number) =>
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z).setRestitution(bounce).setFriction(friction),
      );
    this.walls = [
      box(hx + 4, 2, hz + 4, 0, -2, 0, 0.3, 0.7),
      box(hx + 4, 2, hz + 4, 0, 7, 0, 0.3, 0.1), // the glass: dice rattle against it when shaken
      box(2, 9, hz + 4, hx + 2, 4, 0, 0.5, 0.2),
      box(2, 9, hz + 4, -hx - 2, 4, 0, 0.5, 0.2),
      box(hx + 4, 9, 2, 0, 4, hz + 2, 0.5, 0.2),
      box(hx + 4, 9, 2, 0, 4, -hz - 2, 0.5, 0.2),
    ];
    this.doorway = [];
    for (const b of this.furniture.blocks) {
      const round = Math.min(b.round, b.hx * 0.9, b.hz * 0.9);
      const block = this.world.createCollider(
        RAPIER.ColliderDesc.roundCuboid(b.hx - round, 9, b.hz - round, round)
          .setTranslation(b.x, 4, b.z).setRestitution(0.5).setFriction(0.2),
      );
      this.walls.push(block);
      // Not the strip along the top, which spans the whole width.
      if (b.x + b.hx > hx - 0.1 && b.x - b.hx > -hx) this.doorway.push(block);
    }
    // A rounded corner is cut off straight, along the tangent of its curve. (x, z) is where the edges would meet.
    const cut = (x: number, z: number, r: number, sx: number, sz: number) => {
      const out = (r + CORNER_DEPTH) * Math.SQRT1_2 - r;
      const turn = Math.atan2(-sz, sx) / 2;
      const collider = this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(CORNER_DEPTH, 9, r)
          .setTranslation(x + sx * out, 4, z + sz * out)
          .setRotation({ x: 0, y: Math.sin(turn), z: 0, w: Math.cos(turn) })
          .setRestitution(0.5).setFriction(0.2),
      );
      this.walls.push(collider);
      return collider;
    };
    const r = this.furniture.corner;
    if (r > 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) cut(sx * hx, sz * hz, r, sx, sz);
    for (const n of this.furniture.nooks) {
      const collider = cut(n.x, n.z, n.round, n.toward, -1);
      if (n.x > hx - 0.1) this.doorway.push(collider);
    }
    this.setEntering(this.entering);
  }

  private setEntering(entering: boolean): void {
    this.entering = entering;
    this.walls[2]?.setEnabled(!entering);
    for (const block of this.doorway) block.setEnabled(!entering);
  }

  /** Uniform over all rotations (Shoemake). */
  private orientation(): Quat {
    const u = this.random();
    const a = this.random() * 2 * Math.PI;
    const b = this.random() * 2 * Math.PI;
    const r = Math.sqrt(1 - u);
    const s = Math.sqrt(u);
    return { x: r * Math.sin(a), y: r * Math.cos(a), z: s * Math.sin(b), w: s * Math.cos(b) };
  }

  private direction(length: number): Vec {
    const y = this.random() * 2 - 1;
    const a = this.random() * 2 * Math.PI;
    const r = Math.sqrt(1 - y * y);
    return { x: r * Math.cos(a) * length, y: y * length, z: r * Math.sin(a) * length };
  }
}

/** Rotates q by the angular velocity v for dt. */
function spin(q: Quat, v: Vec, dt: number): Quat {
  const speed = Math.hypot(v.x, v.y, v.z);
  const s = Math.sin((speed * dt) / 2) / speed;
  const w = Math.cos((speed * dt) / 2);
  const x = v.x * s, y = v.y * s, z = v.z * s;
  return {
    x: w * q.x + x * q.w + y * q.z - z * q.y,
    y: w * q.y - x * q.z + y * q.w + z * q.x,
    z: w * q.z + x * q.y - y * q.x + z * q.w,
    w: w * q.w - x * q.x - y * q.y - z * q.z,
  };
}
