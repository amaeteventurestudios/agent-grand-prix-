// The world of the raised track: the same World as every other venue (pits, stands, tags, weather, cameras'
// contract), with its own road, pillars, river, city and cars. The start straight is level and at height 0,
// so everything the game builds round it (pit lane, garages, grandstand, ceremony) works unchanged.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp, hashString } from '../rng.js';
import { World, CAR_SCALE, vcolor, ribbon } from '../world.js';
import { skyEnv } from '../cars.js';
import { Stands } from '../env.js';
import { treeGeo, Boats, Clouds } from '../nature.js';
import { sampleSky } from './skytrack.js';
import { skyCarGeometry, skirtGeometry, SPINE } from './skycar.js';
import { KICKS, kickOf } from '../sim.js';

const col = (h) => new THREE.Color(h);
const SHORE = 50, FAR_SHORE = 950, WATER = -8.5, LAND = -0.6;   // the river lies between the two z values
const HOOP = 14, HOOP_UP = 4;                                    // the rings round the walls and the upside-down part
// one bright colour for each step of height, in the order the lap meets them
const LEVELS = ['#ffb81c', '#e6377a', '#ff7a2f', '#12b3a6', '#7a4be0', '#2f7bf2', '#f2542d', '#1fae6b', '#ffb81c'];
const CREAM = '#efe6d6', ROAD = '#4b505c';
const o = {}, o2 = {};
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Qy = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);

const LOOK = { top: '#3b78c9', hor: '#ffdcae', fog: '#f2d2ae', sun: '#ffdca8', sunI: 3.1, hemi: 1.45, sky: '#dbe6ff', gnd: '#e3c6a6', elev: 17, lamps: true };

function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// eight painted patterns side by side, for the pillars; each repeats up the pillar
const MURALS = 8;
function muralTexture() {
  const P = [['#ffb81c', '#12305c', '#ffffff'], ['#e6377a', '#ffd34d', '#3a1a5e'], ['#12b3a6', '#fff3d6', '#f2542d'], ['#2f7bf2', '#ffb81c', '#ffffff'], ['#7a4be0', '#ff9ec4', '#ffd34d'], ['#f2542d', '#17324f', '#ffe3b0'], ['#1fae6b', '#ffe14d', '#0f3d3a'], ['#ff7a2f', '#ffffff', '#1d4fb8']];
  return canvasTexture(1024, 512, (x) => {
    P.forEach(([a, b, c], k) => {
      const W = 128, H = 512; x.save(); x.beginPath(); x.rect(k * W, 0, W, H); x.clip(); x.translate(k * W, 0);
      x.fillStyle = a; x.fillRect(0, 0, W, H);
      const tri = (p, f) => { x.fillStyle = f; x.beginPath(); p.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); x.fill(); };
      if (k === 0) for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { tri([[i * 64, j * 128], [i * 64 + 64, j * 128], [i * 64 + 32, j * 128 + 64]], b); tri([[i * 64, j * 128 + 128], [i * 64 + 64, j * 128 + 128], [i * 64 + 32, j * 128 + 64]], c); }
      if (k === 1) for (let j = -2; j < 10; j++) tri([[0, j * 64], [W, j * 64 + 128], [W, j * 64 + 160], [0, j * 64 + 32]], j % 2 ? b : c);
      if (k === 2) for (let j = 0; j < 4; j++) for (const [r, f] of [[58, b], [42, c], [26, a], [12, b]]) { x.fillStyle = f; x.beginPath(); x.arc(64, j * 128 + 64, r, 0, 7); x.fill(); }
      if (k === 3) for (let j = -1; j < 9; j++) for (let q = 0; q < 2; q++) { x.strokeStyle = q ? c : b; x.lineWidth = 13; x.beginPath(); for (let i = 0; i <= 4; i++) x.lineTo(i * 32, j * 64 + q * 32 + (i % 2 ? 30 : 0)); x.stroke(); }
      if (k === 4) for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) { x.fillStyle = (i + j) % 2 ? b : a; x.fillRect(i * 64, j * 64, 64, 64); tri([[i * 64 + 32, j * 64 + 8], [i * 64 + 56, j * 64 + 32], [i * 64 + 32, j * 64 + 56], [i * 64 + 8, j * 64 + 32]], (i + j) % 2 ? a : c); }
      if (k === 5) for (let j = 0; j < 4; j++) { x.fillStyle = j % 2 ? b : c; x.beginPath(); x.arc(j % 2 ? 0 : 128, j * 128 + 64, 100, 0, 7); x.fill(); x.fillStyle = a; x.beginPath(); x.arc(j % 2 ? 0 : 128, j * 128 + 64, 58, 0, 7); x.fill(); }
      if (k === 6) for (let j = 0; j < 8; j++) { x.fillStyle = j % 2 ? c : a; x.fillRect(0, j * 64, W, 64); for (let i = 0; i < 4; i++) tri([[i * 32, j * 64 + 64], [i * 32 + 16, j * 64 + 14], [i * 32 + 32, j * 64 + 64]], b); }
      if (k === 7) for (let j = 0; j < 4; j++) { x.fillStyle = b; x.fillRect(0, j * 128 + 10, W, 40); x.fillStyle = c; x.fillRect(0, j * 128 + 62, W, 14); for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? a : c; x.fillRect(i * 32, j * 128 + 14, 32, 32); } }
      x.restore();
    });
  });
}
const glowTexture = () => canvasTexture(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(255,246,220,.95)'); g.addColorStop(0.22, 'rgba(255,226,170,.42)'); g.addColorStop(1, 'rgba(255,200,130,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });

export class SkyWorld extends World {
  // (World's constructor calls these, in this order)
  buildDistance() {
    super.buildDistance();
    this.center.y = 60;
    const P = this.pal = LOOK;
    this.hemi.color.set(P.sky); this.hemi.groundColor.set(P.gnd); this.sun.color.set(P.sun);
    this.fogBase = [P.fog, 900, 4300];
    // the jump heads along +x, so the sun sits low that way: every lap flies into it
    const az = 0.3, el = P.elev * Math.PI / 180;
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
  }

  buildWater() {
    this.waterKind = 'river';
    this.land = (x, z) => Math.max(SHORE - z, z - FAR_SHORE);
    const n = this.noise, size = 128;
    // small ripples, tileable, as a normal map
    const h = (x, y) => { let s = 0; for (const [a, b, w, p] of [[1, 2, 1, 0], [3, 1, 0.7, 2], [2, 5, 0.5, 4], [7, 3, 0.35, 1], [5, 9, 0.25, 3], [11, 6, 0.18, 5]]) s += w * Math.sin((x * a + y * b) / size * Math.PI * 2 + p); return s; };
    const map = canvasTexture(size, size, (x) => {
      const im = x.createImageData(size, size);
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
        const dx = h(i + 1, j) - h(i - 1, j), dy = h(i, j + 1) - h(i, j - 1), l = Math.hypot(dx, dy, 1), k = (j * size + i) * 4;
        im.data[k] = 128 - dx / l * 127; im.data[k + 1] = 128 - dy / l * 127; im.data[k + 2] = 128 + 127 / l; im.data[k + 3] = 255;
      }
      x.putImageData(im, 0, 0);
    }, false);
    map.repeat.set(56, 6);
    this.waterMat = new THREE.MeshPhongMaterial({ color: '#1d74b4', specular: '#ffd9a0', shininess: 60, normalMap: map, normalScale: new THREE.Vector2(0.22, 0.22) });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(9000, FAR_SHORE - SHORE + 60).rotateX(-Math.PI / 2), this.waterMat);
    w.position.set(this.center.x, WATER, (SHORE + FAR_SHORE) / 2); w.receiveShadow = !this.lite;
    this.scene.add(w); void n;
  }

  height(x, z) { return this.land(x, z) > 0 ? LAND : -12; }

  // The land on both banks: city blocks and streets drawn on one tile, a stone quay along the river
  buildGround() {
    const cx = this.center.x, B = 110;
    const tile = canvasTexture(256, 256, (x) => {
      x.fillStyle = '#c9c1b2'; x.fillRect(0, 0, 256, 256);
      x.fillStyle = '#b9c29a'; x.fillRect(60, 60, 60, 60); x.fillRect(150, 150, 50, 50);
      x.fillStyle = '#5d626c'; x.fillRect(0, 0, 34, 256); x.fillRect(0, 0, 256, 34);
      x.fillStyle = '#e9e4d8'; x.fillRect(34, 34, 222, 6); x.fillRect(34, 34, 6, 222); x.fillRect(250, 34, 6, 222); x.fillRect(34, 250, 222, 6);
      x.fillStyle = '#f2d98a'; for (let i = 40; i < 256; i += 24) { x.fillRect(16, i, 2, 13); x.fillRect(i, 16, 13, 2); }
    });
    const land = (z0, z1, map, c) => {
      const g = new THREE.PlaneGeometry(9000, z1 - z0).rotateX(-Math.PI / 2); g.translate(cx, LAND - 0.05, (z0 + z1) / 2);
      const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / B, -p.getZ(i) / B);
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, color: c })); m.receiveShadow = true; this.scene.add(m);
    };
    land(-3200, SHORE - 26, tile, '#ffffff'); land(SHORE - 26, SHORE, null, '#d8cbb4');
    land(FAR_SHORE, FAR_SHORE + 60, null, '#cfd8a8'); land(FAR_SHORE + 60, 4000, tile, '#f3ffe0');
    const g = [];
    const box = (x, y, z, w, h, d, c) => g.push(vcolor(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col(c)));
    for (const [z, s] of [[SHORE, 1], [FAR_SHORE, -1]]) { box(cx, -6.4, z, 9000, 12, 1.4, '#cbb899'); box(cx, -0.1, z, 9000, 0.6, 2.4, '#f1e4c8'); box(cx, -4.6, z + s, 9000, 1.2, 0.3, '#12b3a6'); }
    // the level ground the start straight, the pits and the grandstand stand on
    box(-60, -0.36, -40, 780, 0.6, 176, '#d6cfc2');
    // an island for the tower the road winds round
    const T = this.T, [a, b] = T.marks.climb;
    this.spiral = [0, 0]; let n = 0; for (let s = Math.round(a) + 150; s < b - 150; s += 5) { this.spiral[0] += T.x[s % T.N]; this.spiral[1] += T.z[s % T.N]; n++; } this.spiral = this.spiral.map((q) => q / n);
    const isle = new THREE.CylinderGeometry(62, 66, 12, 40).translate(this.spiral[0], -6, this.spiral[1]); g.push(vcolor(isle.toNonIndexed(), col('#d8cbb4')));
    const lawn = new THREE.CylinderGeometry(58, 58, 0.5, 40).translate(this.spiral[0], 0.1, this.spiral[1]); g.push(vcolor(lawn.toNonIndexed(), col('#7fae55')));
    const m = new THREE.Mesh(mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q))), new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true;
    this.scene.add(m);
  }

  // sweep a cross-section [[lat, lift], ...] along the road, whichever way up it is; colour(j, s) or a list
  sweep(prof, color, { step = this.lite ? 6 : 4, on = () => true, s0 = 0, s1 = this.T.L } = {}) {
    const T = this.T, pos = [], cols = [], idx = [], white = col('#fff');
    for (let j = 0; j < prof.length - 1; j++) {
      let run = 0;
      for (let s = s0; s <= s1 + 1e-6; s += step) {
        if (!on(s)) { run = 0; continue; }
        const b = pos.length / 3;
        sampleSky(T, s, prof[j][0], o, prof[j][1]); pos.push(o.x, o.y, o.z);
        sampleSky(T, s, prof[j + 1][0], o, prof[j + 1][1]); pos.push(o.x, o.y, o.z);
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
    const at = (s) => ((Math.floor(s) % L) + L) % L, solid = (s) => !T.gap[at(s)];
    const lev = LEVELS.map(col), white = col('#f7f5ee'), road = col(ROAD), coil = col('#c98a4a'), cream = col(CREAM), shade = col('#cfc3b0'), dark = road.clone().multiplyScalar(0.88), hot = col('#ff5a1f');
    const lc = (s) => lev[T.level[at(s)]];
    const [lip, touch] = [T.marks.lip, T.marks.touch];
    // the road: edge colour, white line, tarmac, a copper magnet rail each side, tarmac, a dashed middle
    const ramp = (s) => s > lip - 70 && s < lip, land = (s) => s > touch && s < touch + 60;
    const lat = [-W, -h + 0.35, -h + 0.75, -5.2, -4.5, -0.12, 0.12, 4.5, 5.2, h - 0.75, h - 0.35, W];
    // the dashes are their own pieces, so their ends are sharp
    const step = this.lite ? 6 : 4, six = (s) => Math.round(s / step) % 6, mid = [[-0.12, 0], [0.12, 0]];
    const dash = [this.sweep(mid, () => white, { on: (s) => solid(s) && six(s) <= 3 }), this.sweep(mid, () => road, { on: (s) => solid(s) && (six(s) >= 3 || six(s) === 0) })];
    const deck = [[lat.slice(0, 6), 0], [lat.slice(6), 6]].map(([l, j0]) => this.sweep(l.map((a) => [a, 0]), (q, s) => {
      const j = q + j0;
      if (j === 0 || j === 10) return lc(s);
      if (j === 1 || j === 9) return white;
      if (j === 3 || j === 7) return coil;
      if (ramp(s) || land(s)) return Math.floor(s / 8) % 2 ? (ramp(s) ? hot : lc(s)) : white;
      return j === 4 || j === 6 ? dark : road;
    }, { on: solid }));
    const surf = mergeGeometries([...deck, ...dash]);
    this.trackMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 8, specular: '#202020', side: THREE.DoubleSide });
    const top = new THREE.Mesh(surf, this.trackMat); top.receiveShadow = true;
    // the walls each side (open along the pit lane), and the box girder that carries it all
    const pit = (s) => { const q = at(s), a = q > L / 2 ? q - L : q; return a > P.inS - 40 && a < P.outS + 40; };
    const bits = [];
    for (const sd of [1, -1]) bits.push(this.sweep([[sd * W, 0], [sd * W, 1.0], [sd * (W + 0.45), 1.0], [sd * (W + 0.45), -1.3]], (j, s) => (j === 1 ? white : j === 0 ? cream : lc(s)), { on: (s) => solid(s) && !(sd === P.side && pit(s)) }));
    const raised = (s) => solid(s) && T.y[at(s)] > 1.5;
    bits.push(this.sweep([[W + 0.45, -1.3], [4.4, -2.9], [-4.4, -2.9], [-W - 0.45, -1.3]], (j, s) => (j === 1 ? lc(s) : j === 0 ? cream : shade), { on: raised }));
    // the two cut ends at the jump
    for (const s of [lip - 0.6, touch + 0.6]) {
      const prof = [[W + 0.45, 0], [W + 0.45, -1.3], [4.4, -2.9], [-4.4, -2.9], [-W - 0.45, -1.3], [-W - 0.45, 0]], pos = [], cols = [];
      const pt = (q) => { sampleSky(T, s, q[0], o, q[1]); pos.push(o.x, o.y, o.z); cols.push(hot.r, hot.g, hot.b); };
      for (let i = 1; i < prof.length - 1; i++) { pt(prof[0]); pt(prof[i]); pt(prof[i + 1]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); bits.push(g);
    }
    const flat = bits.map((b) => (b.index ? b.toNonIndexed() : b));
    const body = new THREE.Mesh(mergeGeometries(flat), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    body.castShadow = true; body.receiveShadow = true;
    // a line of light along the inside of each wall
    const glow = [1, -1].map((sd) => this.sweep([[sd * (W - 0.03), 0.62], [sd * (W - 0.03), 0.86]], (j, s) => lc(s).clone().lerp(white, 0.45), { on: (s) => solid(s) && !(sd === P.side && pit(s)), step: 6 }));
    this.scene.add(top, body, new THREE.Mesh(mergeGeometries(glow), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));

    // start line and grid marks (level ground)
    const chk = [], sq = T.width;
    for (let row = 0; row < 3; row++) for (let q = 0; q < sq; q++) chk.push(ribbon(T, row, row + 1, -h + q, -h + q + 1, 0.03, () => ((row + q) % 2 ? white : col('#15171c')), 1));
    for (let k = 0; k < 20; k++) { const s = -10 - k * 9, l = k % 2 ? -2.6 : 2.6; chk.push(ribbon(T, s + 1.8, s + 2.2, l - 1.1, l + 1.1, 0.03, () => white, 0.4)); }
    this.decoM = new THREE.Mesh(mergeGeometries(chk), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.decoM.receiveShadow = true; this.scene.add(this.decoM);

    this.buildGantry(); this.buildSupports(); this.buildTunnel();
  }

  buildGantry() {
    const T = this.T, h = T.half, g = new THREE.Group(), gold = new THREE.MeshLambertMaterial({ color: '#ffb81c' }), navy = new THREE.MeshLambertMaterial({ color: '#14305e' });
    const mk = (w, hh, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); q.position.set(x, y, z); q.castShadow = true; g.add(q); };
    mk(1, 10, 1, 0, 5, h + 2.4, gold); mk(1, 10, 1, 0, 5, -h - 2.4, gold); mk(1.4, 2.6, T.width + 6, 0, 9.4, 0, navy);
    const words = canvasTexture(1024, 128, (x) => { x.fillStyle = '#14305e'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#ffb81c'; x.font = '800 92px "Barlow Semi Condensed", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`${this.venue.city.toUpperCase()}  2091`, 512, 68); });
    for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.25), new THREE.MeshBasicMaterial({ map: words })); q.position.set(s * 0.72, 9.45, 0); q.rotation.y = s * Math.PI / 2; g.add(q); }
    this.lightsMat = [];
    for (let k = 0; k < 5; k++) { const m = new THREE.MeshBasicMaterial({ color: '#2a0c0c' }), l = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), m); l.position.set(-0.75, 7.5, (k - 2) * 1.4); l.rotation.y = -Math.PI / 2; g.add(l); this.lightsMat.push(m); }
    mk(0.6, 1.2, 8, 0, 7.5, 0, navy);
    this.scene.add(g);
  }

  // Painted pillars under the whole lap. One is moved along, or split into a pair of legs, where a lower
  // piece of road (or the start straight and the pits) is in its way.
  buildSupports() {
    const T = this.T, geo = [], caps = [], hoops = [], lite = this.lite, r = rng(77);
    const clear = (x, z, top, m = 14) => {
      if (z > -44 && z < 40 && x > -430 && x < 330) return false;                      // the start straight, pit lane and stand
      if (z <= -40 && z > -125 && x > -300 && x < -20) return false;                   // the paddock
      if (Math.hypot(x - this.spiral[0], z - this.spiral[1]) < 40) return false;       // the tower
      for (let i = 0; i < T.N; i += 5) if (T.y[i] < top - 3 && (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2 < m * m) return false;
      return true;
    };
    this.pillars = [];
    const pillar = (x, z, top, w = 1) => {
      const base = this.land(x, z) > 0 ? LAND - 1 : WATER - 4, H = top - base; if (H < 3) return;
      const seg = lite ? 10 : 16, rt = 2.5 * w, rb = (2.7 + H * 0.008) * w, g = new THREE.CylinderGeometry(rt, rb, H, seg, 1, true), uv = g.attributes.uv, k = Math.floor(r() * MURALS);
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (k + 0.02 + uv.getX(i) * 0.96) / MURALS, uv.getY(i) * H / 34);
      geo.push(g.translate(x, base + H / 2, z)); this.pillars.push([x, z, top]);
      caps.push(vcolor(new THREE.CylinderGeometry(rt * 1.5, rt, 1.8, seg).translate(x, top - 0.6, z), col('#ffcf5a')));
      if (base < LAND - 2) caps.push(vcolor(new THREE.CylinderGeometry(rb * 1.9, rb * 2.1, 3, seg).translate(x, WATER + 0.8, z), col('#f1e4c8')));
    };
    const slab = (a, b, w, c) => {   // a square beam between two points
      const g = new THREE.BoxGeometry(w, w, a.distanceTo(b)); M4.lookAt(b, a, UP).setPosition(va.copy(a).add(b).multiplyScalar(0.5)); caps.push(vcolor(g.applyMatrix4(M4), col(c)));
    };
    const free = (s) => { const i = ((Math.round(s) % T.N) + T.N) % T.N; return !T.gap[i] && !T.gap[(i + 8) % T.N] && !T.gap[(i - 8 + T.N) % T.N]; };
    const turned = (s) => T.uy[((Math.round(s) % T.N) + T.N) % T.N] < 0.55;
    for (let s = 0; s < T.L; s += 74) {
      if (turned(s)) continue;
      for (const d of [0, 10, -10, 20, -20, 30, -30]) {
        if (!free(s + d) || turned(s + d)) continue;
        sampleSky(T, s + d, 0, o, -2.9); if (o.y < 3) break;
        if (clear(o.x, o.z, o.y)) { pillar(o.x, o.z, o.y); break; }
        // two legs either side of the road below
        let done = false;
        for (const w of [17, 22, 28]) {
          const hx = -o.tz, hz = o.tx, a = new THREE.Vector3(o.x + hx * w, o.y - 1.6, o.z + hz * w), b = new THREE.Vector3(o.x - hx * w, o.y - 1.6, o.z - hz * w);
          if (clear(a.x, a.z, a.y) && clear(b.x, b.z, b.y)) { pillar(a.x, a.z, a.y, 0.8); pillar(b.x, b.z, b.y, 0.8); slab(a, b, 2.6, '#ffcf5a'); done = true; break; }
        }
        if (done) break;
      }
    }
    // rings that carry the road where it stands on its side or hangs upside down
    const ring = new THREE.TorusGeometry(HOOP, 0.75, lite ? 6 : 8, lite ? 28 : 44);
    let k = 0;
    for (let s = 0; s < T.L; s += 40) {
      if (!turned(s) || T.gap[s]) continue;
      sampleSky(T, s, 0, o, HOOP_UP);
      M4.makeBasis(va.set(o.wx, o.wy, o.wz), vb.set(o.ux, o.uy, o.uz), vc.set(-o.fx, -o.fy, -o.fz)).setPosition(o.x, o.y, o.z);
      hoops.push(vcolor(ring.clone().applyMatrix4(M4), col(LEVELS[k % 8])));
      if (k++ % 2 === 0 && clear(o.x, o.z, o.y - HOOP)) pillar(o.x, o.z, o.y - HOOP + 0.4, 1.1);
    }
    const tex = this.muralTex = muralTexture();
    const pm = new THREE.Mesh(mergeGeometries(geo), new THREE.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.22 })); pm.castShadow = pm.receiveShadow = true;
    const cm = new THREE.Mesh(mergeGeometries([...caps.map((g) => g.toNonIndexed()), ...hoops.map((g) => g.toNonIndexed())]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a2a18' })); cm.castShadow = true;
    this.scene.add(pm, cm);
  }

  // the one dark part of the lap: a painted tube with slots that let the low sun in
  buildTunnel() {
    const T = this.T, [a, b] = T.marks.tunnel.map(Math.round), R = 13, n = 14, a0 = -0.33, a1 = Math.PI + 0.33;
    const arc = (r) => Array.from({ length: n + 1 }, (_, i) => { const q = a0 + (a1 - a0) * i / n; return [Math.cos(q) * r, 3 + Math.sin(q) * r]; });
    const slot = (s) => (s - a) % 24 >= 18, inner = arc(R), outer = arc(R + 0.8), isTop = (j) => j >= 5 && j <= 8;
    const parts = [];
    const dk = col('#1b1f2b'), rib = col('#ffb81c'), tones = ['#12b3a6', '#2f7bf2', '#e6377a', '#ff7a2f'].map(col);
    for (let j = 0; j < n; j++) {
      const on = isTop(j) ? (s) => !slot(s + 0.01) : () => true;
      parts.push(this.sweep([inner[j], inner[j + 1]], () => dk, { s0: a, s1: b, step: 2, on }));
      parts.push(this.sweep([outer[j], outer[j + 1]], (q, s) => tones[(Math.floor((s - a) / 24) + (j >> 2)) % 4], { s0: a, s1: b, step: 2, on }));
    }
    for (const s of [a, b - 1]) parts.push(this.sweep(arc(R + 0.4).map((p) => p), () => rib, { s0: s, s1: s + 1, step: 1 }));
    const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true; this.scene.add(m);
    // light: a soft beam from each slot to the road, and the bright patch where it lands
    const pos = [], cols = [], quad = (p, k) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); cols.push(k[i], k[i] * 0.84, k[i] * 0.58); } };
    const pt = (s, l, u) => { sampleSky(T, s, l, o, u); return [o.x, o.y, o.z]; };
    for (let s = a + 18; s < b - 6; s += 24) {
      for (const d of [0, 6]) quad([pt(s + d, -4.5, 15.5), pt(s + d, 4.5, 15.5), pt(s + d - 5, 7, 0.1), pt(s + d - 5, -7, 0.1)], [0.1, 0.1, 0.015, 0.015]);
      quad([pt(s - 6, -7, 0.06), pt(s - 6, 7, 0.06), pt(s + 1, 7, 0.06), pt(s + 1, -7, 0.06)], [0.3, 0.3, 0.3, 0.3]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    this.scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })));
  }

  // the crowd sits beside the start straight, in two stands: never under the road that crosses above
  buildStands(r) {
    const T = this.T, P = T.pit, sd = P.side, l = -sd * (T.half + this.runoff + 3);
    this.standCorners = []; const rows = this.lite ? 10 : 13;
    const over = []; for (let i = 0; i < T.N; i += 4) if (T.y[i] > 20 && T.z[i] > 0 && T.z[i] < 45 && T.x[i] > -320 && T.x[i] < 260) over.push(T.x[i]);
    const x0 = Math.min(...over) - 22, x1 = Math.max(...over) + 22, specs = [];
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
    for (let x = -1500; x < 2100; x += this.lite ? 26 : 15) { if (open(x, SHORE - 14, 16)) spots.push([x + r.range(-3, 3), SHORE - 14 + r.range(-4, 4), r.range(0.8, 1.25)]); if (r() < 0.7) spots.push([x + r.range(-6, 6), FAR_SHORE + r.range(14, 54), r.range(0.9, 1.5)]); }
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; spots.push([this.spiral[0] + Math.cos(a) * 49, this.spiral[1] + Math.sin(a) * 49, 0.9]); }
    const im = new THREE.InstancedMesh(treeGeo('round', !this.lite, 5), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), spots.length), c = new THREE.Color();
    spots.forEach(([x, z, s], i) => { Q.setFromAxisAngle(UP, i); im.setMatrixAt(i, M4.compose(va.set(x, LAND, z), Q, vb.setScalar(s))); im.setColorAt(i, c.setHSL(0, 0, r.range(0.82, 1.12))); });
    im.castShadow = !this.lite; this.scene.add(im); void T;
    this.buildNature(r);
  }

  buildNature(r) {
    const ok = (x, z) => z > SHORE + 24 && z < FAR_SHORE - 24 && this.dist(x, z) > 34 && Math.hypot(x - this.spiral[0], z - this.spiral[1]) > 90;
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

  // Where the buildings go (World.buildKitCity draws them): blocks between the streets, brick and gold, tall by
  // the river and lower behind; never touching the road, though the road may pass over a low roof
  placeCity(D) {
    const T = this.T, r = rng(hashString('sky-city')), out = [], lite = this.lite, B = 110;
    const by = (f) => D.filter(f), tall = by((d) => d.size === 'tall'), mid = by((d) => d.size === 'mid'), low = by((d) => d.size === 'low'), all = mid.length ? mid : D;
    const brick = ['#c9684a', '#b5583a', '#d98a5b', '#e2a36f'], gold = ['#f2c14e', '#ffd37a', '#e8b04a'], cream = ['#fbf1dc', '#f3e3c3', '#fffaf0'], sea = ['#7fd0c8', '#8fc3ee'];
    const pick = (l) => l[Math.floor(r() * l.length)];
    const room = (x, z, rad, top) => { for (let i = 0; i < T.N; i += 6) { const d = Math.hypot(T.x[i] - x, T.z[i] - z); if (d < rad + 15 && top > T.y[i] - 9) return false; } return !(this.pillars || []).some(([a, b]) => Math.hypot(a - x, b - z) < rad + 5); };
    const put = (x, z, d, h, paint, far) => {
      const sy = clamp(h / d.h, d.s[0], d.s[1]), sxz = r.range(0.92, 1.05), rad = Math.hypot(d.w, d.d) * 0.5 * sxz;
      if (!far && !room(x, z, rad * 0.86, d.h * sy)) return false;
      out.push({ x, z, d, sxz, sy, rad, rot: r() < 0.5 ? 0 : Math.PI / 2, paint, tint: r() * 0.9, near: this.dist(x, z) }); return true;
    };
    // the tower the spiral climbs round
    const st = D.find((d) => d.name === 'stepped_tower') || tall[0] || D[0]; put(this.spiral[0], this.spiral[1], st, st.h * 1.3, '#ffcf5a', true);
    const colsN = lite ? 15 : 24, rowsN = lite ? 6 : 9;
    for (let j = 0; j < rowsN; j++) for (let i = -10; i < colsN - 4; i++) {
      const cx = i * B + 62, cz = -(j * B + 48);                       // block centres on the ground tile
      if (cz > -140 && cx > -360 && cx < 290) continue;                // the start, the pits and the paddock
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

  // ---- the cars -------------------------------------------------------------------------------------------
  buildCars() {
    super.buildCars();
    this.carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.35, envMapIntensity: 1.1, side: THREE.DoubleSide });
    // the safety car is the same kind of machine, in silver
    this.scene.remove(this.scCar); this.scCar = new THREE.Group();
    const b = new THREE.Mesh(skyCarGeometry('#dfe4ea', '#ff8a1f', CAR_SCALE), this.carMat); b.castShadow = true; this.scCar.add(b);
    [0.35, -0.35].forEach((z, k) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.4), this.scLamps[k]); l.position.set(-0.3, 1.32, z * CAR_SCALE); this.scCar.add(l); });
    this.scCar.visible = false; this.scene.add(this.scCar);
    const inst = (g, m, n) => { const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.carGroup.add(im); return im; };
    const add = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.fx = {
      spine: inst(new THREE.BoxGeometry(0.2, 0.05, 0.13).scale(CAR_SCALE, CAR_SCALE, CAR_SCALE), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 24 * 8),
      skirt: inst(skirtGeometry(CAR_SCALE), new THREE.MeshLambertMaterial({ color: '#ffb81c', emissive: '#5a3a00' }), 24),
      jet: inst(new THREE.ConeGeometry(0.2, 1.7, 8, 1, true).translate(0, -0.85, 0).rotateX(Math.PI).translate(0, -1.7, 0).scale(CAR_SCALE, CAR_SCALE, CAR_SCALE), add('#8fd4ff', 0.3), 24 * 4),
      hover: inst(new THREE.PlaneGeometry(4.6, 2.5).rotateX(-Math.PI / 2).scale(CAR_SCALE, 1, CAR_SCALE), Object.assign(add('#5fdcff', 0.5), { map: glowTexture() }), 24),
      fan: inst(new THREE.CircleGeometry(0.36, 20).rotateY(-Math.PI / 2).scale(CAR_SCALE, CAR_SCALE, CAR_SCALE), add('#6fe6ff', 0.8), 24),
    };
    this.fx.spine.setColorAt(0, col('#fff')); this.fx.fan.setColorAt(0, col('#fff'));
  }
  carGeo(t) {
    const key = t.c1 + t.c2;
    if (!this.geoCache.has(key)) this.geoCache.set(key, skyCarGeometry(t.c1, t.c2, CAR_SCALE));
    return this.geoCache.get(key);
  }
  applyModel() {}   // every team flies the 2091 body; the garage's cars belong to the other races
  setCars(cars) {
    if (!this.env) { this.env = skyEnv(this.renderer, this); this.carMat.envMap = this.env.texture; }
    super.setCars(cars);
    for (const c of this.carObjs.values()) c.rl.position.set(-2.35 * CAR_SCALE, 1.05 * CAR_SCALE, 0);
  }
  setTeams(teams) {
    super.setTeams(teams);
    // no tires in 2091: the crew change battery packs, on the same stacks and trolleys
    const t = this.paddock.tyres; if (!t) return;
    const g = [vcolor(new THREE.BoxGeometry(0.62, 0.26, 0.5), col('#262b35')), vcolor(new THREE.BoxGeometry(0.64, 0.09, 0.52), col('#ffffff'))];
    t.geometry = mergeGeometries(g);
  }

  // put a car on the road at o (sampleSky), turned by yaw, whichever way up the road is
  seat(ob, c, p, yaw, dt) {
    const g = ob.group, i = Math.floor(((c ? c.dist : 0) % this.T.L + this.T.L) % this.T.L), T = this.T;
    let up = c && (c.pit || c.dnf) ? (c.stopT > 0 ? 0.3 : 0.08) : 0.22;
    if (c && c.landT !== undefined && !c.dnf) { ob.bump = c.landT !== ob.landT ? 1 : Math.max(0, (ob.bump || 0) - dt * 2.2); ob.landT = c.landT; up += 0.16 * Math.sin((1 - ob.bump) * 14) * ob.bump; }
    M4.makeBasis(va.set(p.fx, p.fy, p.fz), vb.set(p.ux, p.uy, p.uz), vc.set(p.wx, p.wy, p.wz));
    Q.setFromRotationMatrix(M4).multiply(Qy.setFromAxisAngle(UP, -yaw));
    // in the air the nose lags the path a little; short of charge the car rocks
    ob.air = (ob.air || 0) + ((c && T.gap[i] ? 1 : 0) - (ob.air || 0)) * Math.min(1, dt * 5);
    if (ob.air > 0.01) Q.multiply(Qy.setFromAxisAngle(vc.set(c.short ? 0.8 : 0, 0, 1).normalize(), ob.air * (c.short ? Math.sin(performance.now() / 90) * 0.09 : 0.035)));
    ob.hold = (ob.hold || 0) + ((c && (T.hold[i] || T.hold[(i + 40) % T.N]) ? 1 : 0) - (ob.hold || 0)) * Math.min(1, dt * 4);
    g.position.set(p.x + p.ux * up, p.y + p.uy * up, p.z + p.uz * up); g.quaternion.copy(Q);
  }
  above(v, g, h) { v.set(0, 1, 0).applyQuaternion(g.quaternion); if (v.y < 0) h = 1.6; v.multiplyScalar(h).add(g.position); }
  under(m, g) { m.position.set(0, -0.1, 0).applyQuaternion(g.quaternion).add(g.position); m.quaternion.copy(g.quaternion); }

  update(race, alpha, dt, camera, sel, mine, tags, opts = {}) {
    super.update(race, alpha, dt, camera, sel, mine, tags, opts);
    const F = this.fx, now = performance.now(), T = this.T, c3 = this.fxC ||= new THREE.Color(), S = CAR_SCALE;
    let n = 0, sp = 0, jt = 0, sk = 0;
    for (const ob of this.carObjs.values()) {
      const c = ob.car, g = ob.group; if (!g.visible) continue;
      g.updateMatrix(); const base = g.matrix, kick = c.dnf ? -1 : kickOf(c), pw = kick < 0 ? 0 : KICKS[kick] / 20, bat = c.dnf ? 0 : Math.ceil(clamp(c.ers ?? 1, 0, 1) * 8);
      // the eight lights: the battery left, or the eight kicks of a boost as they fire
      for (let k = 0; k < 8; k++) {
        F.spine.setMatrixAt(sp, M4.makeTranslation(SPINE[k][0] * S, SPINE[k][1] * S, 0).premultiply(base));
        if (kick >= 0) c3.set(k === kick ? (now % 160 < 110 ? '#ffffff' : '#ffb81c') : k < kick ? '#4a2c00' : '#ff9d1f'); else c3.set(k < bat ? (bat <= 2 ? '#ff4a3a' : '#46f0ff') : '#12242c');
        F.spine.setColorAt(sp++, c3);
      }
      const v = clamp(c.v / 90, 0, 1);
      F.hover.setMatrixAt(n, M4.makeTranslation(-0.1, -0.12, 0).premultiply(base));
      F.fan.setMatrixAt(n, M4.makeTranslation(-2.47 * S, 0.6 * S, 0).premultiply(base)); F.fan.setColorAt(n++, c3.set('#6fe6ff').multiplyScalar(0.25 + 0.45 * v).lerp(col('#ffd27a'), pw));
      if (ob.hold > 0.03) F.skirt.setMatrixAt(sk++, M4.compose(va.set(0, 0.16 * S, 0), Q.identity(), vb.set(1, ob.hold * 1.05, 1)).premultiply(base));
      if (ob.air > 0.05 && !c.dnf) for (const [x, z] of [[1.7, 0.75], [1.7, -0.75], [-1.6, 0.8], [-1.6, -0.8]]) {
        const f = ob.air * 0.6 * (0.65 + 0.35 * Math.sin(now / 23 + x * 9 + z * 5 + c.i)) * (c.short ? 0.35 : 1);
        F.jet.setMatrixAt(jt++, M4.compose(va.set(x * S, 0.12 * S, z * S), Q.identity(), vb.set(1, f, 1)).premultiply(base));
      }
    }
    F.spine.count = sp; F.skirt.count = sk; F.jet.count = jt; F.hover.count = F.fan.count = n;
    for (const im of Object.values(F)) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    const nm = this.waterMat.normalMap; nm.offset.x += dt * 0.006; nm.offset.y += dt * 0.004; void T;
  }
  boxPoint(b, lat = 0) { return super.boxPoint(b, lat); }
  dispose() { this.env?.dispose(); this.muralTex?.dispose(); super.dispose(); }
}
