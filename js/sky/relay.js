// The relay: every lap a team's power pack goes from a car to a boat, back to a car, up to an aircraft in the
// middle of the jump, and down to a car again. The race engine knows one entry per driver; this file turns its
// place on the lap into the machines you see: the one that is racing, the one waiting ahead, and the one that
// has just handed over and is slowing to a stop. No Three.js here, so Node can test it.
import { clamp } from '../rng.js';

export const CAR = 0, BOAT = 1, PLANE = 2;
const PITCH = 8;                       // metres between two waiting machines
const TOUCH = 40, LET_GO = 66;         // the two run side by side between these, and the pack crosses
export const SWITCH = 54;              // from here the next machine is the one that counts
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// Where each kind of machine runs and stands at each handover, measured from the middle of the road. On the
// road and in the air they keep their racing line (run 0), so two side by side stay side by side. Boats are
// five metres across their foils: every other row gets a lane, and a berth, further out from the pier.
const BAY = {
  out: { from: { run: 0, park: 11.8 }, to: { run: 19, park: 33, row: 6 } },
  back: { from: { run: 19, park: 33, row: 6 }, to: { run: 0, park: 11.8 } },
  land: { from: { run: 0 }, to: { run: 0, park: 11.8 } },
  grab: { from: { run: 0, park: 7 }, to: { run: 0 } },
};
const out = (i) => Math.floor(i / 2) % 2;
const lane = (b, sd, lat, i) => (b.run ? sd * (b.run + b.row * out(i)) + clamp(lat * 0.2, -0.8, 0.8) : lat);
const berth = (b, i) => b.park + (b.row || 0) * out(i);
const WIDE = 2.2;                      // on open water the racing line spreads out by this much
const NAMES = ['out', 'back', 'grab', 'land'];

export class Relay {
  constructor(T) { this.T = T; this.H = NAMES.map((id) => ({ id, ...T.relay[id], bay: BAY[id] })); }

  slot(h, i) { return h.id === 'grab' ? h.s : h.s + PITCH * (Math.floor(i / 2) % 10); }
  rel(h, i, d) { const N = this.T.N, r = (((d - this.slot(h, i)) % N) + N) % N; return r > N / 2 ? r - N : r; }

  // which machine carries the pack at distance d, for the i-th car
  kind(i, d) {
    const N = this.T.N, s = ((d % N) + N) % N; let k = CAR;
    for (const h of this.H) if (s >= this.slot(h, i) + (h.id === 'grab' ? 0 : SWITCH)) k = h.to;
    return k;
  }

  // the next machine: parked until its driver is close, then it pulls out and matches speed
  enter(h, i, rel, lat) {
    const sd = i % 2 ? 1 : -1, b = h.bay.to, s0 = this.slot(h, i);
    if (h.id === 'grab') { const u = clamp((rel + 210) / 210, 0, 1), q = (1 - u) ** 2; return { s: s0 + rel - 60 * q, lat: lat + sd * 32 * q, lift: 5 + 34 * q }; }
    const u = clamp(rel + 50, 0, 100), go = u * u / 200, s = s0 + (rel > 50 ? rel : go);
    // out of its bay first, then across to its line as it reaches speed
    const clear = sd * (berth(b, i) - 4.3 * smooth(go / 8)), w = smooth((rel - 8) / 74);
    return { s, lat: clear + (lane(b, sd, lat, i) - clear) * w, lift: 0 };
  }
  // the machine that has handed over
  leave(h, i, rel, lat) {
    const sd = i % 2 ? 1 : -1, b = h.bay.from, s0 = this.slot(h, i), T = this.T;
    if (h.id === 'land') {     // the aircraft pulls up and away
      const u = Math.max(0, rel - LET_GO);
      return { s: s0 + rel + u * u / 900, lat: lat + sd * u * u / 700, lift: this.hover(rel, i) + u * u / 260 };
    }
    let from = s0 + LET_GO, stop = s0 + LET_GO + 45;
    if (h.id === 'grab') { from = T.marks.touch + 12; stop = T.relay.stop - PITCH * (Math.floor(i / 2) % 10); }
    const D = stop - from, x = clamp(s0 + rel - from, 0, 2 * D), s = s0 + rel < from ? s0 + rel : from + x - x * x / (4 * D);
    const q = (s - from) / D;
    return { s, lat: lane(b, sd, lat, i) + (sd * berth(b, i) - lane(b, sd, lat, i)) * smooth((q - 0.62) / 0.38), lift: 0 };
  }
  hover(rel, i) { return 4.6 + (Math.floor(i / 2) % 2) * 1.1 + 3 * (1 - smooth((rel + 160) / 170)); }

  // Everything to draw for one driver. Each machine: kind, s, lat, lift and which way it points (yaw);
  // pack is 0..1 while the power pack is between the two.
  pose(i, d, lat) {
    const out = { kind: this.kind(i, d), main: null, others: [], pack: -1, blend: 0 };
    const line = out.kind === BOAT ? lat * WIDE : lat;      // where it races away from the handovers
    let main = { kind: out.kind, s: d, lat: line, lift: out.kind === PLANE ? this.T.air[Math.floor(((d % this.T.N) + this.T.N) % this.T.N)] : 0, yaw: 0 };
    for (const h of this.H) {
      const rel = this.rel(h, i, d), air = h.id === 'grab', sw = air ? 0 : SWITCH;
      const near = air ? 210 : 1300, gone = h.id === 'land' ? 430 : 900;
      if (rel < -near || rel > gone) continue;
      const base = d - rel - this.slot(h, i);      // laps already done, in metres
      const at = (f, kind) => { const a = f.call(this, h, i, rel, lat), b = f.call(this, h, i, rel + 0.5, lat), ds = b.s - a.s; return { kind, s: base + a.s, lat: a.lat, lift: a.lift, yaw: ds > 0.004 ? Math.atan2(b.lat - a.lat, ds) : 0, go: clamp(ds * 2, 0, 1.3) }; };
      const E = at(this.enter, h.to), L = at(this.leave, h.from);
      if (rel < sw) {
        // still the old machine: ease from its racing line to the handover lane
        const w = smooth((rel + (air ? 150 : 130)) / (air ? 120 : 85));
        if (w > 0) { main = { ...L, lat: line + (L.lat - line) * w, yaw: Math.atan2(L.lat - line, 130) * (w > 0 && w < 1 ? 1 : 0), lift: h.from === PLANE ? main.lift + (this.hover(rel, i) - main.lift) * w : 0 }; }
        out.others.push(E);
      } else {
        const w = air ? smooth(rel / 120) : smooth((rel - LET_GO) / 125);
        if (w < 1) main = { ...E, lat: E.lat + (line - E.lat) * w, yaw: w > 0 ? Math.atan2(line - E.lat, 110) * 0.8 : E.yaw, lift: h.to === PLANE ? main.lift + 5 * (1 - w) : 0 };
        out.others.push(L);
      }
      const p = air ? (rel + 34) / 60 : (rel - TOUCH) / (LET_GO - TOUCH);
      if (p > 0 && p < 1) { out.pack = p; out.from = rel < sw ? main : L; out.to = rel < sw ? E : main; out.at = h.id; }
    }
    out.main = main; return out;
  }
}
