// The race, end to end: laps by boat, a change at the pier, laps by aircraft, a change on the landing platform, and
// laps by car to the flag. For every lap on the water there are two in the air and four on the road, so any length
// keeps the 1, 2, 4 of it: 1, 2 and 4 laps is the short race and 10, 20 and 40 the full one.
//
// The race engine measures a race as one long distance. This turns that distance into a loop (leg 0 the boats', 1
// the aircraft's, 2 the car's) and a metre of it. When a driver gets into the car the distance skips ahead by `jump`,
// so that on the road it counts from the start line like any other race and the pits and the cameras need no change.
// No Three.js, so Node can test it.
import { PITCH, ROWS } from './skytrack.js';

export const SHARE = [1, 2, 4], SETS = [1, 5, 10];
export const LEG_NAMES = ['Water', 'Air', 'Road'];
export const rowOf = (i) => PITCH * (Math.floor(i / 2) % ROWS);
const mod = (a, n) => ((a % n) + n) % n;
const NEAR = 0.05;

// part: leave it out for the whole race, or 0, 1 or 2 for a race on the water, in the air or on the road alone. Nobody
// changes machines then: the stops lie behind everybody, or are never reached.
export function route(T, laps, part) {
  if (part === 0 || part === 1 || part === 2) return single(T, laps, part);
  const n = Math.max(1, Math.round(laps / 7)), [B, A] = T.legs, count = SHARE.map((k) => k * n);
  const up = count[0] * B.N, land = up + (count[1] - 1) * A.N + A.land, jump = mod(T.yard - land, T.N);
  // a platform late in the lap is where the cars come in to start their first one: it is not a lap by itself
  const road = land + jump - T.yard + (T.yard > T.N / 2 ? T.N : 0), end = road + count[2] * T.N;
  const at = [up, land], before = [0, count[0], count[0] + count[1]], total = count[0] + count[1] + count[2];
  const slot = (k, i) => at[k] + rowOf(i);
  const R = {
    count, laps: total, up, land, jump, end, slot,
    // which loop the i-th driver is on at distance d, and where on it
    leg: (i, d) => (d < slot(0, i) - NEAR ? 0 : d < slot(1, i) - NEAR ? 1 : 2),
    s: (leg, d) => (leg === 0 ? mod(d, B.N) : leg === 1 ? mod(d - up, A.N) : d < land + jump - 1 ? d - land + T.yard : mod(d, T.N)),
    // the metre in the arrays that hold all three loops
    index: (i, d) => { const k = R.leg(i, d); return T.base[k] + Math.floor(R.s(k, d)) % T.legs[k].N; },
    // laps finished by distance d, counting all three together
    done: (d) => (d < 0 ? 0 : d < up ? Math.floor(d / B.N) : d < land ? before[1] + Math.floor((d - up) / A.N) : d < land + jump ? before[2] : before[2] + Math.max(0, Math.floor((d - road) / T.N))),
    // where the n-th lap ends
    mark: (k) => (k <= before[1] ? k * B.N : k < before[2] ? up + (k - before[1]) * A.N : k === before[2] ? land : road + (k - before[2]) * T.N),
    // "Air, lap 3 of 20" for the k-th lap of the race (counted from 1)
    name: (k) => { const g = k > before[2] ? 2 : k > before[1] ? 1 : 0; return { leg: g, lap: k - before[g], of: count[g], text: LEG_NAMES[g] }; },
    // seconds from distance d to the flag at an ordinary pace
    left: (d) => { const w = [[0, up, B], [up, land, A], [land + jump, end, T]]; let t = 0; for (const [a, b, L] of w) t += Math.max(0, b - Math.max(a, d)) / L.N * L.lapTime * 1.03; return t + (d < up ? 15 : 0) + (d < land ? 13 : 0); },
  };
  R.time = R.left(0);
  return R;
}

function single(T, laps, part) {
  const n = SHARE[part] * Math.max(1, Math.round(laps / 7)), L = T.legs[part], end = n * L.N, count = [0, 0, 0]; count[part] = n;
  const R = {
    part, count, laps: n, up: part ? 0 : Infinity, land: part === 2 ? 0 : Infinity, jump: 0, end,
    slot: (k, i) => (k < part ? (part === 1 ? rowOf(i) : -Infinity) : Infinity),
    leg: () => part, s: (leg, d) => mod(d, L.N), index: (i, d) => T.base[part] + Math.floor(mod(d, L.N)) % L.N,
    done: (d) => Math.max(0, Math.floor(d / L.N)), mark: (k) => k * L.N,
    name: (k) => ({ leg: part, lap: k, of: n, text: LEG_NAMES[part] }),
    left: (d) => Math.max(0, end - Math.max(0, d)) / L.N * L.lapTime * 1.03,
  };
  R.time = R.left(0);
  return R;
}
