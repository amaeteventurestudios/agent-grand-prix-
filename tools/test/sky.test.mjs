// The raised 2091 track: the shape keeps to its rules, and a full race runs on it with every special piece used.
import assert from 'node:assert';
import { skyTrack } from '../../js/sky/skytrack.js';
import { SKY } from '../../js/sky/venue.js';
import { VENUES } from '../../js/data.js';
import { setupRace, DEFAULT_TEAM } from '../../js/game.js';
import { KICKS } from '../../js/sim.js';
import { Stops, STOPS, phases, touch, CAR, BOAT, PLANE } from '../../js/sky/stops.js';
import { BOATS } from '../../js/sky/venue.js';

const T = skyTrack(SKY), N = T.N, FT = 0.3048;
let n = 0; const ok = (t, f) => { f(); n++; console.log('  ok', t); };
ok('it is not in the calendar', () => assert(!VENUES.some((v) => v.id === SKY.id)));
ok('about seven and a half miles, 600 feet at the top', () => {
  assert(Math.abs(N / 1609 - 7.5) < 0.3); const top = Math.max(...T.y) - Math.min(...T.y);
  assert(top <= 630 * FT && top > 520 * FT, `top ${top}`);
});
ok('the lap closes, without a step', () => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; assert(Math.hypot(T.x[j] - T.x[i], T.y[j] - T.y[i], T.z[j] - T.z[i]) < 1.2, `at ${i}`); } });
ok('no slope over ten degrees', () => { for (let i = 0; i < N; i++) assert(Math.abs(Math.asin(T.fy[i])) < 10 * Math.PI / 180, `at ${i}`); });
ok('the start straight is level at height 0', () => { for (let s = -300; s < 200; s++) { const i = (s + N) % N; assert(Math.abs(T.y[i]) < 0.6 && T.uy[i] > 0.99, `at ${s}`); } });
ok('one jump under 900 feet, one upside-down stretch', () => {
  const runs = (f) => { let c = 0, m = 0, len = 0; for (let i = 0; i < N; i++) { if (f(i)) { if (!len) c++; m = Math.max(m, ++len); } else len = 0; } return [c, m]; };
  const [g, gl] = runs((i) => T.gap[i]), [u, ul] = runs((i) => T.uy[i] < -0.9);
  assert.deepEqual([g, u], [1, 1]); assert(gl <= 900 * FT); assert(ul / T.v[Math.round(T.marks.over[0])] < 10);
});
ok('a lower topFeet lowers the whole lap', () => assert(Math.max(...skyTrack({ ...SKY, topFeet: 300 }).y) < 310 * FT));
ok('a lap goes car, boat, aircraft, car, and nothing jumps out of place', () => {
  const R = new Stops(T);
  for (let i = 0; i < 20; i++) {
    const seq = []; let a = null;
    for (let d = N; d < 2 * N; d++) {
      const p = R.pose(i, d, 2), m = p.main;
      if (!seq.length || seq[seq.length - 1] !== m.kind) seq.push(m.kind);
      if (a && a.kind === m.kind) assert(Math.hypot(m.s - a.s - 1, m.lat - a.lat, m.lift - a.lift) < 1.2, `car ${i} at ${d - N}`);
      a = m;
      for (const o of [m, ...p.others]) { const s = Math.floor(((o.s % N) + N) % N); assert(o.kind !== CAR || T.deck[s] || T.gap[s], `a car with no road at ${s}`); }
      if (m.kind === PLANE && m.s % N > T.marks.pier2[1] + 90 && m.s % N < T.marks.pad[0] - 80) assert(m.lift >= 10, `an aircraft low at ${d - N}`);
    }
    assert.deepEqual(seq, [CAR, BOAT, PLANE, CAR]);
  }
});
ok('at a stop the driver is out before the walk, and in before the next machine leaves', () => STOPS.forEach((c, k) => {
  const s = Array.from({ length: 80 }, (_, j) => phases(k, j / 79 * c.sec, c.sec)), done = s.at(-1);
  assert(done.inB && done.run === 1 && done.into === 1); for (const p of s) assert(!(p.run > 0 && p.out < 1) && !(p.into > 0 && p.run < 1) && !(p.up > 0 && !p.inB));
}));
ok('no two parked machines touch, at any stop', () => {
  const R = new Stops(T);
  for (const [k, id] of ['out', 'up', 'land'].entries()) {
    const d = T.stops[id].s + N, all = []; for (let i = 0; i < 20; i++) { const p = R.pose(i, d, 0, null); for (const q of p.others) all.push([i, q]); }
    for (const [i, a] of all) for (const [j, b] of all) if (i < j && Math.abs(a.s - b.s) < 30) assert(!touch(a, b, b.s - a.s, 0.2), `stop ${k}: ${i} and ${j}`);
  }
});
ok('every team has a boat name for both drivers, no two alike', () => { const l = Object.values(BOATS).flat(); assert.equal(l.length, 20); assert.equal(new Set(l).size, 20); });
ok('boost kicks follow 20, 10, 5, 16, 8, 4, 2, 1', () => assert.deepEqual(KICKS, [20, 10, 5, 16, 8, 4, 2, 1]));
ok('a four-lap race finishes, the same way twice, and nobody stops in the air', () => {
  const run = () => {
    const R = setupRace({ venue: SKY, seed: 42, team: DEFAULT_TEAM, laps: 4, car: 'hypercar' }).make(); R.start();
    let k = 0; while (!R.done && k++ < 20 * 900) { R.step(); if (k === 1200) R.command('you-0', { boost: 8 }); for (const c of R.cars) if (c.dnf) { const i = Math.floor(((c.dist % N) + N) % N); assert(!T.gap[i] && !T.hold[i]); } }
    assert(R.done); assert(R.cars.filter((c) => !c.dnf).length >= 14); assert(R.cars.some((c) => c.tele.jumps >= 3)); assert(R.order[0].swapN >= 12 && R.order[0].swapN <= 14, `changes ${R.order[0].swapN}`);
    return R.order.map((c) => c.id).join();
  };
  assert.equal(run(), run());
});
console.log(`sky: ${n} checks passed`);
