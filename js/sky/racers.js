// The drivers you see at the stops. One person per entry: they climb out of one machine, run across to the next
// and climb in. The figure is built in Blender (art/people/racer.py) with a skeleton; the poses here are worked
// out as they go, so the run always covers exactly the ground between the two machines.
import * as THREE from 'three';
import { clamp } from '../rng.js';
import { loadGLB } from '../cars.js';
import { SUIT_GLSL, numberSheet } from '../suits.js';

const SIZE = 1.22, STRIDE = 2.1;                 // drawn to go with the cars; metres on the ground for two steps
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
const HIPS = 0.95;                               // the hips above the ground, standing

// A pose is a list of angles (radians; positive swings forward): the body's lean and the chest's, the head,
// then hip, knee, foot, shoulder, elbow for the left and the right, and how far the arms are held out
const KEYS = ['lean', 'chest', 'head', 'hipL', 'kneeL', 'footL', 'armL', 'elbL', 'hipR', 'kneeR', 'footR', 'armR', 'elbR', 'wide'];
const pose = (o) => KEYS.map((k) => o[k] ?? (o[k.slice(0, -1)] ?? 0));
export const POSES = {
  stand: pose({ arm: 0.04, elb: 0.28, wide: 0.1 }),
  seat: pose({ lean: 0.42, chest: 0.05, head: -0.35, hip: 1.25, knee: 0.75, arm: 0.95, elb: 0.55, wide: 0.05 }),
  rise: pose({ lean: -0.35, chest: -0.2, head: 0.25, hip: 1.0, knee: 1.35, arm: 0.35, elb: 0.75, wide: 0.55 }),       // up out of the seat, hands on the rim
  over: pose({ lean: -0.3, chest: -0.1, head: 0.1, hipL: 1.35, kneeL: 1.35, hipR: 0.15, kneeR: 0.45, armL: 0.7, elbL: 0.5, armR: -0.35, elbR: 0.4, wide: 0.6 }),
  drop: pose({ lean: -0.28, chest: -0.1, hipL: 0.75, kneeL: 0.95, footL: 0.15, hipR: 0.45, kneeR: 0.85, arm: 0.25, elb: 0.7, wide: 0.45 }),
};
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
function runPose(m) {
  const w = m / STRIDE * Math.PI * 2, leg = (p) => [0.16 + 0.78 * Math.sin(p), 0.32 + 1.15 * Math.max(0, Math.cos(p + 0.35)), 0.25 * Math.cos(p)];
  const [a, b, c] = leg(w), [d, e, f] = leg(w + Math.PI);
  return pose({ lean: -0.2, chest: -0.05, head: 0.15, hipL: a, kneeL: b, footL: c, hipR: d, kneeR: e, footR: f, armL: -0.62 * Math.sin(w) + 0.1, armR: 0.62 * Math.sin(w) + 0.1, elb: 1.35, wide: 0.12 });
}

export class Racers {
  constructor(parent, world, cap = 20) {
    this.parent = parent; this.world = world; this.cap = cap; this.free = []; this.n = 0; this.mats = new Map(); this.ready = false;
    const tl = new THREE.TextureLoader(), tex = (f) => { const t = tl.load(new URL(`../../assets/people/${f}.webp`, import.meta.url).href); t.flipY = false; t.anisotropy = 4; return t; };
    this.load = loadGLB('people/racer').then((g) => {
      if (this.dead) return;
      this.mask = tex('racer-mask'); this.normal = tex('racer-normal'); g.updateMatrixWorld(true);
      let mesh = null; g.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); this.mesh = mesh;
      const S = mesh.skeleton, ix = new Map(S.bones.map((b, i) => [b.name, i]));
      // each bone as it was built: where it sits and which way it points, in the figure's own space (the file's
      // inverse matrices also unpack its compressed points, so they are no use for this)
      this.bind = S.bones.map((b, i) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(); b.matrixWorld.decompose(p, q, new THREE.Vector3()); return { name: b.name, p, q, par: ix.has(b.parent?.name) ? ix.get(b.parent.name) : -1 }; });
      this.inv = S.boneInverses;
      // every point as it is on the figure standing, for the number on its back
      const g0 = mesh.geometry, p = g0.attributes.position, si = g0.attributes.skinIndex, at = this.bind.map((b, i) => new THREE.Matrix4().compose(b.p, b.q, new THREE.Vector3(1, 1, 1)).multiply(this.inv[i])), rest = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) v1.fromBufferAttribute(p, i).applyMatrix4(at[si.getX(i)]).toArray(rest, i * 3);
      g0.setAttribute('rest', new THREE.BufferAttribute(rest, 3));
      // the file's triangles must face outwards, or you see the inside of the far half of the figure
      const tri = g0.index, R = (k, v) => v.fromArray(rest, tri.getX(k) * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let vol = 0;
      for (let k = 0; k < tri.count; k += 3) vol += R(k, a).dot(R(k + 1, b).cross(R(k + 2, c)));
      if (vol < 0) for (let k = 0; k < tri.count; k += 3) { const t = tri.getX(k); tri.setX(k, tri.getX(k + 1)); tri.setX(k + 1, t); }
      this.ready = true;
    }).catch((e) => console.warn('the racers failed to load', e));
  }
  begin() { this.n = 0; }

  material({ c1, c2, num = 0 }) {
    const key = c1 + c2 + num; if (this.mats.has(key)) return this.mats.get(key);
    const m = new THREE.MeshStandardMaterial({ map: this.mask, normalMap: this.normal, vertexColors: true, roughness: 0.75, metalness: 0, envMap: this.world.carShared?.env.texture || null, envMapIntensity: 0.9 });
    m.normalScale.set(1, -1);
    const a = new THREE.Color(c1), b = new THREE.Color(c2);
    m.onBeforeCompile = (s) => {
      s.uniforms.uA = { value: a }; s.uniforms.uB = { value: b }; s.uniforms.uNum = { value: num % 100 }; s.uniforms.uSheet = { value: numberSheet() };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uA;\nuniform vec3 uB;\nuniform float uNum; uniform sampler2D uSheet; varying vec3 vRest;' + SUIT_GLSL)
        .replace('#include <color_fragment>', '').replace('#include <map_fragment>', 'vec3 mk = texture2D(map, vMapUv).rgb; diffuseColor.rgb = uA * mk.r + uB * mk.g + vec3(mk.b); float shell = step(0.5, vColor.r) * step(vColor.r, 0.88); diffuseColor.rgb = mix(numberOn(diffuseColor.rgb, vRest, uNum, uSheet), GOLD, shell);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.78, 0.1, vColor.r);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness + 0.25 * shell;');
    };
    m.customProgramCacheKey = () => 'agp-racer-2'; this.mats.set(key, m); return m;
  }
  make() {
    const bones = this.bind.map((b) => { const o = new THREE.Bone(); o.name = b.name; o.matrixAutoUpdate = false; return o; });
    const m = new THREE.SkinnedMesh(this.mesh.geometry, undefined); m.bindMode = 'detached'; m.bind(new THREE.Skeleton(bones, this.inv), new THREE.Matrix4());
    m.frustumCulled = false; m.castShadow = true; m.matrixAutoUpdate = false; this.parent.add(m); return { m, bones };
  }

  // hips: where the hips are; yaw: which way they face; p: a pose
  add(hips, yaw, look, p) {
    (this.last ||= new THREE.Vector3()).copy(hips);
    if (!this.ready || this.n >= this.cap) return;
    const f = this.free[this.n] ||= this.make(); this.n++; f.m.visible = true; f.m.material = this.material(look);
    const o = {}; KEYS.forEach((k, i) => { o[k] = p[i]; });
    const G = f.G ||= this.bind.map(() => new THREE.Quaternion()), P = f.P ||= this.bind.map(() => new THREE.Vector3());
    const turn = (q, ax, a) => q.multiply(q2.setFromAxisAngle(ax, a));
    this.bind.forEach((b, i) => {
      const g = G[i], n = b.name, s = n.at(-1), side = b.p.z < 0 ? -1 : 1;      // (its left is towards -z)
      if (b.par < 0) { g.setFromAxisAngle(Y, yaw); P[i].copy(hips); turn(g, Z, o.lean); } else {
        g.copy(G[b.par]); P[i].copy(b.p).sub(this.bind[b.par].p).multiplyScalar(SIZE).applyQuaternion(G[b.par]).add(P[b.par]);
        if (n === 'chest') turn(g, Z, o.chest); else if (n === 'head') turn(g, Z, o.head - (o.lean + o.chest) * 0.5);
        else if (n.startsWith('thigh')) turn(g, Z, o['hip' + s] - o.lean); else if (n.startsWith('shin')) turn(g, Z, -o['knee' + s]); else if (n.startsWith('foot')) turn(g, Z, o['foot' + s]);
        else if (n.startsWith('upper')) { turn(g, Z, o['arm' + s]); turn(g, X, side * (0.55 - o.wide)); } else if (n.startsWith('fore')) turn(g, Z, o['elb' + s]);
      }
      f.bones[i].matrixWorld.compose(P[i], q1.copy(g).multiply(b.q), v1.setScalar(SIZE));
    });
    f.m.skeleton.update();
  }
  end() { for (let i = this.n; i < this.free.length; i++) this.free[i].m.visible = false; }

  // A whole stop. w: the parts of it (stops.js phases). seatA, seatB: the hips in each machine; rimA, rimB: the
  // edge they climb over; pts: the walk on the ground; ways: which way each machine points
  act(w, look, { seatA, rimA, seatB, rimB, pts, yawA, yawB }) {
    const head = (a, b) => Math.atan2(-(b.z - a.z), b.x - a.x), up = (v, h) => v2.copy(v).addScaledVector(Y, h * SIZE);
    const blend = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };
    if (w.out <= 0) { this.add(seatA, yawA, look, POSES.seat); return; }
    if (w.run <= 0 && w.out < 1) return this.climb(1 - w.out, look, seatA, rimA, pts[0], yawA, head(pts[0], pts[1]), head(rimA, pts[0]));
    if (w.into > 0) return this.climb(w.into, look, seatB, rimB, pts.at(-1), yawB, head(pts.at(-2), pts.at(-1)), head(pts.at(-1), rimB));
    // along the walk, rounding the corners
    const len = []; let L = 0; for (let i = 1; i < pts.length; i++) { len.push(pts[i].distanceTo(pts[i - 1])); L += len.at(-1); }
    const at = (m, v) => { m = clamp(m, 0, L); let i = 0; while (i < len.length - 1 && m > len[i]) m -= len[i++]; return v.lerpVectors(pts[i], pts[i + 1], len[i] ? clamp(m / len[i], 0, 1) : 0); };
    const m = w.run * L, a = at(m - 0.45, new THREE.Vector3()), b = at(m + 0.45, new THREE.Vector3()), c = at(m, new THREE.Vector3()).lerp(a.clone().add(b).multiplyScalar(0.5), 0.6);
    const go = Math.min(smooth(m / 1.2), smooth((L - m) / 0.9)), ph = m / STRIDE * Math.PI * 4;
    this.add(up(c, HIPS - 0.05 * go + 0.045 * go * Math.sin(ph + 0.6)), head(a, b), look, mix(POSES.stand, runPose(m), go));
  }
  // t: 0 on the ground beside the machine, 1 in the seat
  climb(t, look, seat, rim, ground, yawSeat, yawWalk, yawIn) {
    const g = v2.copy(ground).addScaledVector(Y, HIPS * SIZE).clone(), over = rim.clone().addScaledVector(Y, 0.62 * SIZE), stand = seat.clone().addScaledVector(Y, 0.62 * SIZE);
    const keys = [[0, g, POSES.stand], [0.28, g.clone().lerp(over, 0.3).setY(g.y - 0.02), POSES.drop], [0.55, over, POSES.over], [0.76, stand, POSES.rise], [1, seat, POSES.seat]];
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], k = smooth((t - a[0]) / (b[0] - a[0])), turn = (x, y, z) => { let d = y - x; d = Math.atan2(Math.sin(d), Math.cos(d)); return x + d * z; };
    const yaw = t < 0.3 ? turn(yawWalk, yawIn, smooth(t / 0.3)) : turn(yawIn, yawSeat, smooth((t - 0.5) / 0.35));
    this.add(new THREE.Vector3().lerpVectors(a[1], b[1], k), yaw, look, mix(a[2], b[2], k));
  }
  dispose() { this.dead = true; for (const f of this.free) f.m.skeleton.dispose(); for (const m of this.mats.values()) m.dispose(); this.mask?.dispose(); this.normal?.dispose(); }
}
