// The world of the raised track: the same World as every other venue (pits, stands, tags, weather, cameras'
// contract), with its own road, pillars, river, city and cars. The start straight is level and at height 0,
// so everything the game builds round it (pit lane, garages, grandstand, ceremony) works unchanged.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp, hashString } from '../rng.js';
import { World, CAR_SCALE, vcolor, ribbon } from '../world.js';
import { Fleet, loadCar } from '../cars.js';
import { Stands } from '../env.js';
import { treeGeo, Boats, Clouds } from '../nature.js';
import { sampleSky, WATER_Y, NEAR_SHORE, YARD_OFF, PITCH, ROWS } from './skytrack.js';
import { rowOf } from './route.js';
import { Water, spray } from './water.js';
import { layer, Stops, STOPS, FLOAT, PADS, CAR, BOAT, PLANE, merge } from './stops.js';
import { Racers } from './racers.js';
import { buildStops } from './docks.js';
import { Air, Sparks, Rings, jets } from './effects.js';
import { boatNames } from './names.js';

export const col = (h) => new THREE.Color(h);
export const LAND = -0.6;
const SHORE = 50, FAR_SHORE = 950, WATER = WATER_Y;   // the river lies between the two z values
const EAST = 300;                                                 // past here the near bank steps back to NEAR_SHORE
const HOOP = 14, HOOP_UP = 4;                                    // the rings round the walls and the upside-down part
// one bright colour for each step of height, in the order the lap meets them
const LEVELS = ['#ffb81c', '#e6377a', '#ff7a2f', '#12b3a6', '#7a4be0', '#2f7bf2', '#f2542d', '#1fae6b', '#ffb81c'];
const CREAM = '#efe6d6', ROAD = '#43474f', CONCRETE = '#d3d0c8', STEEL = '#c3c9cf';
// the three machines, in the order of js/sky/stops.js, and where a driver's camera sits on each
const MACHINES = ['hypercar', 'skiff', 'swift'], EYES = [[1.35, 1.42], [1.9, 1.75], [0.45, 1.9]];
const BOAT_SCALE = 1.15, SCALES = [CAR_SCALE, BOAT_SCALE, 1.1];
const o = {}, o2 = {};
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Qy = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);

export const LOOK = { top: '#3b78c9', hor: '#ffdcae', fog: '#f2d2ae', sun: '#ffdca8', sunI: 3.1, hemi: 1.45, sky: '#dbe6ff', gnd: '#e3c6a6', elev: 17, lamps: true };

function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowTexture = () => canvasTexture(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(255,246,220,.95)'); g.addColorStop(0.22, 'rgba(255,226,170,.42)'); g.addColorStop(1, 'rgba(255,200,130,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });

const o3 = {};
// where the driver sits in each machine, and the edge they climb over: ahead, up, and out to the side (its own metres)
const SEATS = [[0.3, 0.5, 0], [-0.25, 0.85, 0], [-0.95, 1.12, 0]], RIMS = [[0.35, 0.98, 0.62], [-0.1, 1.42, 0.6], [-0.55, 1.62, 0.55]];
// a place beside and above the line, on the level whatever the road does there: where the aircraft fly
function level(T, s, lat, out, lift) {
  sampleSky(T, s, 0, out); const h = Math.hypot(out.fx, out.fz) || 1;
  out.wx = -out.fz / h; out.wy = 0; out.wz = out.fx / h; out.ux = -out.fy * out.fx / h; out.uy = h; out.uz = -out.fy * out.fz / h;
  out.x += out.wx * lat; out.z += out.wz * lat; out.y += lift; return out;
}

export class SkyWorld extends World {
  // (World's constructor calls these, in this order)
  buildDistance() {
    super.buildDistance();
    // the ways to keep clear of: the road, the aircraft's way, the landing platform; and the boats' course on the water
    const [B, A, T] = this.T.legs, w = this.ways = []; for (let i = 0; i < T.N; i += 6) w.push([T.x[i], T.z[i], T.y[i] - 9, 15]);
    for (let i = 0; i < A.N; i += 6) w.push([A.x[i], A.z[i], A.y[i] - 3, 25]);
    for (let s = -50; s < 400; s += 6) { sampleSky(T, T.yard + s, YARD_OFF * (1 - merge(s)), o); w.push([o.x, o.z, o.y - 9, 30]); }
    this.course = (x, z) => { let d = 1e9; for (let i = 0; i < B.N; i += 6) d = Math.min(d, (B.x[i] - x) ** 2 + (B.z[i] - z) ** 2); return Math.sqrt(d); };
    this.center.y = 60;
    const P = this.pal = this.look = this.venue.look || LOOK;
    this.hemi.color.set(P.sky); this.hemi.groundColor.set(P.gnd); this.sun.color.set(P.sun);
    this.fogBase = [P.fog, 900, 4300];
    // the sun sits low where the jump is heading (Detroit's heads along +x): every lap flies into it
    const az = this.venue.sunAz ?? 0.3, el = P.elev * Math.PI / 180;
    this.sunDir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    this.sun.position.copy(this.sunDir).multiplyScalar(1000);
    // a finer sky, so the light round the sun is smooth
    const g = new THREE.SphereGeometry(4000, 48, 32); this.skyCols = new Float32Array(g.attributes.position.count * 3);
    g.setAttribute('color', new THREE.BufferAttribute(this.skyCols, 3)); this.sky.geometry.dispose(); this.sky.geometry = this.skyGeo = g;
    this.sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0.9 }));
    this.sunGlow.scale.setScalar(1500); this.sunGlow.position.copy(this.sunDir).multiplyScalar(3700); this.scene.add(this.sunGlow);
  }

  setWeather(rain, wet) {
    super.setWeather(rain, wet);
    const p = this.skyGeo.attributes.position, warm = col('#ffb469'), k = 1 - clamp(rain * 1.1, 0, 0.9), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const d = (p.getX(i) * this.sunDir.x + p.getY(i) * this.sunDir.y + p.getZ(i) * this.sunDir.z) / 4000;
      if (d < 0.3) continue;
      c.fromArray(this.skyCols, i * 3).lerp(warm, Math.pow((d - 0.3) / 0.7, 2.2) * 0.75 * k); c.toArray(this.skyCols, i * 3);
    }
    if (this.sunGlow) this.sunGlow.material.opacity = 0.9 * k;
    if (this.water?.u) this.water.u.uGrey.value = clamp(rain * 1.1, 0, 0.8);
  }

  buildWater() {
    this.waterKind = 'river';
    this.land = this.T.land;
    const A = this.T.legs[1], end = (s) => { const i = (s + A.N) % A.N; return [A.x[i], A.z[i]]; };
    this.water = new Water(this.scene, { y: WATER, z0: NEAR_SHORE - 30, z1: FAR_SHORE + 30, pier: [...end(-30), ...end(150)], sun: this.sunDir, pal: this.look, lite: this.lite });
    this.waterMat = this.water.mat;
  }

  height(x, z) { return this.land(x, z) > 0 ? LAND : -12; }

  // The land on both banks: city blocks and streets drawn on one tile, a stone quay along the river
  buildGround() {
    const W0 = this.center.x - 4500, W1 = this.center.x + 4500, tile = this.blocks(), land = (...a) => this.bank(W0, W1, ...a);
    land(-3200, NEAR_SHORE - 26, tile, '#ffffff'); land(NEAR_SHORE - 26, NEAR_SHORE, tile, '#ffffff', W0, EAST); land(NEAR_SHORE - 26, NEAR_SHORE, null, '#d8cbb4', EAST, W1);
    land(NEAR_SHORE, SHORE - 26, tile, '#ffffff', W0, EAST); land(SHORE - 26, SHORE, null, '#d8cbb4', W0, EAST);
    land(FAR_SHORE, FAR_SHORE + 60, null, '#cfd8a8'); land(FAR_SHORE + 60, 4000, tile, '#f3ffe0');
    const g = [];
    const box = (x, y, z, w, h, d, c) => g.push(vcolor(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col(c)));
    const quay = (x0, x1, z0, z1) => {   // a stone wall along the water, with a pale cap
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
      box(x, -6.4, z, w || 1.4, 12, d || 1.4, '#cbb899'); box(x, -0.1, z, w || 2.4, 0.6, d || 2.4, '#f1e4c8');
    };
    quay(W0, EAST, SHORE, SHORE); quay(EAST, EAST, NEAR_SHORE, -13); quay(EAST, EAST, 13, SHORE); box(EAST, -6.9, 0, 1.4, 12, 26, '#cbb899');      // (the road goes out over the wall there)
    this.footing(g);
  }
  // the pattern of streets and blocks on the ground, one block to a tile
  blocks(base = '#c9c1b2', green = '#b9c29a') {
    return canvasTexture(256, 256, (x) => {
      x.fillStyle = base; x.fillRect(0, 0, 256, 256);
      x.fillStyle = green; x.fillRect(60, 60, 60, 60); x.fillRect(150, 150, 50, 50);
      x.fillStyle = '#5d626c'; x.fillRect(0, 0, 34, 256); x.fillRect(0, 0, 256, 34);
      x.fillStyle = '#e9e4d8'; x.fillRect(34, 34, 222, 6); x.fillRect(34, 34, 6, 222); x.fillRect(250, 34, 6, 222); x.fillRect(34, 250, 222, 6);
      x.fillStyle = '#f2d98a'; for (let i = 40; i < 256; i += 24) { x.fillRect(16, i, 2, 13); x.fillRect(i, 16, 13, 2); }
    });
  }
  // a stretch of flat land between two z values
  bank(W0, W1, z0, z1, map, c, x0 = W0, x1 = W1) {
    const B = 110, g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, LAND - 0.05, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / B, -p.getZ(i) / B);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, color: c })); m.receiveShadow = true; this.scene.add(m);
  }
  footing(g) {
    const box = (x, y, z, w, h, d, c) => g.push(vcolor(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col(c)));
    // the level ground the start straight, the pits and the grandstand stand on
    box(-90, -0.36, -40, 778, 0.6, 176, '#d6cfc2');
    // an island for the tower the road winds round
    const T = this.T.legs[1], [a, b] = T.marks.climb;
    this.spiral = [0, 0]; let n = 0; for (let s = Math.round(a) + 150; s < b - 150; s += 5) { this.spiral[0] += T.x[s % T.N]; this.spiral[1] += T.z[s % T.N]; n++; } this.spiral = this.spiral.map((q) => q / n);
    const isle = new THREE.CylinderGeometry(62, 66, 12, 40).translate(this.spiral[0], -6, this.spiral[1]); g.push(vcolor(isle.toNonIndexed(), col('#d8cbb4')));
    const lawn = new THREE.CylinderGeometry(58, 58, 0.5, 40).translate(this.spiral[0], 0.1, this.spiral[1]); g.push(vcolor(lawn.toNonIndexed(), col('#7fae55')));
    const m = new THREE.Mesh(mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q))), new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true;
    this.scene.add(m);
  }

  // how much wider a platform is, s metres past its first row: it has bays down each side
  bay(c, s) { const L = PITCH * (ROWS - 1), k = Math.min(clamp((s + 52) / 26, 0, 1), clamp((L + 52 - s) / 26, 0, 1)); return k * k * (3 - 2 * k) * (c.width - this.T.half - 1.2); }

  // sweep a cross-section [[lat, lift], ...] along the road, whichever way up it is; colour(j, s) or a list
  sweep(prof, color, { step = this.lite ? 6 : 4, on = () => true, s0 = 0, s1 = this.T.L, T = this.T, bay = null, shift = null } = {}) {
    const pos = [], cols = [], idx = [], white = col('#fff');
    for (let j = 0; j < prof.length - 1; j++) {
      let run = 0;
      for (let s = s0; s <= s1 + 1e-6; s += typeof step === 'function' ? step(s) : step) {
        if (!on(s)) { run = 0; continue; }
        const b = pos.length / 3;
        const w = bay ? bay(s) : 0, at = (q) => { const l = Math.abs(q[0]) > T.half - 0.8 ? q[0] + Math.sign(q[0]) * w : q[0]; return sampleSky(T, s, shift ? shift(s, l) : l, o, q[1]); };
        at(prof[j]); pos.push(o.x, o.y, o.z);
        at(prof[j + 1]); pos.push(o.x, o.y, o.z);
        const c = (typeof color === 'function' ? color(j, s) : color[j]) || white; cols.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (run++) idx.push(b - 2, b, b - 1, b - 1, b, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  buildTrack() {
    const T = this.T, L = T.L, h = T.half, P = T.pit, W = h + 1.2;
    this.runoff = 1.2;
    const at = (s) => ((Math.floor(s) % L) + L) % L, solid = (s) => T.deck[at(s)] === 1;
    const lev = LEVELS.map(col), white = col('#f7f5ee'), road = col(ROAD), cream = col(CREAM), shade = col('#cfc3b0'), dark = road.clone().multiplyScalar(0.88), hot = col('#ff5a1f');
    const lc = (s) => lev[T.level[at(s)]];
    const [lip, touch] = [T.marks.lip, T.marks.touch];
    const slab = col('#6b727d'), slab2 = col('#737a86'), wet = (s) => this.land(T.x[at(s)], T.z[at(s)]) < 6;
    // the road: edge colour, white line, tarmac, a dashed middle
    const ramp = (s) => s > lip - 70 && s < lip, land = (s) => s > touch && s < touch + 60;
    const lat = [-W, -h + 0.35, -h + 0.75, -5.2, -4.5, -0.12, 0.12, 4.5, 5.2, h - 0.75, h - 0.35, W];
    // the dashes are their own pieces, so their ends are sharp
    const step = this.lite ? 6 : 4, six = (s) => Math.round(s / step) % 6, mid = [[-0.12, 0], [0.12, 0]];
    const dash = [this.sweep(mid, () => white, { on: (s) => solid(s) && six(s) <= 3 }), this.sweep(mid, () => road, { on: (s) => solid(s) && (six(s) >= 3 || six(s) === 0) })];
    // shorter pieces where the road twists, so that it is as smooth as the wheels expect
    const fine = (s) => (Math.abs(T.roll[at(s + step)] - T.roll[at(s)]) > 0.035 && Math.abs(T.roll[at(s + step)] - T.roll[at(s)]) < 1 ? step / 4 : step);
    const deck = [[lat.slice(0, 6), 0], [lat.slice(6), 6]].map(([l, j0]) => this.sweep(l.map((a) => [a, 0]), (q, s) => {
      const j = q + j0;
      if (j === 0 || j === 10) return lc(s);
      if (j === 1 || j === 9) return white;
      if (ramp(s) || land(s)) return Math.floor(s / 8) % 2 ? (ramp(s) ? hot : lc(s)) : white;
      return j === 4 || j === 6 ? dark : road;
    }, { on: solid, step: fine }));
    // the platform the aircraft leave from, on its pier, and the one they land on beside the road, with the ramp down to it
    const A = T.legs[1], [up, land0] = STOPS, Y = T.yard, side = Math.sign(YARD_OFF), mid0 = (s) => YARD_OFF * (1 - merge(s - Y));
    const over = (s, l) => { const q = mid0(s) + l; return side < 0 ? Math.min(q, -W + 0.02) : Math.max(q, W - 0.02); };      // never on top of the road beside it
    const pier = { T: A, bay: (s) => this.bay(up, s), s0: -50, s1: 174 }, plat = { bay: (s) => this.bay(land0, s - Y), shift: over, s0: Y - 48, s1: Y + 412 };
    const both = lat.slice(0, 6).concat(lat.slice(7)).map((a) => [a, 0]);
    const apron = this.sweep(both, (j, s) => (j === 0 || j === 9 ? lev[0] : Math.floor((s + 80) / 8) % 2 ? slab : slab2), pier);
    const joinRoad = this.sweep(both, (j, s) => (j === 0 || j === 9 ? lc(s) : j === 1 || j === 8 ? white : s < Y + 150 && Math.floor(s / 8) % 2 ? dark : road), plat);
    const surf = mergeGeometries([...deck, ...dash, apron, joinRoad]);
    this.trackMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 8, specular: '#202020', side: THREE.DoubleSide });
    const top = new THREE.Mesh(surf, this.trackMat); top.receiveShadow = true;
    // the walls each side (open along the pit lane), and the box girder that carries it all
    const pit = (s) => { const q = at(s), a = q > L / 2 ? q - L : q; return a > P.inS - 40 && a < P.outS + 40; };
    const joined = (s) => { const m = Math.abs(mid0(s)); return s > Y && s < Y + 420 && m > 0.4 && m < 2 * W + 0.9; };      // no wall where the ramp comes in
    const paved = (s) => s > Y - 9 && s < Y + 136;                                       // the docks and the platform have their own edges
    const bits = [];
    for (const sd of [1, -1]) bits.push(this.sweep([[sd * W, 0], [sd * W, 1.0], [sd * (W + 0.45), 1.0], [sd * (W + 0.45), -1.3]], (j) => (j === 1 ? white : cream), { on: (s) => solid(s) && !(sd === side && joined(s)) && !(sd === P.side && pit(s)) }));
    for (const sd of [1, -1]) {
      const wall = [[sd * W, 0], [sd * W, 1.0], [sd * (W + 0.45), 1.0], [sd * (W + 0.45), -1.3]], c = (j) => (j === 1 ? white : cream);
      bits.push(this.sweep(wall, c, { ...plat, on: (s) => !paved(s) && (sd === side || Math.abs(mid0(s)) > 2 * W + 0.9) }), this.sweep([[sd * W, 0], [sd * W, -1.3]], c, pier));
    }
    const girder = [[W + 0.45, -1.3], [4.4, -2.9], [-4.4, -2.9], [-W - 0.45, -1.3]], under = (j) => (j === 1 ? shade : cream);
    bits.push(this.sweep(girder, under, pier), this.sweep(girder, under, { ...plat, on: (s) => Math.abs(mid0(s)) > 2 * W + 1 }), this.sweep([[W, -1.3], [-W - 0.45, -1.3]], () => shade, { ...plat, on: (s) => Math.abs(mid0(s)) <= 2 * W + 5 }));
    const raised = (s) => solid(s) && (T.y[at(s)] > 1.5 || wet(s));
    bits.push(this.sweep([[W + 0.45, -1.3], [4.4, -2.9], [-4.4, -2.9], [-W - 0.45, -1.3]], under, { on: raised }));
    // the cut ends, wherever the road stops
    const ends = []; for (let i = 0; i < L; i++) if (T.deck[i] !== T.deck[(i + 1) % L]) ends.push(T.deck[i] ? i : i + 1);
    for (const [s, Q, m] of [...ends.map((s) => [s, T, 0]), [-50, A, 0], [174, A, 0], [Y - 48, T, YARD_OFF]]) {
      const X = W + 0.45, hot = Math.min(Math.abs(s - lip), Math.abs(s - touch)) < 4 ? col('#ff5a1f') : cream, prof = [[X, 0], [X, -1.3], [4.4, -2.9], [-4.4, -2.9], [-X, -1.3], [-X, 0]], pos = [], cols = [];
      const pt = (q) => { sampleSky(Q, s, m + q[0], o, q[1]); pos.push(o.x, o.y, o.z); cols.push(hot.r, hot.g, hot.b); };
      for (let i = 1; i < prof.length - 1; i++) { pt(prof[0]); pt(prof[i]); pt(prof[i + 1]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); bits.push(g);
    }
    const flat = bits.map((b) => (b.index ? b.toNonIndexed() : b));
    const body = new THREE.Mesh(mergeGeometries(flat), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    body.castShadow = true; body.receiveShadow = true;
    // a line of light along the inside of each wall
    const glow = [1, -1].map((sd) => this.sweep([[sd * (W - 0.03), 0.62], [sd * (W - 0.03), 0.86]], (j, s) => lc(s).clone().lerp(white, 0.45), { on: (s) => solid(s) && !(sd === side && joined(s)) && !(sd === P.side && pit(s)), step: 6 }));
    this.scene.add(top, body, new THREE.Mesh(mergeGeometries(glow), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));

    // start line and grid marks (level ground)
    const chk = [], sq = T.width;
    for (let row = 0; row < 3; row++) for (let q = 0; q < sq; q++) chk.push(ribbon(T, row, row + 1, -h + q, -h + q + 1, 0.03, () => ((row + q) % 2 ? white : col('#15171c')), 1));
    this.decoM = new THREE.Mesh(mergeGeometries(chk), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.decoM.receiveShadow = true; this.scene.add(this.decoM);

    this.buildGantry(); this.buildSupports(); this.buildCourse(); this.pads = buildStops(this);
  }

  buildGantry() {
    const T = this.T, h = T.half, g = new THREE.Group(), gold = new THREE.MeshLambertMaterial({ color: '#ffb81c' }), navy = new THREE.MeshLambertMaterial({ color: '#14305e' });
    const mk = (w, hh, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); q.position.set(x, y, z); q.castShadow = true; g.add(q); };
    mk(1, 10, 1, 0, 5, h + 2.4, gold); mk(1, 10, 1, 0, 5, -h - 2.4, gold); mk(1.4, 2.6, T.width + 6, 0, 9.4, 0, navy);
    const words = canvasTexture(1024, 128, (x) => { x.fillStyle = '#14305e'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#ffb81c'; x.font = '800 92px "Barlow Semi Condensed", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(this.venue.city.toUpperCase(), 512, 68); });
    for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.25), new THREE.MeshBasicMaterial({ map: words })); q.position.set(s * 0.72, 9.45, 0); q.rotation.y = s * Math.PI / 2; g.add(q); }
    this.lightsMat = [];
    for (let k = 0; k < 5; k++) { const m = new THREE.MeshBasicMaterial({ color: '#2a0c0c' }), l = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), m); l.position.set(-0.75, 7.5, (k - 2) * 1.4); l.rotation.y = -Math.PI / 2; g.add(l); this.lightsMat.push(m); }
    mk(0.6, 1.2, 8, 0, 7.5, 0, navy);
    // the boats start on the water: a gate past the pier, with the same lights
    const B = this.T.legs[0], w = new THREE.Group(), box = (a, b, c, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); q.position.set(x, y, z); q.castShadow = true; w.add(q); };
    for (const sd of [-1, 1]) { box(2.4, 24, 2.4, 0, 9, sd * 33, gold); box(7, 2.4, 7, 0, 0.4, sd * 33, new THREE.MeshLambertMaterial({ color: '#d9d6cd' })); }
    box(1.8, 4, 68, 0, 19, 0, navy); for (const sd of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(28, 3.5), new THREE.MeshBasicMaterial({ map: words })); q.position.set(sd * 0.95, 19, 0); q.rotation.y = sd * Math.PI / 2; w.add(q); }
    box(0.8, 3, 17, 0, 15.2, 0, navy); this.lightsMat.forEach((m, k) => { const l = new THREE.Mesh(new THREE.CircleGeometry(1.15, 20), m); l.position.set(-0.45, 15.2, (k - 2) * 3.1); l.rotation.y = -Math.PI / 2; w.add(l); });
    sampleSky(B, 205, 0, o); w.position.set(o.x, WATER, o.z); w.rotation.y = -Math.atan2(o.tz, o.tx); this.scene.add(w); this.gate = [o.x, o.z];
    this.scene.add(g);
  }

  // Plain concrete pillars under the road. One is moved along, or split into a pair of legs, where a lower
  // piece of road (or the start straight and the pits) is in its way.
  buildSupports() {
    const T = this.T, geo = [], caps = [], hoops = [], lite = this.lite, r = rng(77);
    const clear = (x, z, top, m = 14) => {
      if (z > -44 && z < 40 && x > -430 && x < 330) return false;                      // the start straight, pit lane and stand
      if (z <= -40 && z > -125 && x > -300 && x < -20) return false;                   // the paddock
      if (Math.hypot(x - this.spiral[0], z - this.spiral[1]) < 40) return false;       // the tower
      if (this.land(x, z) < 6 && this.course(x, z) < 38) return false;                  // the boats' course
      if (Math.abs(x - this.gate[0]) < 14 && Math.abs(z - this.gate[1]) < 44) return false;
      const A = T.legs[1]; for (let i = 0; i < A.N; i += 5) if (A.y[i] < top + 6 && (A.x[i] - x) ** 2 + (A.z[i] - z) ** 2 < (i < 260 || i > A.N - 100 ? 46 : 33) ** 2) return false;
      for (let i = 0; i < T.N; i += 5) if (T.y[i] < top - 3 && (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2 < m * m) return false;
      return true;
    };
    this.pillars = [];
    const pillar = (x, z, top, w = 1, bank = 0) => {
      // under a banked road the wide head sits lower, with a slim neck up to the road, so no edge of it shows through
      const low = Math.max(0, Math.tan(Math.min(1.2, Math.abs(bank))) * 3.9 * w - 1.2); if (low > 0.3) { caps.push(vcolor(new THREE.CylinderGeometry(0.75, 1.1, low + 1.2, 10).translate(x, top - low / 2 + 0.3, z), col(CONCRETE))); top -= low; }
      const base = this.land(x, z) > 0 ? LAND - 1 : WATER - 4, H = top - base; if (H < 3) return;
      const seg = lite ? 10 : 16, rt = 2.5 * w, rb = (2.7 + H * 0.008) * w;
      geo.push(vcolor(new THREE.CylinderGeometry(rt, rb, H, seg, 1, true).translate(x, base + H / 2, z), col(CONCRETE))); this.pillars.push([x, z, top]);
      caps.push(vcolor(new THREE.CylinderGeometry(rt * 1.5, rt, 1.8, seg).translate(x, top - 0.6, z), col(CONCRETE)));
      if (base < LAND - 2) caps.push(vcolor(new THREE.CylinderGeometry(rb * 1.9, rb * 2.1, 3, seg).translate(x, WATER + 0.8, z), col(CONCRETE)));
    };
    const slab = (a, b, w, c) => {   // a square beam between two points
      const g = new THREE.BoxGeometry(w, w, a.distanceTo(b)); M4.lookAt(b, a, UP).setPosition(va.copy(a).add(b).multiplyScalar(0.5)); caps.push(vcolor(g.applyMatrix4(M4), col(c)));
    };
    const free = (s) => { const i = ((Math.round(s) % T.N) + T.N) % T.N; return T.deck[i] && T.deck[(i + 8) % T.N] && T.deck[(i - 8 + T.N) % T.N]; };
    const turned = (s) => T.uy[((Math.round(s) % T.N) + T.N) % T.N] < 0.55;
    for (let s = 0; s < T.L; s += 74) {
      if (turned(s)) continue;
      for (const d of [0, 10, -10, 20, -20, 30, -30]) {
        if (!free(s + d) || turned(s + d)) continue;
        sampleSky(T, s + d, 0, o, -2.9); if (o.y < 3) break;
        if (clear(o.x, o.z, o.y)) { pillar(o.x, o.z, o.y, 1, T.roll[((s + d) % T.N + T.N) % T.N]); break; }
        // two legs either side of the road below
        let done = false;
        for (const w of [17, 22, 28]) {
          const hx = -o.tz, hz = o.tx, a = new THREE.Vector3(o.x + hx * w, o.y - 1.6, o.z + hz * w), b = new THREE.Vector3(o.x - hx * w, o.y - 1.6, o.z - hz * w);
          if (clear(a.x, a.z, a.y) && clear(b.x, b.z, b.y)) { pillar(a.x, a.z, a.y, 0.8); pillar(b.x, b.z, b.y, 0.8); slab(a, b, 2.6, CONCRETE); done = true; break; }
        }
        if (done) break;
      }
    }
    // the landing platform and its ramp stand on their own
    for (let s = -30; s < 290; s += 40) { sampleSky(T, T.yard + s, YARD_OFF * (1 - merge(s)), o, -2.9); for (const d of [0, 9, -9]) if (clear(o.x + o.tx * d, o.z + o.tz * d, o.y)) { pillar(o.x + o.tx * d, o.z + o.tz * d, o.y, s < 150 ? 1.2 : 0.9); break; } }
    // rings that carry the road where it stands on its side or hangs upside down
    const ring = new THREE.TorusGeometry(HOOP, 0.75, lite ? 6 : 8, lite ? 28 : 44);
    let k = 0;
    for (let s = 0; s < T.L; s += 40) {
      if (!turned(s) || !T.deck[s]) continue;
      sampleSky(T, s, 0, o, HOOP_UP);
      M4.makeBasis(va.set(o.wx, o.wy, o.wz), vb.set(o.ux, o.uy, o.uz), vc.set(-o.fx, -o.fy, -o.fz)).setPosition(o.x, o.y, o.z);
      hoops.push(vcolor(ring.clone().applyMatrix4(M4), col(STEEL)));
      if (k++ % 2 === 0 && clear(o.x, o.z, o.y - HOOP)) pillar(o.x, o.z, o.y - HOOP + 0.4, 1.1);
    }
    // the pier, and the road where it runs low over the water, stand on rows of piles
    const low = []; for (let s = 0; s < T.L; s += 26) if (T.y[s] < 6 && T.deck[s] && this.land(T.x[s], T.z[s]) < 0) low.push([T, s, 7]);
    for (let s = -36; s < 174; s += 26) low.push([T.legs[1], s, 11]);
    for (const [Q, s, w] of low) for (const l of [-w, 0, w]) { sampleSky(Q, s, l, o, -1.5); if (this.land(o.x, o.z) < 0) caps.push(vcolor(new THREE.CylinderGeometry(0.8, 0.8, o.y - WATER + 4, 10).translate(o.x, (o.y + WATER - 4) / 2, o.z), col(CONCRETE))); }
    void r;
    const pm = new THREE.Mesh(mergeGeometries(geo), new THREE.MeshLambertMaterial({ vertexColors: true })); pm.castShadow = pm.receiveShadow = true;
    const cm = new THREE.Mesh(mergeGeometries([...caps, ...hoops].map((g) => g.toNonIndexed())), new THREE.MeshLambertMaterial({ vertexColors: true })); cm.castShadow = true;
    this.scene.add(pm, cm);
  }

  // where there is no road: buoys along the water course, and rings of light to fly through
  buildCourse() {
    const [B, A] = this.T.legs, g = [], rings = [], red = col('#e2472f'), white = col('#f7f5ee');
    for (let s = 30, k = 0; s < B.N - 20; s += 46, k++) for (const sd of [1, -1]) {
      if (sd > 0 && (s > B.N - 640 || s < 190)) continue;                                // they come in to the dock on that side
      sampleSky(B, s, sd * 34, o); if (this.land(o.x, o.z) > -8 || this.course(o.x, o.z) < 30) continue; const c = k % 2 ? white : red;
      for (const q of [vcolor(new THREE.ConeGeometry(1.1, 3.4, 10).translate(o.x, WATER + 1.7, o.z), c), vcolor(new THREE.CylinderGeometry(1.5, 1.3, 1.5, 12).translate(o.x, WATER - 0.1, o.z), white)]) {
        q.setAttribute('at', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2).map((_, i) => (i % 2 ? o.z : o.x)), 2)); g.push(q);
      }
    }
    // a ring that would cut into the road or a pillar moves along until it is clear, or is left out
    const R = 28, road = this.T, open = (s) => {
      level(A, s, 0, o, A.air[Math.floor(s)] + 2);
      for (let i = 0; i < road.N; i += 6) if ((road.x[i] - o.x) ** 2 + (road.y[i] - o.y) ** 2 + (road.z[i] - o.z) ** 2 < (R + 12) ** 2) return false;
      return !this.pillars.some(([x, z, top]) => top > o.y - R && Math.hypot(x - o.x, z - o.z) < R + 5);
    };
    for (let at = 320; at < A.N - 270; at += 190) {
      const s = [0, 20, -20, 40, -40, 60, -60].map((d) => at + d).find((q) => !(q > A.land - 280 && q < A.land + 300) && open(q));
      if (s === undefined) continue;
      rings.push({ s, p: new THREE.Vector3(o.x, o.y, o.z), q: new THREE.Quaternion().setFromRotationMatrix(M4.makeBasis(va.set(o.wx, o.wy, o.wz), vb.set(o.ux, o.uy, o.uz), vc.set(-o.fx, -o.fy, -o.fz))) });
    }
    this.scene.add(new THREE.Mesh(mergeGeometries(g.map((q) => q.toNonIndexed())), this.water.float(new THREE.MeshLambertMaterial({ vertexColors: true })))); this.rings = new Rings(this.scene, rings);
  }

  // the crowd sits beside the start straight, in two stands: never under the road that crosses above
  buildStands(r) {
    const T = this.T, P = T.pit, sd = P.side, l = -sd * (T.half + this.runoff + 3);
    this.standCorners = []; const rows = this.lite ? 10 : 13;
    const over = []; for (let i = 0; i < T.N; i += 4) if (T.y[i] > 20 && T.z[i] > 0 && T.z[i] < 45 && T.x[i] > -320 && T.x[i] < 260) over.push(T.x[i]);
    const x0 = over.length ? Math.min(...over) - 22 : 1e9, x1 = over.length ? Math.max(...over) + 22 : 1e9, specs = [];
    if (x0 > P.inS + 40) specs.push({ s0: P.inS + 10, s1: Math.min(P.outS, x0), lat0: l, dir: -sd, rows });
    if (x1 < P.outS - 30) specs.push({ s0: Math.max(P.inS + 10, x1), s1: P.outS, lat0: l, dir: -sd, rows });
    this.stands = new Stands(this, r, specs);
  }
  buildTrackside() { this.trackside = null; }

  buildScenery(r) {
    this.cityAngle = -Math.PI / 2; this.glass = ['#d9973a', '#2f9aa6'];   // gold and river-green windows
    this.buildKitCity(() => true);
    this.buildBridge();
    // trees along both banks and in the squares
    const spots = [], T = this.T, open = (x, z, d) => this.dist(x, z) > d && !this.kept(x, z);
    for (let x = -1500; x < 2700; x += this.lite ? 26 : 15) { const z = (x < EAST - 14 ? SHORE : NEAR_SHORE) - 14; if (open(x, z, 16)) spots.push([x + r.range(-3, 3), z + r.range(-4, 4), r.range(0.8, 1.25)]); if (r() < 0.7) spots.push([x + r.range(-6, 6), FAR_SHORE + r.range(14, 54), r.range(0.9, 1.5)]); }
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; spots.push([this.spiral[0] + Math.cos(a) * 49, this.spiral[1] + Math.sin(a) * 49, 0.9]); }
    const im = new THREE.InstancedMesh(treeGeo('round', !this.lite, 5), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), spots.length), c = new THREE.Color();
    spots.forEach(([x, z, s], i) => { Q.setFromAxisAngle(UP, i); im.setMatrixAt(i, M4.compose(va.set(x, LAND, z), Q, vb.setScalar(s))); im.setColorAt(i, c.setHSL(0, 0, r.range(0.82, 1.12))); });
    im.castShadow = !this.lite; this.scene.add(im); void T;
    this.buildNature(r);
  }

  buildNature(r) {
    const ok = (x, z) => this.land(x, z) < -24 && this.dist(x, z) > 62 && this.course(x, z) > 60 && Math.abs(z - this.T.legs[1].z[60]) + Math.abs(x - this.T.legs[1].x[60]) > 260 && Math.hypot(x - this.spiral[0], z - this.spiral[1]) > 90;
    const spots = []; let guard = 0; const n = this.lite ? 14 : 30;
    while (spots.length < n && guard++ < 4000) { const x = r.range(-1400, 2100), z = r.range(SHORE, FAR_SHORE); if (ok(x, z) && !spots.some((q) => Math.hypot(q[0] - x, q[1] - z) < 45)) spots.push([x, z, r() * 6.28, spots.length % 3 ? 0 : 1]); }
    this.boats = new Boats(spots, this.lite, ok); this.boats.group.position.y = WATER + 0.75; this.scene.add(this.boats.group);
    this.clouds = new Clouds(this.center.x, this.center.z, this.lite ? 7 : 13, 91, '#ffe6cf', this.lite); this.clouds.group.position.y = 130; this.scene.add(this.clouds.group);
  }

  // a long golden suspension bridge down the river
  buildBridge() {
    const X = -1250, g = [], gold = '#ffc23d', b = (x, y, z, w, h, d, c) => g.push(vcolor(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col(c)));
    const z0 = SHORE - 120, z1 = FAR_SHORE + 120, t0 = SHORE + 190, t1 = FAR_SHORE - 190, H = 165, D = 42;
    b(X, D, (z0 + z1) / 2, 26, 4, z1 - z0, '#f6efe0'); b(X, D - 3, (z0 + z1) / 2, 16, 3, z1 - z0, '#12b3a6');
    for (const z of [t0, t1]) for (const s of [-1, 1]) { b(X + s * 14, H / 2 - 6, z, 7, H + 12, 8, gold); if (s > 0) for (const y of [70, 110, 155]) b(X, y, z, 28, 5, 6, gold); }
    const cab = (z) => { const f = (a, c, ya, yc, dip) => { const t = (z - a) / (c - a); return ya + (yc - ya) * t - dip * 4 * t * (1 - t); }; return z < t0 ? f(z0, t0, D + 2, H, 22) : z > t1 ? f(t1, z1, H, D + 2, 22) : f(t0, t1, H, H, H - D - 10); };
    for (const s of [-1, 1]) for (let z = z0; z < z1; z += 20) { const y = cab(z), y2 = cab(z + 20), q = new THREE.BoxGeometry(1.8, 1.8, Math.hypot(20, y2 - y)); q.rotateX(-Math.atan2(y2 - y, 20)); q.translate(X + s * 14, (y + y2) / 2, z + 10); g.push(vcolor(q, col(gold))); if (y - D > 4) b(X + s * 14, (y + D) / 2, z, 0.8, y - D, 0.8, '#fff3d6'); }
    this.scene.add(new THREE.Mesh(mergeGeometries(g), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a2a10' })));
  }

  // a list of buildings, and a way to add one where nothing is in its way (far: no need to look)
  plots(r) {
    const out = [];
    const room = (x, z, rad, top) => { for (const [wx, wz, y, w] of this.ways) if (top > y && Math.hypot(wx - x, wz - z) < rad + w) return false; return !(this.pillars || []).some(([a, b]) => Math.hypot(a - x, b - z) < rad + 5); };
    const put = (x, z, d, h, paint, far) => {
      const sy = clamp(h / d.h, d.s[0], d.s[1]), sxz = r.range(0.92, 1.05), rad = Math.hypot(d.w, d.d) * 0.5 * sxz;
      if (!far && !room(x, z, rad * 0.86, d.h * sy)) return false;
      out.push({ x, z, d, sxz, sy, rad, rot: r() < 0.5 ? 0 : Math.PI / 2, paint, tint: r() * 0.9, near: this.dist(x, z) }); return true;
    };
    return { out, put };
  }
  // Where the buildings go (World.buildKitCity draws them): blocks between the streets, brick and gold, tall by
  // the river and lower behind; never touching the road, though the road may pass over a low roof
  placeCity(D) {
    const r = rng(hashString('sky-city')), lite = this.lite, B = 110, { out, put } = this.plots(r);
    const by = (f) => D.filter(f), tall = by((d) => d.size === 'tall'), mid = by((d) => d.size === 'mid'), low = by((d) => d.size === 'low'), all = mid.length ? mid : D;
    const brick = ['#c9684a', '#b5583a', '#d98a5b', '#e2a36f'], gold = ['#f2c14e', '#ffd37a', '#e8b04a'], cream = ['#fbf1dc', '#f3e3c3', '#fffaf0'], sea = ['#7fd0c8', '#8fc3ee'];
    const pick = (l) => l[Math.floor(r() * l.length)];
    // the tower the spiral climbs round
    const st = D.find((d) => d.name === 'stepped_tower') || tall[0] || D[0]; put(this.spiral[0], this.spiral[1], st, st.h * 1.3, '#ffcf5a', true);
    const colsN = lite ? 15 : 24, rowsN = lite ? 6 : 9;
    for (let j = 0; j < rowsN; j++) for (let i = -10; i < colsN; i++) {
      const cx = i * B + 62, cz = -(j * B + 48);                       // block centres on the ground tile
      if (cz > -140 && cx > -360 && cx < 290) continue;                // the start, the pits and the paddock
      if (this.land(cx, cz) < 46) continue;                            // the river
      const big = r() < (j < 5 ? 0.5 : 0.28);
      if (big) { const d = pick(tall), h = d.h * r.range(d.s[0], d.s[1]); if (put(cx + r.range(-8, 8), cz + r.range(-8, 8), d, h, pick(r() < 0.45 ? gold : r() < 0.6 ? brick : r() < 0.7 ? cream : sea))) continue; }
      for (const [a, b] of [[-24, -22], [24, 22]]) { const d = pick(all), h = d.h * r.range(d.s[0], d.s[1]); if (!put(cx + a, cz + b, d, h, pick(r() < 0.6 ? brick : cream)) && low.length) { const q = pick(low); put(cx + a, cz + b, q, q.h, pick(brick)); } }
    }
    // the far bank: a lower, greener town
    for (let i = 0; i < (lite ? 24 : 50); i++) { const d = r() < 0.2 ? pick(tall) : pick(all), x = -1400 + i * (lite ? 145 : 70) + r.range(-20, 20); put(x, FAR_SHORE + r.range(90, 330), d, d.h * d.s[0], pick(r() < 0.5 ? cream : [...brick, ...sea]), true); }
    for (const q of out) q.lod = q.near < (lite ? 70 : 170) ? 0 : 1;
    this.crowns(out.filter((q) => q.d.size === 'tall' && q.d.name !== 'round_tower'));
    return out;
  }
  // stepped golden crowns and spires on the tall buildings
  crowns(list) {
    if (!list.length) return;
    const g = [], b = (s, h, y, c) => g.push(vcolor(new THREE.BoxGeometry(s, h, s).translate(0, y + h / 2, 0), col(c)));
    b(0.86, 5, -1, '#fff1cf'); b(0.62, 6, 4, '#ffcf5a'); b(0.38, 7, 10, '#ffc23d'); b(0.16, 8, 17, '#ffe39a'); b(0.04, 22, 25, '#fff6dd');
    const im = new THREE.InstancedMesh(mergeGeometries(g), new THREE.MeshPhongMaterial({ vertexColors: true, emissive: '#6b430c', shininess: 60, specular: '#ffe2a0' }), list.length);
    list.forEach((q, i) => { const w = Math.min(q.d.w, q.d.d) * q.sxz * 0.8; Q.setFromAxisAngle(UP, q.rot); im.setMatrixAt(i, M4.compose(va.set(q.x, LAND - 0.4 + q.d.h * q.sy, q.z), Q, vb.set(w, 1, w))); });
    im.castShadow = !this.lite; this.scene.add(im);
  }

  // ---- the cars, boats and aircraft --------------------------------------------------------------------------
  buildCars() {
    super.buildCars();
    for (const r of [this.ring, ...this.mineRings.map((q) => q.r)]) { r.material.polygonOffset = true; r.material.polygonOffsetFactor = -2; r.material.polygonOffsetUnits = -3000; }      // whole on a twisted road too
    this.stops = new Stops(this.T, null); this.racers = new Racers(this.carGroup, this); this.airJets = new Air(this.carGroup, this.lite ? 260 : 520); this.mist = new Air(this.carGroup, this.lite ? 700 : 3200); this.grit = new Sparks(this.carGroup);
    // the safety car is the same car in silver, drawn with the others; only its lamps are its own
    this.scene.remove(this.scCar); this.scCar = new THREE.Group();
    [0.35, -0.35].forEach((z, k) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.4), this.scLamps[k]); l.position.set(-0.5, 1.56, z * CAR_SCALE); this.scCar.add(l); });
    this.scCar.visible = false; this.scene.add(this.scCar);
    const inst = (g, m, n) => { const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.carGroup.add(im); return im; };
    this.fx = {};
    this.pool = []; this.poolN = 0;
  }
  // every team races the same three machines in its own colours
  applyModel() {
    const simple = (on) => { for (const q of this.carObjs.values()) q.body.visible = on; for (const q of this.paddock?.spares || []) q.mesh.visible = on; };
    if (this.machines) { simple(false); return; }
    this.machinesReady ||= Promise.all(MACHINES.map(loadCar)).then((models) => {
      if (this.disposed) return;
      this.machines = models.map((m, k) => new Fleet(this, m, SCALES[k], 80)); this.machines[0].setGlow(1.1); simple(false); this.names = boatNames(this, models[BOAT], BOAT_SCALE);
    }).catch((e) => console.warn('the three models failed to load, keeping the simple cars', e));
  }
  setCars(cars) {
    super.setCars(cars);
    for (const c of this.carObjs.values()) c.rl.position.set(-2.3 * CAR_SCALE, 0.7 * CAR_SCALE, 0);
  }

  // Put one machine in the world: on the road, on the water or in the air. extra: how it leans and pitches
  pin(q, m, v = 0, up = 0) {
    const T = this.T.legs[m.leg], i = Math.floor(((m.s % T.N) + T.N) % T.N), a = va, b = vb, c = vc;
    if (m.kind === PLANE) level(T, m.s, m.lat, o2, m.lift + up); else sampleSky(T, m.s, m.lat, o2, m.lift + up);
    q.position.set(o2.x, o2.y, o2.z); let lean = 0, nose = 0;
    if (m.kind === BOAT) {
      // it rides on its foils with the propeller half in the water; when it stops it settles on its hull
      const go = clamp((m.go ?? 1) * v / 22, 0, 1), f = go * go * (3 - 2 * go), W = this.water, n = go > 0.3 ? 2 : 3, L = 3.4, x = o2.x, z = o2.z;
      const h = (k, w) => W.height(x + o2.tx * k - o2.tz * w, z + o2.tz * k + o2.tx * w, n), hb = h(L, 0), hs = h(-L, 0), hl = h(0, -2), hr = h(0, 2);
      // the hull takes a moment to follow the water, more so at speed
      const bob = [(hb + hs + hl + hr) / 4, Math.atan2(hb - hs, 2 * L) * (1 - 0.45 * f), Math.atan2(hr - hl, 4) * (1 - 0.55 * f)], was = q.bob, e = was ? 1 - Math.exp(-clamp(W.t - q.bobT, 0, 0.1) * (16 - 7 * f)) : 1;
      if (was && W.t - q.bobT < 0.5) for (let k = 0; k < 3; k++) bob[k] = was[k] + (bob[k] - was[k]) * e; q.bob = bob; q.bobT = W.t;
      q.position.y = WATER + (-0.19 - 0.34 * (1 - f)) * BOAT_SCALE + bob[0];
      a.set(o2.tx, 0, o2.tz); b.set(0, 1, 0); c.set(-o2.tz, 0, o2.tx);
      lean = clamp(v * v * T.kr[i] * 0.026, -0.42, 0.42) * f - bob[2]; nose = bob[1] + 0.03 * f;
    } else {
      a.set(o2.fx, o2.fy, o2.fz); b.set(o2.ux, o2.uy, o2.uz); c.set(o2.wx, o2.wy, o2.wz);
      if (m.kind === CAR && !T.gap[i]) this.stand(q, m, a, b, c, up);
      // an aircraft leans into the turn by itself, and hardly at all near the ground, so no rotor comes near it
      if (m.kind === PLANE) { const high = clamp((m.lift - 2.5) / 7, 0, 1); lean = clamp(Math.atan(v * v * T.kl[i] / 30), -0.72, 0.72) * high; nose = -0.13 * clamp(v / 45, 0, 1) * clamp(m.lift / 3, 0, 1); }
    }
    M4.makeBasis(a, b, c); q.quaternion.setFromRotationMatrix(M4).multiply(Qy.setFromAxisAngle(UP, -m.yaw));
    q.level = (q.level || new THREE.Quaternion()).copy(q.quaternion);
    if (lean) q.quaternion.multiply(Qy.setFromAxisAngle(vc.set(1, 0, 0), lean));
    if (nose) q.quaternion.multiply(Qy.setFromAxisAngle(vc.set(0, 0, 1), nose));
    return q;
  }
  // a car stands on its four wheels: the road bends and twists under it, so it is laid across the four places they touch
  stand(q, m, a, b, c, up) {
    const T = this.T, W = this.feet ||= [0, 1, 2, 3].map(() => new THREE.Vector3()); let k = 0;
    for (const x of [1, -1]) for (const z of [1, -1]) { sampleSky(T, m.s + x * 1.95, m.lat + z * 1.2, o3, m.lift + up); W[k++].set(o3.x, o3.y, o3.z); }
    if (T.gap[Math.floor((((m.s + 2) % T.N) + T.N) % T.N)] || T.gap[Math.floor((((m.s - 2) % T.N) + T.N) % T.N)]) return;
    a.copy(W[0]).add(W[1]).sub(W[2]).sub(W[3]).normalize(); c.copy(W[0]).add(W[2]).sub(W[1]).sub(W[3]); c.addScaledVector(a, -c.dot(a)).normalize(); b.crossVectors(c, a);
    q.position.copy(W[0]).add(W[1]).add(W[2]).add(W[3]).multiplyScalar(0.25);
    let rise = 0; for (const w of W) rise = Math.max(rise, w.sub(q.position).dot(b)); q.position.addScaledVector(b, rise + 0.02);
  }
  spare() { const q = this.pool[this.poolN] ||= new THREE.Object3D(); this.poolN++; q.visible = true; return q; }

  // World.update has worked out where the car is on the lap; js/sky/stops.js turns that into machines
  seat(ob, c, p, yaw, dt) {
    const g = ob.group;
    if (!c) { g.position.set(p.x, p.y, p.z); g.quaternion.setFromRotationMatrix(M4.makeBasis(va.set(p.fx, p.fy, p.fz), vb.set(p.ux, p.uy, p.uz), vc.set(p.wx, p.wy, p.wz))); return; }
    const lat = ob.lastLat ?? c.lat, d = ob.d ?? c.dist, me = ob.me ||= new THREE.Object3D(), moved = ob.d0 === undefined ? 0 : clamp(d - ob.d0, 0, 20); ob.d0 = d; ob.moved = moved;
    ob.items = []; ob.swap = null;
    let m;
    if (c.pit || c.dnf) {
      m = c.dnf ? { ...this.stops.place(c.i, d, lat), yaw, go: 0 } : { kind: CAR, leg: 2, s: d, lat, lift: 0, yaw, go: 0 };
    } else {
      const P = this.stops.pose(c.i, d, lat, c.swapT > 0 ? { k: c.swapK, u: Math.max(0, c.swapLen - c.swapT - this.lag), sec: c.swapLen } : null); m = P.main; m.yaw += m.kind === CAR && m.go && Math.abs(m.lat - lat) < 0.01 ? yaw : 0;
      for (const [k, q] of P.others.entries()) { const it = this.pin(this.spare(), q, 0); ob.items.push({ kind: q.kind, group: it, key: ':' + q.kind + k, moved: 0, go: 0, m: q }); }
      ob.swap = P.swap;
    }
    ob.leg = m.leg; ob.s = m.s; ob.high = m.lift; if (m.kind === PLANE && m.lift > 2.5) m.lift += ob.rise || 0;
    this.pin(me, m, c.v, c.stopT > 0 ? 0.12 : 0);
    // a landing squats on its springs
    if (c.landT !== undefined && !c.dnf && m.kind === CAR) { ob.bump = c.landT !== ob.landT ? 1 : Math.max(0, (ob.bump || 0) - dt * 2.2); ob.landT = c.landT; }
    const steer = clamp((m.kind === CAR ? this.T.k[Math.floor(((m.s % this.T.N) + this.T.N) % this.T.N)] : 0) * -9 - (m.yaw || 0) * 0.8, -0.42, 0.42);
    ob.items.push({ kind: m.kind, group: me, key: '', moved, steer, main: true, go: clamp(c.v / 22, 0, 1), m });
    // the camera follows a point that glides from the old machine to the new one
    const was = ob.kind; ob.kind = m.kind; ob.eye = EYES[m.kind]; ob.rl.scale.setScalar(m.kind === CAR ? 1 : 0.001); ob.off ||= new THREE.Vector3();
    if (was !== undefined && was !== m.kind && dt < 1) { ob.off.copy(g.position).sub(me.position); if (ob.off.length() > 45) ob.off.set(0, 0, 0); }
    ob.off.multiplyScalar(Math.exp(-dt * 2.6)); if (ob.swap) ob.off.set(0, 0, 0);
    g.position.copy(me.position).add(ob.off); g.quaternion.copy(me.level);
  }
  // one stop, drawn: out of the first machine, across the dock or the platform, and into the next
  act(ob, look) {
    const w = ob.swap, h = w.h, sd = w.sd, T = this.T.legs[h.F], row = h.s + rowOf(ob.car.i), from = ob.items.find((q) => q.m === w.from), to = ob.items.find((q) => q.m === w.to);
    const on = (it, x, y, z) => new THREE.Vector3(x, y, z * sd).multiplyScalar(SCALES[it.kind]).applyQuaternion(it.group.quaternion).add(it.group.position);
    const deck = (p, y) => { sampleSky(T, row + p[0], h.off + sd * p[1], o3, y); return new THREE.Vector3(o3.x, o3.y, o3.z); };
    const base = deck([0, 12], 0).y, pts = h.path.map((p) => { if (typeof p[0] === 'number') return deck(p, p[2]); const it = p[0] === 'A' ? from : to, v = on(it, p[1], p[2] || 0, p[3]); if (p[2] === null) v.y = base + FLOAT; else if (p[2] === 0) v.y = base + (it.kind === PLANE && h.from === PLANE ? PADS : 0); return v; });
    // they climb over whichever side the walk is on
    const rim = (it, p) => { const l = Math.sign(p[3] || 0), r = RIMS[it.kind]; return l ? on(it, r[0], r[1], r[2] * l) : on(it, 1.2, 1.3, 0); }, yaw = (it) => { va.set(1, 0, 0).applyQuaternion(it.group.quaternion); return Math.atan2(-va.z, va.x); };
    this.racers.act(w, look, { seatA: on(from, ...SEATS[from.kind]), rimA: rim(from, h.path[0]), seatB: on(to, ...SEATS[to.kind]), rimB: rim(to, h.path.at(-1)), pts, yawA: yaw(from), yawB: yaw(to) });
    (ob.runner ||= new THREE.Vector3()).copy(this.racers.last || from.group.position); ob.runs = w.k;
  }
  above(v, g, h) { v.set(0, 1, 0).applyQuaternion(g.quaternion); if (v.y < 0) h = 1.6; v.multiplyScalar(h).add(g.position); }
  under(m, g) { m.position.set(0, 0.07, 0).applyQuaternion(g.quaternion).add(g.position); m.quaternion.copy(g.quaternion); }

  update(race, alpha, dt, camera, sel, mine, tags, opts = {}) {
    this.poolN = 0; this.lag = (1 - alpha) * 0.05;      // the drawing runs a little behind the race's last step
    this.water.update(dt, camera); this.stops.route = race.route; super.update(race, alpha, dt, camera, sel, mine, tags, opts);
    const F = this.fx, T = this.T, lists = this.lists ||= [[], [], []], wakes = this.water.wakes; wakes.begin();
    for (const l of lists) l.length = 0; this.racers.begin();
    const look = (t) => ({ c1: t.c1, c2: t.c2, glow: t.glow, finish: t.finish || 'satin' });
    for (const ob of this.carObjs.values()) {
      const c = ob.car, g = ob.group; if (!g.visible || !ob.items) continue;
      const L = look(c.team), empty = !!this.emptyCars?.has(c.id);
      // on the podium lap the ceremony drives the car itself
      if (this.carPose?.get(c.id)) { lists[CAR].push({ id: c.id, group: g, ...L, empty, selected: c.id === sel }); continue; }
      for (const it of ob.items) {
        lists[it.kind].push({ id: c.id + it.key + it.kind, who: c.id, group: it.group, ...L, moved: it.moved, steer: it.steer ?? 0, empty: empty || !!it.m?.empty, open: it.m?.open || 0, still: it.kind === PLANE && !!it.m?.empty, selected: c.id === sel });
        if (it.kind === BOAT && it.main) {
          const B = T.legs[0], m = it.m, p = it.group.position; va.set(1, 0, 0).applyQuaternion(it.group.level);
          wakes.add(c.id, p.x + va.x * 0.6, p.z + va.z * 0.6, va.x, va.z, clamp(c.v / 24, 0, 1), (d, out) => sampleSky(B, m.s + 0.6 - d, m.lat, out));
          const near = 1.15 - camera.position.distanceTo(p) / 150; if (near > 0) spray(this.mist, this.water, ob, it.group, BOAT_SCALE, c.v, dt < 0.2 ? dt * (opts.speed || 1) : 0, Math.min(1, near) * (this.lite ? 0.35 : 1));
        }
      }
      if (ob.swap && !ob.swap.inB && camera.position.distanceToSquared(g.position) < 26000) this.act(ob, { ...L, num: c.num });
      // the jump: air from under the car, and sparks when it touches down
      if (dt > 0 && dt < 1 && ob.kind === CAR && !c.dnf) { const s = ob.s, m = T.marks, f = s >= m.lip && s < m.touch ? (s - m.lip) / (m.touch - m.lip) : -1; if (camera.position.distanceToSquared(g.position) < 90000) jets(this.airJets, this.grit, ob, g, CAR_SCALE, f, c.v, dt * (opts.speed || 1), (ob.jumpF ?? -1) >= 0 && f < 0); else ob.jumpF = f; }
    }
    this.racers.end(); wakes.end();
    if (this.machines) {
      for (const s of this.paddock?.spares || []) lists[CAR].push({ id: 'spare-' + s.team.id, group: s.mesh, ...look(s.team) });
      if (this.scCar.visible) lists[CAR].push({ id: 'sc', group: this.scCar, c1: '#dfe4ea', c2: '#ff8a1f', finish: 'gloss' });
      this.machines.forEach((f, k) => f.update(lists[k], camera, dt * (opts.speed || 1)));
    }
    // two aircraft that come close pass one above the other: the one that flies higher anyway, then the one with the pad further on
    const far = (q) => layer(q.car.i) * 100 + rowOf(q.car.i) + q.car.i / 100;
    const up = [...this.carObjs.values()].filter((q) => q.kind === PLANE && q.group.visible && !q.car.dnf);
    for (const q of up) { let r = 0; for (const p of up) if (p !== q && !q.swap && (p.swap || far(p) < far(q))) r = Math.max(r, clamp((13 - Math.hypot(p.me.position.x - q.me.position.x, p.me.position.z - q.me.position.z)) / 4, 0, 1) * Math.max(0, 3.6 + p.high + (p.rise || 0) - q.high)); q.rise = (q.rise || 0) + (r - (q.rise || 0)) * (1 - Math.exp(-dt * 5)); }
    const step = dt * (opts.speed || 1); this.airJets.update(step); this.mist.update(step); this.grit.update(step);
    const me = this.carObjs.get(sel); this.rings.update(step, me && me.kind === PLANE && me.s !== undefined ? me.s : null); this.pads.update(step, me && me.kind !== CAR ? me.car.i : -1); this.names?.update(lists[BOAT]);
    for (const im of Object.values(F)) im.instanceMatrix.needsUpdate = true;
    // the rings round your cars lie on the road; in the air there is none
    const flying = (id) => { const q = this.carObjs.get(id); return q && (q.kind !== CAR || (q.kind === CAR && this.T.gap[Math.floor(q.s) || 0])); };
    if (flying(sel) || this.carObjs.get(sel)?.swap) this.ring.visible = this.halo.visible = false;
    this.halo.visible = false; for (const q of this.mineRings) q.h.visible = false;      // (only the thin ring: a filled disc hides the bottom of the wheels)
    mine.filter((id) => id !== sel).forEach((id, k) => { const q = this.mineRings[k]; if (q && flying(id)) q.r.visible = q.h.visible = false; });
  }
  dispose() { this.water.dispose(); this.racers.dispose(); for (const f of this.machines || []) f.dispose(); super.dispose(); }
}
