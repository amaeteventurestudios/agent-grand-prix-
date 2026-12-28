// Lagos round the raised road: the lagoon to the north with a cable-stayed bridge and the long causeway, towers along
// the marina and on the far shore, a low colourful town inland, palms, and yellow buses in the streets.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, hashString } from '../rng.js';
import { vcolor } from '../world.js';
import { Boats, Clouds, treeGeo } from '../nature.js';
import { Bridge, Flags, spireTower } from '../landmarks.js';
import { SkyWorld, col, LAND } from './skyworld.js';
import { sampleSky, WATER_Y } from './skytrack.js';
import { Water } from './water.js';
import { SHORE, FAR } from './lagos.js';

const BLOCK = 110, STREET = 7.3;                                 // the ground's pattern: a street every BLOCK metres, its middle this far in
const UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), o = {};

export class LagosWorld extends SkyWorld {
  buildWater() {
    this.waterKind = 'lagoon'; this.land = this.T.land;
    const A = this.T.legs[1], end = (s) => { const i = (s + A.N) % A.N; return [A.x[i], A.z[i]]; };
    this.water = new Water(this.scene, { y: WATER_Y, z0: FAR - 30, z1: SHORE + 30, pier: [...end(-30), ...end(150)], sun: this.sunDir, pal: this.look, lite: this.lite });
    this.waterMat = this.water.mat;
  }

  buildGround() {
    const W0 = this.center.x - 4500, W1 = this.center.x + 4500, tile = this.blocks('#cdbfa6', '#a9b878'), land = (...a) => this.bank(W0, W1, ...a), g = [];
    land(SHORE, SHORE + 24, null, '#dccba8'); land(SHORE + 24, 4200, tile, '#ffffff'); land(FAR - 60, FAR, null, '#e6d5ae'); land(-4200, FAR - 60, tile, '#f3ffe0');
    for (const z of [SHORE, FAR]) g.push(vcolor(new THREE.BoxGeometry(W1 - W0, 12, 1.4).translate((W0 + W1) / 2, -6.4, z), col('#cbb899')), vcolor(new THREE.BoxGeometry(W1 - W0, 0.6, 2.4).translate((W0 + W1) / 2, -0.1, z), col('#f1e4c8')));
    this.footing(g);
  }

  buildScenery(r) {
    this.cityAngle = Math.PI / 2; this.glass = ['#3f8f9a', '#d9973a'];
    this.buildKitCity(() => true);
    // the bridges stand clear of the boats' course, one past each end of it
    const lite = this.lite, B = this.T.legs[0], x0 = Math.min(...B.x), x1 = Math.max(...B.x);
    this.landmarks = [
      new Bridge(this, [x0 - 330, SHORE + 60], [x0 - 330, FAR - 60], { y: 30, w: 20, every: 44, cable: { at: 0.5, h: 120 }, cars: lite ? 14 : 34 }),
      new Bridge(this, [x1 + 300, SHORE + 60], [x1 + 620, FAR - 60], { y: 12, w: 24, every: 28, cars: lite ? 20 : 50 }),
    ];
    for (const [x, z, h, w] of [[-150, FAR - 170, 270, 40], [330, FAR - 240, 210, 36], [-620, FAR - 220, 190, 34]]) spireTower(this, x, z, { h, w });
    // green, white and green along the start straight
    const flags = [], T = this.T, lat = T.half + 9;
    for (let s = 330; s < 640; s += 40) for (const sd of [1, -1]) { sampleSky(T, s, sd * lat, o); flags.push([o.x, 0, o.z, -Math.atan2(o.tz, o.tx)]); }
    this.landmarks.push(new Flags(this, flags, ['#008751', '#ffffff', '#008751']));

    // palms along both shores, round the tower and in the squares
    const spots = [], open = (x, z, d) => this.dist(x, z) > d && !this.kept(x, z) && !this.pillars.some(([a, b]) => Math.hypot(a - x, b - z) < 7);
    for (let x = -2300; x < 2500; x += lite ? 26 : 14) {
      const z = SHORE + 10; if (open(x, z, 16)) spots.push([x + r.range(-3, 3), z + r.range(-3, 3), r.range(0.9, 1.5)]);
      if (r() < 0.7) spots.push([x + r.range(-6, 6), FAR - r.range(12, 50), r.range(1, 1.7)]);
    }
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; spots.push([this.spiral[0] + Math.cos(a) * 49, this.spiral[1] + Math.sin(a) * 49, 1.1]); }
    for (let i = -14; i < 19; i++) for (let j = 0; j < 17; j++) if (r() < (lite ? 0.25 : 0.6)) { const x = i * BLOCK + r.range(34, 44), z = j * BLOCK - r.range(34, 44); if (open(x, z, 18) && !(z < 60 && x > -500 && x < 320)) spots.push([x, z, r.range(0.9, 1.4)]); }
    const palms = new THREE.InstancedMesh(treeGeo('palm', !lite, 5), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), spots.length), c = new THREE.Color();
    spots.forEach(([x, z, s], i) => { Q.setFromAxisAngle(UP, i); palms.setMatrixAt(i, M.compose(P.set(x, LAND, z), Q, S.setScalar(s))); palms.setColorAt(i, c.setHSL(0, 0, r.range(0.82, 1.12))); });
    palms.castShadow = !lite; this.scene.add(palms);
    this.landmarks.push(new Buses(this, r));
    this.buildNature(r);
  }

  buildNature(r) {
    const A = this.T.legs[1], ok = (x, z) => this.land(x, z) < -30 && this.dist(x, z) > 62 && this.course(x, z) > 60 && Math.hypot(x - A.x[60], z - A.z[60]) > 260 && Math.hypot(x - this.spiral[0], z - this.spiral[1]) > 90;
    const spots = [], n = this.lite ? 16 : 34; let guard = 0;
    while (spots.length < n && guard++ < 4000) { const x = r.range(-1800, 2000), z = r.range(FAR, SHORE); if (ok(x, z) && !spots.some((q) => Math.hypot(q[0] - x, q[1] - z) < 45)) spots.push([x, z, r() * 6.28, spots.length % 4 ? 0 : 1]); }
    this.boats = new Boats(spots, this.lite, ok); this.boats.group.position.y = WATER_Y + 0.75; this.scene.add(this.boats.group);
    this.clouds = new Clouds(this.center.x, this.center.z, this.lite ? 7 : 13, 91, '#ffe6cf', this.lite); this.clouds.group.position.y = 130; this.scene.add(this.clouds.group);
  }

  // towers near the marina, and a town of low painted houses behind them, thinner away from the course
  placeCity(D) {
    const r = rng(hashString('sky-lagos')), lite = this.lite, { out, put } = this.plots(r), of = (k) => D.filter((d) => d.size === k);
    const tall = of('tall'), mid = of('mid').length ? of('mid') : D, low = of('low').length ? of('low') : mid, pick = (l) => l[Math.floor(r() * l.length)];
    const town = ['#f3d9a4', '#e9b872', '#d98a5b', '#c9684a', '#fbf1dc', '#f7e7c6', '#8fc9b4', '#86b9d9', '#f2c14e', '#e7a08a'], glass = ['#dfe9ec', '#f4efe4', '#bcd6da', '#e8d3a6'];
    const st = D.find((d) => d.name === 'stepped_tower') || tall[0] || D[0]; put(this.spiral[0], this.spiral[1], st, st.h * 1.3, '#8fd6b8', true);
    const near = []; for (const L of this.T.legs.slice(1)) for (let i = 0; i < L.N; i += 60) near.push([L.x[i], L.z[i]]);
    for (let j = 0; j < (lite ? 18 : 21); j++) for (let i = -21; i < 22; i++) {
      const x = i * BLOCK + 62, z = j * BLOCK - 48; if (this.land(x, z) < 46 || (z < 40 && x > -520 && x < 320)) continue;
      let d2 = 1e12; for (const [a, b] of near) d2 = Math.min(d2, (a - x) ** 2 + (b - z) ** 2);
      const away = Math.sqrt(d2); if (away > (lite ? 260 : 420) && r() < (lite ? 0.85 : 0.6)) continue;
      if (tall.length && r() < (z < 420 ? 0.42 : 0.12)) { const d = pick(tall); if (put(x + r.range(-8, 8), z + r.range(-8, 8), d, d.h * r.range(d.s[0], 1), pick(glass))) continue; }
      for (const [a, b] of [[-24, -22], [24, 22], [24, -22]]) { const d = pick(r() < 0.45 ? mid : low); if (!put(x + a, z + b, d, d.h * r.range(d.s[0], 1), pick(town))) { const q = pick(low); put(x + a, z + b, q, q.h * q.s[0], pick(town)); } }
    }
    // the far shore: towers in the middle, houses either side
    for (let i = 0; i < (lite ? 30 : 64); i++) { const x = -2100 + i * (lite ? 140 : 66) + r.range(-20, 20), mids = Math.abs(x) < 900; const d = tall.length && r() < (mids ? 0.6 : 0.12) ? pick(tall) : pick(mid); put(x, FAR - r.range(90, 360), d, d.h * r.range(d.s[0], mids ? d.s[1] : 1), pick(r() < 0.5 ? glass : town), true); }
    // no two may stand in the same place
    const half = (q) => { const w = q.d.w * q.sxz / 2, d = q.d.d * q.sxz / 2; return q.rot ? [d, w] : [w, d]; }, keep = [];
    for (const q of out) { const [w, d] = half(q); if (!keep.some((p) => { const [a, b] = half(p); return Math.abs(p.x - q.x) < a + w + 2 && Math.abs(p.z - q.z) < b + d + 2; })) keep.push(q); }
    for (const q of keep) q.lod = q.near < (lite ? 70 : 170) ? 0 : 1;
    return keep;
  }
}

// yellow minibuses with two black stripes, up and down the streets between the pillars
class Buses {
  constructor(world, r) {
    const T = world.T, lite = world.lite, runs = [], blocked = (x, z) => world.land(x, z) < 20 || world.pillars.some(([a, b]) => Math.hypot(a - x, b - z) < 9) || (z < 60 && x > -520 && x < 330) || this.low.some(([a, b]) => Math.hypot(a - x, b - z) < 22);
    this.low = []; for (let i = 0; i < T.N; i += 8) if (T.y[i] < 9) this.low.push([T.x[i], T.z[i]]);
    // the open stretches of each street, long enough to be worth driving
    const line = (at) => { let a = null; for (let t = -1500; t <= 2100; t += 6) { const [x, z] = at(t), no = blocked(x, z) || t > 2090; if (!no && a === null) a = t; if (no && a !== null) { if (t - a > 260) runs.push({ at, a, b: t - 6 }); a = null; } } };
    for (let i = -12; i < 17; i++) for (const l of [-3, 3]) line((t) => [i * BLOCK + STREET + l, t, 0]);
    for (let j = 1; j < 17; j++) for (const l of [-3, 3]) line((t) => [t, j * BLOCK + 8 - 0.7 + l, 1]);
    const n = Math.min(lite ? 40 : 130, runs.length * 2), box = (w, h, d, x, y, z, c) => vcolor(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col(c));
    const g = mergeGeometries([box(4.6, 1.7, 1.9, 0, 1.25, 0, '#f6b81a'), box(4.64, 0.14, 1.94, 0, 0.95, 0, '#17181b'), box(4.64, 0.14, 1.94, 0, 1.22, 0, '#17181b'), box(3.9, 0.5, 1.96, 0.1, 1.68, 0, '#2a323d'), box(4.2, 0.4, 1.7, 0, 0.3, 0, '#17181b')]);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), n); this.mesh.frustumCulled = false;
    this.list = Array.from({ length: n }, () => { const q = runs[Math.floor(r() * runs.length)]; return { q, t: r.range(q.a, q.b), v: r.range(7, 12) * (r() < 0.5 ? -1 : 1) }; });
    world.scene.add(this.mesh); this.update(0);
  }
  update(dt) {
    this.list.forEach((b, i) => {
      b.t += b.v * dt; if (b.t > b.q.b) b.t = b.q.a; if (b.t < b.q.a) b.t = b.q.b;
      const [x, z, along] = b.q.at(b.t); Q.setFromAxisAngle(UP, along ? (b.v > 0 ? 0 : Math.PI) : (b.v > 0 ? -Math.PI / 2 : Math.PI / 2));
      M.compose(P.set(x, LAND, z), Q, S.setScalar(1.1)); this.mesh.setMatrixAt(i, M);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
