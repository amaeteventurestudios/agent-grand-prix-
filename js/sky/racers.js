// The people at the changes: one racer waits beside each machine, the one arriving climbs out, runs over with
// the power pack and hands it on, and the next racer climbs in. Simple figures drawn together (instancing).
import * as THREE from 'three';
import { clamp } from '../rng.js';

const SIZE = 1.3, UP = new THREE.Vector3(0, 1, 0);
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const M = new THREE.Matrix4(), B = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(SIZE, SIZE, SIZE), C = new THREE.Color();
const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10).translate(0, -len / 2, 0);

export class Racers {
  constructor(parent, cap = 90) {
    const mk = (g, n, o = {}) => {
      const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.55, ...o }), cap * n);
      im.frustumCulled = false; im.count = 0; im.castShadow = true; im.setColorAt(0, C.set('#fff')); parent.add(im); return im;
    };
    this.cap = cap;
    this.im = {
      body: mk(new THREE.CapsuleGeometry(0.19, 0.4, 5, 12).scale(0.95, 1, 1.35).translate(0, 1.2, 0), 1),
      leg: mk(limb(0.115, 0.7), 2), arm: mk(limb(0.08, 0.48), 2),
      boot: mk(new THREE.BoxGeometry(0.27, 0.1, 0.12).translate(0.05, -0.82, 0), 2, { roughness: 0.8 }),
      helmet: mk(new THREE.SphereGeometry(0.17, 16, 12).scale(1.08, 1, 1).translate(0, 1.72, 0), 1, { roughness: 0.2 }),
      visor: mk(new THREE.SphereGeometry(0.178, 16, 6, Math.PI * 0.62, Math.PI * 0.76, 1.15, 0.62).scale(1.08, 1, 1).translate(0, 1.72, 0), 1, { roughness: 0.05, metalness: 0.7 }),
    };
    this.begin();
  }
  begin() { this.n = 0; }

  // at: where the feet are; yaw: which way they face; run: how far they have run (0 stands still); reach: arms
  // held out in front, 0 to 1; sit: legs forward, 0 to 1
  add(at, yaw, { c1, c2 }, { run = 0, reach = 0, sit = 0 } = {}) {
    if (this.n >= this.cap) return;
    const n = this.n++, I = this.im, sw = run ? Math.sin(run * 2.5) : 0, bob = run ? Math.abs(Math.cos(run * 2.5)) * 0.07 : 0;
    Q.setFromAxisAngle(UP, yaw); B.compose(M4p.copy(at).addScaledVector(UP, bob - sit * 0.6), Q, S);
    if (run) B.multiply(M.makeRotationZ(-0.16));
    const set = (im, i, m, c) => { im.setMatrixAt(i, m); im.setColorAt(i, C.set(c)); };
    set(I.body, n, B, c1); set(I.helmet, n, B, c2 === '#17181b' ? '#f4f1ea' : c2); set(I.visor, n, B, '#14161a');
    for (const k of [0, 1]) {
      const sd = k ? 1 : -1, a = sw * sd;
      L.copy(B).multiply(M.makeTranslation(0, 0.9, sd * 0.11)).multiply(M.makeRotationZ(a * 0.7 + sit * 1.35)); set(I.leg, n * 2 + k, L, c1); set(I.boot, n * 2 + k, L, '#1a1b1f');
      L.copy(B).multiply(M.makeTranslation(0, 1.45, sd * 0.31)).multiply(M.makeRotationZ(run && !reach ? -a * 0.9 + 0.25 : reach * 1.35)); set(I.arm, n * 2 + k, L, c1);
    }
  }
  end() {
    for (const [k, im] of Object.entries(this.im)) { im.count = this.n * (k === 'leg' || k === 'arm' || k === 'boot' ? 2 : 1); im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
}
const M4p = new THREE.Vector3();
export { smooth };
