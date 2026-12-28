// The raised 2091 track: the shape keeps to its rules, and a full race runs on it with every special piece used.
import assert from 'node:assert';
import { skyTrack } from '../../js/sky/skytrack.js';
import { SKY } from '../../js/sky/venue.js';
import { VENUES } from '../../js/data.js';
import { setupRace, DEFAULT_TEAM } from '../../js/game.js';
import { KICKS } from '../../js/sim.js';
import { Stops, STOPS, phases, touch, CAR, BOAT, PLANE } from '../../js/sky/stops.js';
import { LAGOS } from '../../js/sky/lagos.js';
import { BOATS } from '../../js/sky/venue.js';
import { route, SETS } from '../../js/sky/route.js';

const T = skyTrack(SKY), N = T.N, FT = 0.3048, [B, A] = T.legs;
let n = 0; const ok = (t, f) => { f(); n++; console.log('  ok', t); };
ok('it is not in the calendar', () => assert(!VENUES.some((v) => v.id === SKY.id)));
ok('the road is about eight and a half miles and climbs to nearly 500 feet; the way through the air tops out near 600', () => {
  assert(Math.abs(N / 1609 - 8.5) < 0.3); const top = (L) => Math.max(...L.y) / FT;
  assert(top(T) > 460 && top(T) < 520 && top(A) > 520 && top(A) <= 640, `${top(T)} ${top(A)}`);
});
ok('all three loops close, without a step', () => { for (const L of T.legs) for (let i = 0; i < L.N; i++) { const j = (i + 1) % L.N; assert(Math.hypot(L.x[j] - L.x[i], L.y[j] - L.y[i], L.z[j] - L.z[i]) < 1.2, `at ${i}`); } });
ok('the boats stay level, on the water', () => { for (let i = 0; i < B.N; i++) assert(Math.abs(B.y[i] - B.y[0]) < 0.01); });
ok('no edge of the road dips under the pavement', () => { for (let i = 0; i < N; i++) assert(T.y[i] - Math.abs(T.wy[i]) * 11 > -0.1, `at ${i}`); });
ok('water, air, road: 1, 2 and 4 laps, or 10, 20 and 40 in about 30, 30 and 90 minutes', () => {
  assert.deepEqual(SETS.map((n) => route(T, n * 7).count), [[1, 2, 4], [5, 10, 20], [10, 20, 40]]);
  const R = route(T, 70), min = [R.left(0) - R.left(R.up), R.left(R.up) - R.left(R.land), R.left(R.land)].map((t) => t / 60);
  [30, 30, 90].forEach((m, k) => assert(Math.abs(min[k] - m) < m * 0.12, `part ${k}: ${min[k]}`));
});
ok('no slope on the road over ten degrees', () => { for (let i = 0; i < N; i++) assert(Math.abs(Math.asin(T.fy[i])) < 10 * Math.PI / 180, `at ${i}`); });
ok('the start straight is level at height 0', () => { for (let s = -300; s < 200; s++) { const i = (s + N) % N; assert(Math.abs(T.y[i]) < 0.6 && T.uy[i] > 0.99, `at ${s}`); } });
ok('one jump under 900 feet, one upside-down stretch', () => {
  const runs = (f) => { let c = 0, m = 0, len = 0; for (let i = 0; i < N; i++) { if (f(i)) { if (!len) c++; m = Math.max(m, ++len); } else len = 0; } return [c, m]; };
  const [g, gl] = runs((i) => T.gap[i]), [u, ul] = runs((i) => T.uy[i] < -0.9);
  assert.deepEqual([g, u], [1, 1]); assert(gl <= 900 * FT); assert(ul / T.v[Math.round(T.marks.over[0])] < 10);
});
ok('a lower topFeet lowers the whole lap', () => assert(Math.max(...skyTrack({ ...SKY, topFeet: 300 }).y) < 310 * FT));
ok('a race goes boat, aircraft, car, and nothing jumps out of place', () => {
  const r = route(T, 7), R = new Stops(T, r);
  for (let i = 0; i < 20; i++) {
    const seq = []; let a = null; const skip = r.slot(1, i);
    for (let d = 0; d < r.land + r.jump + 1500; d++) {
      if (d > skip + 1 && d < skip + r.jump) continue;       // the engine skips this when a driver gets into the car
      const p = R.pose(i, d, 2), m = p.main, L = T.legs[m.leg];
      if (!seq.length || seq[seq.length - 1] !== m.kind) seq.push(m.kind);
      if (a && a.kind === m.kind && a.d === d - 1) { let ds = m.s - a.s; if (ds < -L.N / 2) ds += L.N; assert(Math.hypot(ds - 1, m.lat - a.lat, m.lift - a.lift) < 1.2, `driver ${i} at ${d}`); }
      a = { ...m, d };
      if (m.kind === PLANE && d > r.up + 220 && d < r.land - 330) assert(m.lift >= 10, `an aircraft low at ${d}`);
    }
    assert.deepEqual(seq, [BOAT, PLANE, CAR]);
  }
});
ok('at a stop the driver is out before the walk, and in before the next machine leaves', () => STOPS.forEach((c, k) => {
  const s = Array.from({ length: 80 }, (_, j) => phases(k, j / 79 * c.sec, c.sec)), done = s.at(-1);
  assert(done.inB && done.run === 1 && done.into === 1); for (const p of s) assert(!(p.run > 0 && p.out < 1) && !(p.into > 0 && p.run < 1) && !(p.up > 0 && !p.inB));
}));
ok('no two parked machines touch, at any stop', () => {
  const r = route(T, 7), R = new Stops(T, r);
  for (const k of [0, 1]) for (const d of [0, r.up + 200, r.end]) {
    const all = []; for (let i = 0; i < 20; i++) { const p = R.pose(i, d, 0, null); for (const q of p.others) if (q.leg === k || q.leg === k + 1) all.push([i, q]); }
    for (const [i, a] of all) for (const [j, b] of all) if (i < j && a.leg === b.leg && Math.abs(a.s - b.s) < 30) assert(!touch(a, b, b.s - a.s, 0.2), `stop ${k}: ${i} and ${j}`);
  }
});
ok('every team has a boat name for both drivers, no two alike', () => { const l = Object.values(BOATS).flat(); assert.equal(l.length, 20); assert.equal(new Set(l).size, 20); });
ok('boost kicks follow 20, 10, 5, 16, 8, 4, 2, 1', () => assert.deepEqual(KICKS, [20, 10, 5, 16, 8, 4, 2, 1]));
ok('a short race finishes, the same way twice: two changes each, in order, and nobody stops in the jump', () => {
  const run = () => {
    const R = setupRace({ venue: SKY, seed: 42, team: DEFAULT_TEAM, laps: 7, car: 'hypercar' }).make(); R.start();
    let k = 0; while (!R.done && k++ < 20 * 1300) { R.step(); if (k === 9000) R.command('you-0', { boost: 8 }); for (const c of R.cars) if (c.dnf && R.onRoad(c)) { const i = Math.floor(R.at(c)); assert(!T.gap[i] && !T.hold[i]); } }
    assert(R.done); assert(R.cars.filter((c) => !c.dnf).length >= 14); assert(R.cars.some((c) => c.tele.jumps >= 3));
    for (const c of R.cars) if (!c.dnf) assert.equal(c.swapN, 2);
    return R.order.map((c) => c.id).join();
  };
  assert.equal(run(), run());
});

// Lagos: the game's own Lagoon City Circuit, larger and raised
const G = skyTrack(LAGOS), [GB, GA] = G.legs, deg = 180 / Math.PI;
ok('Lagos: not in the calendar, about 5.8 miles, and all three loops close without a step', () => {
  assert(!VENUES.some((v) => v.id === LAGOS.id)); assert(Math.abs(G.N / 1609 - 5.8) < 0.2);
  for (const L of G.legs) for (let i = 0; i < L.N; i++) { const j = (i + 1) % L.N; assert(Math.hypot(L.x[j] - L.x[i], L.y[j] - L.y[i], L.z[j] - L.z[i]) < 1.2, `at ${i}`); }
});
ok('Lagos: no slope over ten degrees, no edge under the pavement, a level start, one jump and one upside-down stretch', () => {
  let gaps = 0, overs = 0;
  for (let i = 0; i < G.N; i++) {
    const h = (i + G.N - 1) % G.N; assert(Math.abs(Math.asin(G.fy[i])) * deg < 10, `slope at ${i}`); assert(G.y[i] - Math.abs(G.wy[i]) * 11 > -0.1, `edge at ${i}`);
    if (G.gap[i] && !G.gap[h]) gaps++; if (G.uy[i] < -0.9 && G.uy[h] >= -0.9) overs++;
  }
  assert.deepEqual([gaps, overs], [1, 1]); for (let s = -300; s < 200; s++) assert(G.uy[(s + G.N) % G.N] > 0.99, `at ${s}`);
});
ok('Lagos: the boats are level and far from the shore, and the aircraft keep well above or below the road', () => {
  for (let i = 0; i < GB.N; i++) { assert(Math.abs(GB.y[i] - GB.y[0]) < 0.01); assert(G.land(GB.x[i], GB.z[i]) < -100, `boat at ${i}`); }
  for (let i = 0; i < GA.N; i += 4) for (let j = 0; j < G.N; j += 4) if (Math.hypot(GA.x[i] - G.x[j], GA.z[i] - G.z[j]) < 30) assert(Math.abs(GA.y[i] - G.y[j]) > 25, `aircraft at ${i}, road at ${j}`);
});
ok('Lagos: a short race finishes, with two changes each', () => {
  const R = setupRace({ venue: LAGOS, seed: 42, team: DEFAULT_TEAM, laps: 7, car: 'hypercar' }).make(); R.start();
  let k = 0; while (!R.done && k++ < 20 * 1300) { R.step(); for (const c of R.cars) if (c.dnf && R.onRoad(c)) { const i = Math.floor(R.at(c)); assert(!G.gap[i] && !G.hold[i]); } }
  assert(R.done); assert(R.cars.filter((c) => !c.dnf).length >= 14); assert(R.cars.some((c) => c.tele.jumps >= 3)); for (const c of R.cars) if (!c.dnf) assert.equal(c.swapN, 2);
});
ok('every machine starts with a full battery and no boost left over, and nobody boxes before the car', () => {
  const R = setupRace({ venue: LAGOS, seed: 7, team: DEFAULT_TEAM, laps: 7, car: 'hypercar' }).make(), c = R.byId.get('you-0'); R.start();
  const seen = []; let was = 0, low = 1, k = 0;
  while (!c.landed && !c.dnf && k++ < 20 * 900) {
    if (k % 100 === 0) { R.command('you-0', { boost: 12 }); if (!R.onRoad(c)) { assert.equal(R.command('you-0', { box: 'S' }), false); assert(!c.pitReq); } }
    R.step(); low = Math.min(low, c.ers); if (was > 0 && !(c.swapT > 0)) seen.push([low, c.ers]); if (!(c.swapT > 0) && was > 0) low = 1; was = c.swapT;
  }
  assert.equal(seen.length, 2); for (const [before, after] of seen) assert(before < 0.6 && after > 0.97, `${before} ${after}`);
});
ok('races on the water, in the air or on the road alone: nobody changes machines, only cars pit, and the short ones take 5 to 11 minutes', () => {
  for (const venue of [SKY, LAGOS]) for (const [part, laps] of [[0, 14], [1, 14], [2, 7]]) {
    const R = setupRace({ venue, seed: 5, team: DEFAULT_TEAM, laps, part, car: 'hypercar' }).make(); R.start();
    let k = 0; while (!R.done && k++ < 20 * 1000) { R.step(); if (k % 50 === 0) for (const c of R.cars) assert.equal(R.legOf(c), part); }
    assert(R.done && R.flagT > 300 && R.flagT < 660, `${venue.city} ${part}: ${R.flagT}`); assert(R.cars.filter((c) => c.finished).length >= 14);
    assert.equal(R.laps, [2, 4, 4][part]); assert.equal(R.cars.some((c) => c.stops), part === 2); assert(R.cars.every((c) => !c.penalty || part === 2));
  }
});
console.log(`sky: ${n} checks passed`);
