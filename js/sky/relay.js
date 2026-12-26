// The relay: every lap a driver goes from a car to a boat, from the boat to an aircraft, and from the aircraft
// back to a car. At each change the machine stops, the driver climbs out, runs across and climbs into the next
// one. The race engine (js/sim.js) knows one entry per driver and holds it at its slot while that happens; this
// file turns its place on the lap into the machines you see: the one that is racing, and the one waiting ahead
// or left behind. No Three.js here, so Node can test it.
import { clamp } from '../rng.js';
import { slotOf, AIR } from './skytrack.js';

export const CAR = 0, BOAT = 1, PLANE = 2;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// The changes, in lap order. sec: how long one takes. berth: where the arriving machine stops, wait: where the
// next one stands, lane: the way through beside the parked ones (metres from the middle of the road).
export const CHANGES = [
  { id: 'out', sec: 5.6, berth: 6.2, laneIn: 1.8, wait: 13.9, laneOut: 20.5 },
  { id: 'up', sec: 6.8, berth: 13.9, laneIn: 20.5, wait: 5.6, laneOut: 5.6 },
  { id: 'land', sec: 6.8, berth: 12.2, laneIn: 3.4, wait: 5.2, laneOut: 1.8 },
];
export const HOP = 3.6;                // an aircraft goes straight up to here before it moves off, and hangs here before it lands
const UP = 1.1, DOWN = 1.3;            // seconds of that, inside the change
const WIDE = [1, 2.2, 2];              // on open water and in the air the racing line spreads out by this much
const lane = (kind, l, i) => (kind === BOAT ? l + 5.6 * (Math.floor(i / 2) % 2) : l);      // boats have two lanes past the pier
const layer = (i) => (i % 3) * 2.4;    // aircraft fly at three heights

// the parts of a change, 0 to 1 each, after u seconds of sec
export function phases(k, u, sec) {
  const c = CHANGES[k], a = c.id === 'land' ? DOWN : 0, b = sec - (c.id === 'up' ? UP : 0), t = (x, y) => clamp((u - x) / (y - x), 0, 1);
  return { down: t(0, DOWN), out: t(a + 0.3, a + 1.3), run: t(a + 1.3, b - 1.5), into: t(b - 1.5, b - 0.45), up: t(b, sec),
    openA: t(a, a + 0.4), openB: 1 - t(b - 0.45, b), inB: u >= b - 0.45 };
}

export class Relay {
  constructor(T) { this.T = T; this.H = CHANGES.map((c) => ({ ...c, ...T.relay[c.id] })); }

  slot(h, i) { return slotOf(h, i); }
  rel(h, i, d) { const N = this.T.N, r = (((d - this.slot(h, i)) % N) + N) % N; return r > N / 2 ? r - N : r; }
  // which machine the i-th driver is in at distance d
  kind(i, d) { const N = this.T.N, s = ((d % N) + N) % N; let k = CAR; for (const h of this.H) if (s >= this.slot(h, i)) k = h.to; return k; }

  // side to side, and up and down, for the machine arriving at a change (rel < 0) ...
  arrive(h, i, rel, line) {
    const sd = i % 2 ? 1 : -1, row = this.slot(h, i) - h.s;      // the lane starts where the first row stops
    const lat = line + (sd * lane(h.from, h.laneIn, i) - line) * smooth((rel + row + 170) / 130), into = h.from === BOAT ? 17 : 24;
    return { lat: lat + (sd * h.berth - lat) * smooth((rel + into) / (into - 1)), lift: h.from === PLANE ? HOP + (AIR - HOP) * (1 - smooth((rel + 230) / 200)) + layer(i) * (1 - smooth((rel + 26) / 25)) : 0 };
  }
  // ... and for the one leaving it (rel >= 0)
  leave(h, i, rel, line) {
    const sd = i % 2 ? 1 : -1, row = this.slot(h, i) - h.s, end = 150 - row;
    const lat = sd * (h.wait + (lane(h.to, h.laneOut, i) - h.wait) * smooth(rel / 18));
    return { lat: lat + (line - lat) * smooth((rel - end) / 130), lift: h.to === PLANE ? HOP + (AIR + layer(i) - HOP) * smooth(rel / 130) : 0 };
  }

  // Everything to draw for one driver at distance d. change is null, or { k, u, sec } while they are stopped at
  // one. Each machine: kind, s, lat, lift, which way it points (yaw), and how far its canopy is open.
  pose(i, d, lat, change = null) {
    const out = { kind: this.kind(i, d), main: null, others: [], swap: null };
    const line = lat * WIDE[out.kind];
    let main = { kind: out.kind, s: d, lat: line, lift: out.kind === PLANE ? AIR + layer(i) : 0, yaw: 0, go: 1 };
    this.H.forEach((h, k) => {
      const rel = this.rel(h, i, d), sd = i % 2 ? 1 : -1, s0 = d - rel, at = (kind, l) => ({ kind, s: s0, lat: sd * l, lift: 0, yaw: 0, go: 0, open: 0 });
      if (rel < -1300 || rel > 900) return;
      if (change && change.k === k) {
        const p = phases(k, change.u, change.sec), A = at(h.from, h.berth), B = at(h.to, h.wait);
        if (h.from === PLANE) A.lift = HOP * (1 - smooth(p.down));
        if (h.to === PLANE) B.lift = HOP * smooth(p.up);
        A.open = smooth(p.openA); B.open = smooth(p.openB); A.empty = p.out > 0; B.empty = !p.inB;
        out.swap = { ...p, k, from: A, to: B, sd }; main = p.inB ? B : A; out.others.push(p.inB ? A : B); out.kind = main.kind;
        return;
      }
      const f = rel < 0 ? this.arrive : this.leave, a = f.call(this, h, i, rel, line), b = f.call(this, h, i, rel + 0.5, line);
      const busy = rel < 0 ? rel > -170 - (this.slot(h, i) - h.s) : rel < 290;
      if (busy) main = { ...main, lat: a.lat, yaw: Math.atan2(b.lat - a.lat, 0.5) * 0.8 };
      if (main.kind === PLANE && (rel < 0 ? h.from : h.to) === PLANE) main.lift = Math.min(main.lift, a.lift);
      out.others.push({ ...(rel < 0 ? at(h.to, h.wait) : at(h.from, h.berth)), empty: true, open: rel < 0 ? 1 : 0.999 });
    });
    out.main = main; return out;
  }
}
