// Things that move for a moment: the car's air jets in the jump and the sparks when it lands, and the rings the
// aircraft fly through, which light up one after the other.
import * as THREE from 'three';
import { clamp } from '../rng.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), V = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), C = new THREE.Color();

// soft white air, as sprites that grow and fade
export class Air {
  constructor(scene, cap = 520) {
    this.cap = cap; this.k = 0; this.p = Array.from({ length: cap }, () => ({ life: 0, age: 1, x: new THREE.Vector3(), v: new THREE.Vector3(), s: 1, a: 1 }));
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); this.al = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('at', this.at); g.setAttribute('al', this.al); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 at; attribute vec2 al; varying vec2 vU; varying float vA; void main(){ vU = uv - 0.5; vA = al.x; float c = cos(al.y), s = sin(al.y); vec2 q = mat2(c, s, -s, c) * position.xy * at.w; vec4 m = modelViewMatrix * vec4(at.xyz, 1.0); m.xy += q; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 vU; varying float vA; void main(){ float r = length(vU) * 2.0, a = atan(vU.y, vU.x); float edge = 0.78 + 0.12 * sin(a * 3.0 + 1.0) + 0.08 * sin(a * 7.0); float k = smoothstep(edge, 0.05, r); gl_FragColor = vec4(mix(vec3(0.86, 0.9, 0.97), vec3(1.0), k), k * vA); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; scene.add(this.mesh);
  }
  puff(x, v, size, life, a = 0.8, fall = 0) { const p = this.p[this.k++ % this.cap]; p.x.copy(x); p.v.copy(v); p.s = size; p.life = life; p.age = 0; p.a = a; p.r = Math.random() * 6.28; p.g = fall; }
  update(dt) {
    let n = 0;
    for (const p of this.p) {
      if (p.age >= p.life) continue;
      p.age += dt; if (p.age >= p.life) continue;
      p.v.multiplyScalar(Math.exp(-dt * 1.5)); p.v.y -= (p.g || 0) * dt; p.x.addScaledVector(p.v, dt); const t = p.age / p.life;
      this.at.setXYZW(n, p.x.x, p.x.y, p.x.z, p.s * (0.45 + 2.3 * Math.sqrt(t))); this.al.setXY(n++, p.a * Math.min(1, t * 12) * (1 - t) ** 1.4, p.r + t * 0.8);
    }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; this.at.needsUpdate = this.al.needsUpdate = true;
  }
}

// bright streaks that fall and skip off the road
export class Sparks {
  constructor(scene, cap = 420) {
    this.cap = cap; this.k = 0; this.p = Array.from({ length: cap }, () => ({ life: 0, age: 1, x: new THREE.Vector3(), v: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), h: 0 }));
    this.im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), cap);
    this.im.setColorAt(0, C.set('#fff')); this.im.frustumCulled = false; this.im.count = 0; this.im.renderOrder = 5; scene.add(this.im);
  }
  add(x, v, up, h, life) { const p = this.p[this.k++ % this.cap]; p.x.copy(x); p.v.copy(v); p.up.copy(up); p.h = h; p.life = life; p.age = 0; }
  update(dt) {
    let n = 0;
    for (const p of this.p) {
      if (p.age >= p.life) continue;
      p.age += dt; if (p.age >= p.life) continue;
      p.v.addScaledVector(p.up, -16 * dt); p.x.addScaledVector(p.v, dt); let up = p.v.dot(p.up); p.h += up * dt; if (p.h < 0.02 && up < 0) { p.v.addScaledVector(p.up, -1.45 * up); p.h = 0.02; }
      const s = p.v.length(), t = p.age / p.life; Q.setFromUnitVectors(X, V.copy(p.v).divideScalar(s || 1));
      this.im.setMatrixAt(n, M.compose(p.x, Q, S.set(clamp(s * 0.03, 0.12, 1.4) * (1 - 0.6 * t), 1.1 - t, 1.1 - t))); this.im.setColorAt(n++, t < 0.12 ? C.setRGB(1, 0.92, 0.6) : C.setRGB(1, 0.62 - 0.5 * t, 0.1 - 0.08 * t));
    }
    this.im.count = n; this.im.visible = n > 0; this.im.instanceMatrix.needsUpdate = this.im.instanceColor.needsUpdate = true;
  }
}

// The jump: two short puffs from under the car to hold it up, then a longer blast that lets it down gently
const NOZZLES = [[1.9, 0.12, 0.95], [1.9, 0.12, -0.95], [-1.8, 0.12, 0.95], [-1.8, 0.12, -0.95]], PUFFS = [0.16, 0.44];
export function jets(air, sparks, ob, g, scale, f, v, dt, landed) {
  const up = V.set(0, 1, 0).applyQuaternion(g.quaternion).clone(), fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(g.quaternion), x = new THREE.Vector3(), q = new THREE.Vector3();
  // how fast it really moves through the world (the path is longer than the ground under it)
  const pace = ob.jetAt && dt > 0 ? Math.min(v * 1.3, ob.jetAt.distanceTo(g.position) / dt) : v; (ob.jetAt ||= new THREE.Vector3()).copy(g.position);
  const blow = (n, down, size, life, a) => { for (const z of NOZZLES) for (let k = 0; k < n; k++) { P.set(z[0], z[1], z[2]).multiplyScalar(scale).applyQuaternion(g.quaternion).add(g.position); q.copy(fwd).multiplyScalar(pace * (0.94 + Math.random() * 0.05)).addScaledVector(up, -down * (0.6 + Math.random() * 0.8)).add(x.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(down * 0.35)); P.addScaledVector(q, -dt * (1 + Math.random())); air.puff(P, q, size * (0.8 + Math.random() * 0.5), life * (0.7 + Math.random() * 0.6), a); } };
  if (f >= 0 && dt > 0) {
    for (const p of PUFFS) if (f >= p && f < p + 0.07) blow(4, 11, 0.9, 0.75, 0.95);
    if (f > 0.76) blow(3, 13, 0.85 + 0.6 * (f - 0.76) / 0.24, 0.5, 0.8);
  }
  if (landed && dt > 0) ob.scrape = 0.55;
  if (ob.scrape > 0 && dt > 0) {
    const n = ob.scrape > 0.42 ? 24 : 6; ob.scrape -= dt;
    for (let k = 0; k < n; k++) {
      const z = NOZZLES[2 + (k & 1)]; P.set(z[0] - 0.3, 0.03, z[2] * 0.75).multiplyScalar(scale).applyQuaternion(g.quaternion).add(g.position);
      q.copy(fwd).multiplyScalar(v * (0.55 + Math.random() * 0.4)).addScaledVector(up, 1.5 + Math.random() * 6).add(x.set(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(9)); P.addScaledVector(q, -dt); sparks.add(P, q, up, 0.05, 0.35 + Math.random() * 0.5);
    }
    if (ob.scrape > 0.42) blow(2, 5, 0.9, 0.6, 0.45);
  }
  ob.jumpF = f;
}

// the rings: a thin frame each, and a light that only the next one has. Flying through sets it off
export class Rings {
  constructor(scene, list, r = 24) {
    this.list = list; this.flash = list.map(() => 0); this.on = list.map(() => 0);
    const mk = (tube, m) => { const im = new THREE.InstancedMesh(new THREE.TorusGeometry(r, tube, 10, 72), m, list.length); im.frustumCulled = false; im.setColorAt(0, C.set('#fff')); scene.add(im); return im; };
    this.core = mk(0.42, new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }));
    this.glow = mk(1.9, new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide })); this.glow.renderOrder = 3;
    // a light running round the ring that is next, so it reads as "through here"
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.95, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), 12); this.lamps.frustumCulled = false; this.lamps.setColorAt(0, C.set('#fff')); scene.add(this.lamps); this.r = r;
    this.t = 0; this.update(0, null);
  }
  // s: how far round the lap the aircraft you watch is, or null when you are not in the air
  update(dt, s) {
    this.t += dt; let next = -1;
    if (s !== null) { next = this.list.findIndex((q) => q.s > s); if (next < 0) next = 0; }      // round again
    if (next !== this.next) { if (this.next >= 0 && next === (this.next + 1) % this.list.length && dt > 0) this.flash[this.next] = 1; this.next = next; }
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 7);
    this.list.forEach((q, i) => {
      const on = this.on[i] += ((i === next ? 1 : i === next + 1 ? 0.22 : 0) - this.on[i]) * (dt ? 1 - Math.exp(-dt * 9) : 1), f = this.flash[i] = Math.max(0, this.flash[i] - dt * 1.5);
      const grow = 1 + 0.25 * (1 - f) * (f > 0 ? 1 : 0); S.setScalar(grow);
      this.core.setMatrixAt(i, M.compose(q.p, q.q, S)); this.glow.setMatrixAt(i, M);
      this.core.setColorAt(i, C.setRGB(0.42, 0.5, 0.56).lerp(new THREE.Color(0.25, 1.7, 1.9), on).lerp(new THREE.Color(1.6, 2.2, 0.7), f));
      this.glow.setColorAt(i, C.setRGB(0, 0.62, 0.78).multiplyScalar(on * (0.55 + 0.45 * pulse)).add(new THREE.Color(0.3, 0.42, 0.05).multiplyScalar(f)));
    });
    this.lamps.visible = next >= 0;
    if (next >= 0) for (let k = 0; k < 12; k++) {
      const q = this.list[next], a = k / 12 * Math.PI * 2, b = (Math.floor(this.t * 14) + k) % 4 === 0;
      this.lamps.setMatrixAt(k, M.compose(P.set(Math.cos(a) * this.r, Math.sin(a) * this.r, 0).applyQuaternion(q.q).add(q.p), q.q, S.setScalar(b ? 1.35 : 0.8))); this.lamps.setColorAt(k, b ? C.setRGB(1.8, 2.2, 2.2) : C.setRGB(0.1, 0.9, 1.1));
    }
    for (const im of [this.core, this.glow, this.lamps]) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
}
