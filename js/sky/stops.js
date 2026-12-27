// The stops. One driver does the whole lap: from the car into a boat, from the boat into an aircraft, and from
// the aircraft back into a car. At each stop the machine parks in its own numbered space, the driver climbs out,
// runs across and climbs into the next one. The race engine (js/sim.js) knows one entry per driver and holds it
// at its slot while that happens; this file turns its place on the lap into the machines you see: the one that is
// racing, and the ones parked ahead and behind. Every distance here is in metres. No Three.js, so Node can test it.
import { clamp } from '../rng.js';
import { slotOf, AIR, PITCH, WATER_Y } from './skytrack.js';

export const CAR = 0, BOAT = 1, PLANE = 2;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const D = Math.PI / 180;

export const FLOAT = WATER_Y + 5 + 0.7;       // the top of the floating docks, measured from the deck of the pier above
export const PADS = 1.2;                     // how far the landing platform stands above the road beside it
export const HOP = 9;                        // aircraft go straight up to here before they move off, and come straight down from here
const UP = 2.3, DOWN = 2.8;                  // seconds of that, inside the stop
const RUN = 5.4;                             // metres a second, on foot
const OUT = 1.9, IN = 1.9;                   // seconds to climb out, and in
const WIDE = [1, 2.6, 2.6];                  // on open water and in the air the racing line spreads out by this much
const layer = (i) => (i % 3) * 1.6;          // aircraft fly at three heights

// Each stop, seen from above with the driver's row at 0 and the middle of the road at lat 0 (the other side is
// its mirror). turn: which way a parked machine points, in degrees, outward from the road. before, after: the way
// past the parked ones. width: how far out the deck reaches. path: the walk, as [along, lat, height] on the deck,
// or a point on a machine ('A' the one left, 'B' the next: ahead, up, to its left, in its own metres).
export const STOPS = [
  { id: 'out', from: CAR, to: BOAT, width: 14.8, before: 1.8, after: 39,
    berth: { lat: 8.5, turn: 30, run: 12 }, wait: { lat: 29.2, turn: 40, run: 16 },
    path: [['A', 0.1, 0, 1.75], [-3.1, 13.6, 0], [-3.1, 14.8, 0], [-3.1, 21.4, FLOAT], [-2.9, 23.7, FLOAT], ['B', -0.35, null, -1.95]] },
  { id: 'up', from: BOAT, to: PLANE, width: 14.8, before: 37.4, after: 0,
    berth: { lat: 27.3, turn: -40, run: 16 }, wait: { lat: 8.2, turn: 0 },
    path: [['A', 1.5, 1.1, 0], ['A', 3.3, 0.74, 0], [4, 23.3, FLOAT], [4.6, 21.4, FLOAT], [4.6, 14.8, 0], [3.4, 12.6, 0], ['B', 0.1, 0, 1.75]] },
  { id: 'land', from: PLANE, to: CAR, width: 12, before: 19.5, after: 1.8,
    berth: { lat: 19.5, turn: 0 }, wait: { lat: 7.6, turn: -30, run: 10 },
    path: [['A', 0.1, 0, -1.75], [2, 14.6, PADS], [2, 12.6, PADS], [2, 10.8, 0], ['B', 0.1, 0, 1.75]] },
].map((c) => {
  // how long the walk is, so the engine knows how long to hold the car
  const at = (p) => { if (typeof p[0] === 'number') return p; const q = p[0] === 'A' ? c.berth : c.wait, k = (p[0] === 'A' ? c.from : c.to) === BOAT ? 1.15 : (p[0] === 'A' ? c.from : c.to) === CAR ? 1.35 : 1.1, a = q.turn * D; return [(p[1] * Math.cos(a) - p[3] * Math.sin(a)) * k, q.lat + (p[1] * Math.sin(a) + p[3] * Math.cos(a)) * k, 0]; };
  let len = 0; for (let i = 1; i < c.path.length; i++) { const a = at(c.path[i - 1]), b = at(c.path[i]); len += Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0)); }
  return { ...c, len, sec: (c.from === PLANE ? DOWN : 0) + 0.3 + OUT + len / RUN + IN + 0.4 + (c.to === PLANE ? UP : 0) };
});

// the parts of a stop, 0 to 1 each, after u seconds of sec
export function phases(k, u, sec) {
  const c = STOPS[k], a = c.from === PLANE ? DOWN : 0, b = sec - (c.to === PLANE ? UP : 0), t = (x, y) => clamp((u - x) / (y - x), 0, 1);
  return { down: t(0, DOWN), out: t(a + 0.3, a + 0.3 + OUT), run: t(a + 0.3 + OUT, b - 0.4 - IN), into: t(b - 0.4 - IN, b - 0.4), up: t(b, sec),
    openA: t(a, a + 0.45), openB: 1 - t(b - 0.4, b), inB: u >= b - 0.4 };
}
export const LIFTOFF = UP;

// the way in and out of an angled space: straight while it is beside the next one, then a bend into the lane.
// x is how far back along the road from the space (or on from it); it gives back lat
function swing(x, lat, lane, turn, run) {
  const m = Math.tan(Math.abs(turn) * D), side = Math.sign(lane - lat), gap = Math.abs(lane - lat), x1 = gap / m - run / 2;
  if (x <= x1) return lat + side * m * Math.max(0, x);
  const r = clamp(x1 + run - x, 0, run); return lane - side * m * r * r / (2 * run);
}

const NEAR = 0.05;                           // this close to its slot, a machine is at it
export class Stops {
  constructor(T) { this.T = T; this.H = STOPS.map((c) => ({ ...c, ...T.stops[c.id] })); }

  slot(h, i) { return slotOf(h, i); }
  rel(h, i, d) { const N = this.T.N, r = (((d - this.slot(h, i)) % N) + N) % N; const q = r > N / 2 ? r - N : r; return Math.abs(q) < NEAR ? 0 : q; }
  // which machine the i-th driver is in at distance d
  kind(i, d) { const N = this.T.N, s = ((d % N) + N) % N; let k = CAR; for (const h of this.H) if (s >= this.slot(h, i) - NEAR) k = h.to; return k; }

  // side to side, and up and down, for the machine arriving at a stop (rel < 0) ...
  arrive(h, i, rel, line) {
    const sd = i % 2 ? 1 : -1, first = rel + this.slot(h, i) - h.s, b = h.berth;      // the lane starts well before the first row
    const lat = line + (sd * h.before - line) * smooth((first + 260) / 200);
    if (h.from === PLANE) return { lat, lift: HOP + PADS + (AIR + layer(i) - HOP - PADS) * (1 - smooth((first + 250) / 190)) };
    return { lat: rel > -60 ? sd * swing(-rel, b.lat, h.before, b.turn, b.run) : lat, lift: 0 };
  }
  // ... and for the one leaving it (rel >= 0)
  leave(h, i, rel, line) {
    const sd = i % 2 ? 1 : -1, end = 150 - (this.slot(h, i) - h.s), w = h.wait, back = smooth((rel - end) / 260);
    if (h.to === PLANE) return { lat: sd * w.lat + (line - sd * w.lat) * back, lift: HOP + (AIR + layer(i) - HOP) * smooth(rel / 150) };
    const lat = sd * swing(rel, w.lat, h.after, w.turn, w.run); return { lat: lat + (line - lat) * back, lift: 0 };
  }

  // the one machine that is racing: kind, how far along, lat, height, and which way it points
  place(i, d, lat, change = null) {
    if (change) {
      const h = this.H[change.k], p = phases(change.k, change.u, change.sec), sd = i % 2 ? 1 : -1, q = p.inB ? h.wait : h.berth, kind = p.inB ? h.to : h.from, s = d - this.rel(h, i, d);
      return { kind, s, lat: sd * q.lat, yaw: sd * q.turn * D, lift: kind !== PLANE ? 0 : h.from === PLANE ? PADS + HOP * (1 - smooth(p.down)) : HOP * smooth(p.up), go: 0, p };
    }
    const kind = this.kind(i, d), line = lat * WIDE[kind], m = { kind, s: d, lat: line, lift: kind === PLANE ? AIR + layer(i) : 0, yaw: 0, go: 1 };
    for (const h of this.H) {
      const rel = this.rel(h, i, d); if (rel < -480 || rel > 420) continue;
      const f = rel < 0 ? this.arrive : this.leave, a = f.call(this, h, i, rel, line), b = f.call(this, h, i, rel + (rel < 0 ? -0.5 : 0.5), line);
      m.lat = a.lat; m.lift = kind === PLANE ? a.lift : 0; m.yaw = Math.atan2((b.lat - a.lat) * (rel < 0 ? -1 : 1), 0.5) * (kind === PLANE ? 0.6 : 1);
    }
    return m;
  }

  // everything to draw for one driver at distance d. change is null, or { k, u, sec } while they are stopped.
  // Each machine: kind, s, lat, lift, yaw, and how far its canopy is open
  pose(i, d, lat, change = null) {
    const main = this.place(i, d, lat, change), out = { kind: main.kind, main, others: [], swap: null }, sd = i % 2 ? 1 : -1;
    this.H.forEach((h, k) => {
      const rel = this.rel(h, i, d), s0 = d - rel; if (rel < -1300 || rel > 900) return;
      const at = (kind, q) => ({ kind, s: s0, lat: sd * q.lat, lift: kind === PLANE && h.from === PLANE ? PADS : 0, yaw: sd * q.turn * D, go: 0, open: 0 });
      if (change && change.k === k) {
        const p = main.p, A = at(h.from, h.berth), B = at(h.to, h.wait);
        A.open = smooth(p.openA); B.open = smooth(p.openB); A.empty = p.out > 0; B.empty = !p.inB; (p.inB ? B : A).lift = main.lift;
        out.swap = { ...p, k, h, from: A, to: B, sd }; out.main = p.inB ? B : A; out.others.push(p.inB ? A : B); return;
      }
      out.others.push({ ...(rel < 0 ? at(h.to, h.wait) : at(h.from, h.berth)), empty: true, open: 1 });
    });
    return out;
  }
}

// ---- keeping clear of each other -----------------------------------------------------------------------------
// what each machine takes up as drawn: half its length and width, how tall, and how far its middle is ahead
export const SIZE = [[3.3, 1.46, 1.8, 0.2], [4.46, 2.68, 2.1, -0.05], [3.1, 3.0, 2.55, 0.1]];
// do two of them touch? ds: how far b is ahead of a along the road
export function touch(a, b, ds, gap = 0.5) {
  const A = SIZE[a.kind], B = SIZE[b.kind];
  if (a.kind === PLANE || b.kind === PLANE) { const y = b.lift - a.lift; if (y > A[2] + gap || -y > B[2] + gap) return false; }
  const ca = Math.cos(a.yaw), sa = Math.sin(a.yaw), cb = Math.cos(b.yaw), sb = Math.sin(b.yaw);
  const x = ds + cb * B[3] - ca * A[3], y = b.lat - a.lat + sb * B[3] - sa * A[3], c = Math.abs(ca * cb + sa * sb), s = Math.abs(ca * sb - sa * cb), g = gap / 2;
  if (x * x + y * y > (A[0] + B[0] + gap + 3) ** 2) return false;
  const AL = A[0] + g, AW = A[1] + g, BL = B[0] + g, BW = B[1] + g;
  return Math.abs(x * ca + y * sa) < AL + BL * c + BW * s && Math.abs(-x * sa + y * ca) < AW + BL * s + BW * c
    && Math.abs(x * cb + y * sb) < BL + AL * c + AW * s && Math.abs(-x * sb + y * cb) < BW + AL * s + AW * c;
}
export { PITCH };
