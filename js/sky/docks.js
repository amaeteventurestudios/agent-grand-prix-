// What stands at the three stops: numbered bays for the cars, floating docks with a ramp down from the pier and
// a finger beside each boat, and the platforms the aircraft use, off the road, with a numbered and lit pad each.
// Where everything goes comes from js/sky/stops.js, so what you see is where the machines really stop.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vcolor } from '../world.js';
import { sampleSky, PITCH, ROWS, WATER_Y } from './skytrack.js';
import { STOPS, FLOAT, PADS } from './stops.js';

const o = {}, D = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), C = new THREE.Color();
const col = (h) => new THREE.Color(h);
const WOOD = '#b98f5f', TRIM = '#f4f1e8', STEEL = '#8d96a3', DARK = '#3a4049', DECK = '#59606b', SAFE = '#ffc21a', PALE = '#d9d6cd';
export const PAD_R = 3.75;

export function buildStops(world) {
  const T = world.T, solid = [], light = [], faces = [], H = STOPS.map((c) => ({ ...c, ...T.stops[c.id] }));
  const at = (h, row, sd, ds, lat, y = 0) => { sampleSky(T, h.s + PITCH * row + ds, sd * lat, o, y); return new THREE.Vector3(o.x, o.y, o.z); };
  // a beam whose top face runs from a to b
  const beam = (a, b, w, t, c, list = solid) => {
    const f = b.clone().sub(a), len = f.length(); f.divideScalar(len); const s = new THREE.Vector3().crossVectors(f, UP).normalize(), u = new THREE.Vector3().crossVectors(s, f);
    list.push(vcolor(new THREE.BoxGeometry(len, t, w).translate(0, -t / 2, 0).applyMatrix4(M.makeBasis(f, u, s).setPosition(a.clone().add(b).multiplyScalar(0.5))), col(c)).toNonIndexed());
  };
  const post = (p, h, r, c, list = solid) => list.push(vcolor(new THREE.CylinderGeometry(r, r, h, 8).translate(p.x, p.y + h / 2, p.z), col(c)).toNonIndexed());
  const lamp = (p, c = '#fff2c4', r = 0.14) => light.push(vcolor(new THREE.SphereGeometry(r, 8, 6).translate(p.x, p.y, p.z), col(c)).toNonIndexed());
  const rail = (a, b, c = TRIM) => {   // a handrail with posts, a metre high
    const up = (p, h) => p.clone().addScaledVector(UP, h), n = Math.max(1, Math.round(a.distanceTo(b) / 2.4));
    beam(up(a, 1.05), up(b, 1.05), 0.08, 0.08, c); beam(up(a, 0.55), up(b, 0.55), 0.05, 0.05, c); for (let i = 0; i <= n; i++) post(a.clone().lerp(b, i / n), 1.05, 0.045, c);
  };
  // a flat piece on a deck: a line between two points, or a ring
  const line = (a, b, w, c, list = solid) => beam(a.clone().addScaledVector(UP, 0.025), b.clone().addScaledVector(UP, 0.025), w, 0.02, c, list);
  const disc = (p, r0, r1, c, list = solid, y = 0.03) => list.push(vcolor((r0 ? new THREE.RingGeometry(r0, r1, 40) : new THREE.CircleGeometry(r1, 40)).rotateX(-Math.PI / 2).translate(p.x, p.y + y, p.z), col(c)).toNonIndexed());
  // the driver's number, readable from the way they arrive
  const number = (p, dir, n, size) => {
    const f = dir.clone().setY(0).normalize(), s = new THREE.Vector3().crossVectors(f, UP), g = new THREE.PlaneGeometry(size * 1.25, size), uv = g.attributes.uv, u0 = (n % 5) / 5, v0 = 1 - (Math.floor(n / 5) + 1) / 4;
    for (let i = 0; i < 4; i++) uv.setXY(i, u0 + uv.getX(i) / 5, v0 + uv.getY(i) / 4);
    faces.push(g.applyMatrix4(M.makeBasis(s, f, UP).setPosition(p.x, p.y + 0.06, p.z)).toNonIndexed());
  };
  const heading = (h, row, sd, turn) => { const a = at(h, row, sd, 0, 12), b = at(h, row, sd, Math.cos(turn * D), 12 + Math.sin(turn * D)); return b.sub(a); };
  const pads = [];
  const pad = (p, dir, i, stop) => { disc(p, 0, PAD_R, '#2c3138'); disc(p, PAD_R - 0.28, PAD_R, TRIM, solid, 0.04); disc(p, 2.15, 2.27, SAFE, solid, 0.04); number(p, dir, i, 2.7); pads.push({ p: p.clone(), i, stop }); };
  const car = (h, row, sd, q, i) => {     // a marked bay for a car: two lines, a stop bar and the number behind it
    const a = q.turn * D, on = (x, z) => at(h, row, sd, x * Math.cos(a) - z * Math.sin(a), q.lat + x * Math.sin(a) + z * Math.cos(a));
    for (const z of [-1.95, 1.95]) line(on(-3.6, z), on(3.6, z), 0.16, TRIM); line(on(3.75, -2), on(3.75, 2), 0.22, SAFE); number(on(-5.1, 0), on(1, 0).sub(on(0, 0)), i, 1.5);
  };
  const each = (f) => { for (let row = 0; row < ROWS; row++) for (const sd of [-1, 1]) f(row, sd, row * 2 + (sd > 0 ? 1 : 0)); };

  // --- the two docks ---
  for (const h of [H[0], H[1]]) {
    const gate = h.id === 'out' ? -3.1 : 4.6, last = ROWS - 1, c = h.id === 'out' ? h.wait : h.berth, inner = 21.1, outer = 23.7;
    for (const sd of [-1, 1]) {
      // the long floating walkway, its yellow edge, and the piles that hold it
      const a = at(h, 0, sd, -11, (inner + outer) / 2, FLOAT), b = at(h, last, sd, 12, (inner + outer) / 2, FLOAT); beam(a, b, outer - inner, 0.35, WOOD); beam(a.clone().addScaledVector(UP, -0.35), b.clone().addScaledVector(UP, -0.35), outer - inner - 0.3, 0.55, DARK);
      for (const l of [inner + 0.08, outer - 0.08]) line(at(h, 0, sd, -11, l, FLOAT), at(h, last, sd, 12, l, FLOAT), 0.14, SAFE);
      for (let x = -11; x <= PITCH * last + 12; x += 1.6) line(at(h, 0, sd, x, inner + 0.2, FLOAT), at(h, 0, sd, x, outer - 0.2, FLOAT), 0.05, '#8f6c45');
      for (let row = 0; row <= last; row++) { const p = at(h, row, sd, gate + (h.id === 'out' ? 5.5 : -5.5), inner - 0.35, FLOAT); p.y = WATER_Y - 4; post(p, 7.2, 0.28, STEEL); p.y = WATER_Y + 3.2; lamp(p, '#ffe9ad', 0.3); }
      // the edge of the pier: a kerb, and a rail with a gap at each ramp
      const e = h.width - 0.15; beam(at(h, 0, sd, -22, e, 0.28), at(h, last, sd, 22, e, 0.28), 0.3, 0.3, SAFE);
      for (let row = -1; row <= last; row++) rail(at(h, row, sd, row < 0 ? gate + PITCH - 14 - 6 : gate + 1.05, e, 0.28), at(h, row, sd, row === last ? gate + 12 : gate + PITCH - 1.05, e, 0.28));
    }
    each((row, sd, i) => {
      // the ramp down to the water, with rails and grip bars
      const top = at(h, row, sd, gate, h.width - 0.35, 0.3), low = at(h, row, sd, gate, inner + 0.25, FLOAT + 0.04); beam(top, low, 1.9, 0.16, STEEL);
      for (let k = 1; k < 11; k++) { const p = top.clone().lerp(low, k / 11), s = at(h, row, sd, gate + 0.8, 10).sub(at(h, row, sd, gate, 10)); beam(p.clone().add(s).addScaledVector(UP, 0.04), p.clone().sub(s).addScaledVector(UP, 0.04), 0.09, 0.05, SAFE); }
      for (const x of [-0.9, 0.9]) rail(at(h, row, sd, gate + x, h.width + 0.1, 0.25), at(h, row, sd, gate + x, inner + 0.1, FLOAT + 0.04));
      // the finger beside each boat: along the hull where they step aboard, between the boats where they land nose in
      const t = c.turn * D, on = (x, z, y) => at(h, row, sd, x * Math.cos(t) - z * Math.sin(t), c.lat + x * Math.sin(t) + z * Math.cos(t), y);
      const f = h.id === 'out' ? [on(-6.0, -2.35, FLOAT), on(-0.45, -2.35, FLOAT)] : [on(10.5, 4.5, FLOAT), on(-1.5, 4.5, FLOAT)];
      beam(...f, 1.15, 0.3, WOOD); beam(f[0].clone().addScaledVector(UP, -0.3), f[1].clone().addScaledVector(UP, -0.3), 0.9, 0.5, DARK);
      const p = f[1].clone(); lamp(p.addScaledVector(UP, 0.18), '#7dffd0', 0.16);
      number(at(h, row, sd, h.id === 'out' ? -0.4 : 1.6, (inner + outer) / 2, FLOAT), heading(h, row, sd, 90).negate(), i, 1.5);
      if (h.id === 'out') car(h, row, sd, h.berth, i); else pad(at(h, row, sd, 0, h.wait.lat), heading(h, row, sd, 0), i, 1);
    });
  }
  // --- the landing platform: a deck along each side of the road, above it, with steps down to the cars ---
  {
    const h = H[2], last = ROWS - 1, x0 = h.width + 0.05, x1 = 25.2, a0 = -9, a1 = 9.5;
    for (const sd of [-1, 1]) {
      const m = (x0 + x1) / 2, a = at(h, 0, sd, a0, m, PADS), b = at(h, last, sd, a1, m, PADS); beam(a, b, x1 - x0, 0.5, DECK); beam(at(h, 0, sd, a0, m + 0.6, PADS - 0.5), at(h, last, sd, a1, m + 0.6, PADS - 0.5), x1 - x0 - 1.8, 0.9, PALE);
      beam(at(h, 0, sd, a0, x0 + 0.12, PADS), at(h, last, sd, a1, x0 + 0.12, PADS), 0.24, 2.4, PALE);
      for (const l of [x0 + 0.2, x1 - 0.2]) line(at(h, 0, sd, a0, l, PADS), at(h, last, sd, a1, l, PADS), 0.3, SAFE);
      rail(at(h, 0, sd, a0, x1 - 0.1, PADS), at(h, last, sd, a1, x1 - 0.1, PADS)); for (const [r, x] of [[0, a0], [last, a1]]) rail(at(h, r, sd, x, x0 + 0.6, PADS), at(h, r, sd, x, x1 - 0.1, PADS));
      for (let row = -1; row <= last; row++) rail(at(h, row, sd, row < 0 ? PITCH + a0 : 3.1, x0 + 0.12, PADS), at(h, row, sd, row === last ? a1 : PITCH + 0.9, x0 + 0.12, PADS));
      // ribs that carry it, out from the box under the road
      for (let x = -4; x < PITCH * ROWS; x += PITCH) { const q = at(h, 0, sd, x, x1 - 0.8, PADS - 1.4), r = at(h, 0, sd, x, 5, -2.6); beam(q, r, 0.9, 0.9, PALE); }
    }
    each((row, sd, i) => {
      for (let k = 0; k < 4; k++) beam(at(h, row, sd, 1.05, x0 - 0.2 - k * 0.36, PADS - 0.3 * (k + 1) + 0.0), at(h, row, sd, 2.95, x0 - 0.2 - k * 0.36, PADS - 0.3 * (k + 1)), 0.38, 0.3 * (4 - k) - 0.29, k % 2 ? TRIM : SAFE);
      pad(at(h, row, sd, 0, h.berth.lat, PADS), heading(h, row, sd, 0), i, 2); car(h, row, sd, h.wait, i);
    });
  }
  const mesh = (list, mat) => { const m = new THREE.Mesh(mergeGeometries(list), mat); world.scene.add(m); return m; };
  const s = mesh(solid, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); s.castShadow = s.receiveShadow = true;
  mesh(light, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 820; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 800 190px "Barlow Semi Condensed", system-ui, sans-serif';
  for (let i = 0; i < 20; i++) x.fillText(String(i + 1), (i % 5) * 256 + 122, Math.floor(i / 5) * 205 + 110);
  const map = new THREE.CanvasTexture(cv); map.anisotropy = 8; mesh(faces, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: '#fff6df', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  return new Pads(world.scene, pads);
}

// the ring of light round each pad: white at rest, bright and pulsing on the pad your driver is coming to
class Pads {
  constructor(scene, list) {
    this.list = list; this.t = 0; const n = list.length;
    this.ring = new THREE.InstancedMesh(new THREE.TorusGeometry(PAD_R + 0.12, 0.1, 6, 44).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), n);
    this.glow = new THREE.InstancedMesh(new THREE.RingGeometry(PAD_R - 0.1, PAD_R + 1.0, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n); this.glow.renderOrder = 2;
    list.forEach((q, i) => { M.makeTranslation(q.p.x, q.p.y + 0.1, q.p.z); this.ring.setMatrixAt(i, M); this.glow.setMatrixAt(i, M); this.ring.setColorAt(i, C.set('#fff')); this.glow.setColorAt(i, C); });
    for (const m of [this.ring, this.glow]) { m.frustumCulled = false; scene.add(m); }
  }
  update(dt, mine) {
    this.t += dt; const p = 0.5 + 0.5 * Math.sin(this.t * 6);
    this.list.forEach((q, i) => { const on = q.i === mine; this.ring.setColorAt(i, on ? C.setRGB(0.4, 2.1, 1.1) : C.setRGB(1.1, 1.0, 0.8)); this.glow.setColorAt(i, on ? C.setRGB(0.1, 0.75, 0.35).multiplyScalar(0.5 + 0.5 * p) : C.setRGB(0.16, 0.13, 0.07)); });
    this.ring.instanceColor.needsUpdate = this.glow.instanceColor.needsUpdate = true;
  }
}
