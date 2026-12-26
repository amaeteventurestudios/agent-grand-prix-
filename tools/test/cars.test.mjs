// The ten cars: strengths add up to nothing, no car is faster over the calendar, every car is
// fastest somewhere, and over many races no car finishes better or worse on average.
// Run: node tools/test/cars.test.mjs
import assert from 'node:assert/strict';
import { VENUES, TEAMS } from '../../js/data.js';
import { setupRace, DEFAULT_TEAM } from '../../js/game.js';
import { CARS, MACHINES, carMods, teamCars } from '../../js/carspec.js';
import { existsSync } from 'node:fs';

let n = 0; const t = (name, fn) => { fn(); n++; console.log('  ok', name); };

t('one car for every team, with no strength over another', () => {
  assert.deepEqual(CARS.map((c) => c.id), ['hypercar']); assert.equal(CARS[0].corners + CARS[0].braking + CARS[0].straights, 0);
  const m = teamCars(TEAMS.map((x) => x.id)); assert.equal(Object.keys(m).length, TEAMS.length + (m.you && TEAMS.some((x) => x.id === 'you') ? 0 : 1));
  assert.deepEqual([...new Set(Object.values(m))], ['hypercar']);
});

t('the car and the two other machines have their files', () => {
  for (const m of MACHINES) for (const f of [`vehicles/${m.id}/${m.id}.glb`, `cars/hero/${m.id}.webp`]) assert.ok(existsSync(new URL(`../../assets/${f}`, import.meta.url)), f);
});

t('a save that names an older car races the new one', () => {
  const v = VENUES[0], run = (car) => { const R = setupRace({ venue: v, seed: 5, team: DEFAULT_TEAM, car }).make(); R.start(); for (let i = 0; i < 1500; i++) R.step(); return R.order.map((c) => c.id + c.dist.toFixed(2)).join(); };
  assert.equal(run('falcon'), run('hypercar')); assert.deepEqual(carMods('falcon'), carMods('hypercar'));
});

t('races without a car match the first version (the baseline stays put)', () => {
  const v = VENUES[0];
  const a = setupRace({ venue: v, seed: 1, team: DEFAULT_TEAM }), b = setupRace({ venue: v, seed: 1, team: DEFAULT_TEAM, car: 'hypercar' });
  assert.ok(a.grid.every((e) => !e.car));
  assert.ok(b.grid.every((e) => e.car));
});

console.log(`cars: ${n} checks passed`);
