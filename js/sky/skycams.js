// Cameras for the raised track. They hang from the car's own idea of "up", eased a little, so the view banks
// with the road and turns over with it. Pit lane, crew and overview shots are the game's usual ones.
import * as THREE from 'three';
import { sampleSky } from './skytrack.js';
import { PLANE } from './stops.js';

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), up = new THREE.Vector3(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler();
const o = {};

// trackside cameras: beside the road and a little above it, on the outside, closer together where it matters
export function skyStations(road) {
  const out = []; road.legs.forEach((T, leg) => {
  const n = Math.floor(T.N / 210);
  for (let k = 0; k < n; k++) {
    const s = k * T.N / n + 60, i = Math.floor(s) % T.N;
    const fly = T.mode[i] === 2, wet = T.mode[i] === 1;
    sampleSky(T, s, 0, o, T.air[i]);
    const sd = Math.abs(T.kr[i]) > 0.001 ? -Math.sign(T.kr[i]) : k % 2 ? 1 : -1;
    const flying = T.gap[i], off = flying ? 34 : fly ? 11 : wet ? 30 : 24 + (k % 3) * 5;
    out.push({ leg, s, pos: new THREE.Vector3(o.x - o.tz * off * sd, Math.max(wet ? -3 : 3, o.y + (flying ? -6 : T.hold[i] ? 1 : fly ? 5 : wet ? 4 : 6)), o.z + o.tx * off * sd) });
  }
  });
  return out;
}

const SHOTS = {
  //        back  up   side ahead look fov(wide, phone) ease
  live:  [17,   5.8, 4.6,  10,   1,   [50, 66], 3.2],
  chase: [11.5, 3.6, 0,   16,   1.2, [58, 74], 5.5],
  fly:   [11.5, 6.2, 0,   8,   0.6, [60, 76], 4.5],       // an aircraft: from higher up, so the rotors show
};

// where the camera stands at each stop: along the course, out to the side, and up from the driver
const VIEWS = [[-8.5, 3, 4.6], [9.5, -1, 4.4]];

export function skyCam(cams, dt, sel) {
  const W = cams.world, T = W.T, c = cams.camera, ob = W.carObjs.get(sel);
  if (!ob) return false;
  const car = ob.car, g = ob.group, mode = cams.mode, phone = c.aspect < 0.8;
  // a change of machine: walk along with the driver, from far enough to see both machines and what is between them
  if (ob.swap && mode !== 'overview') {
    const w = ob.swap, from = ob.items.find((q) => q.m === w.from).group.position, to = ob.items.find((q) => q.m === w.to).group.position;
    const who = v1.copy(ob.runs === w.k && w.out > 0 ? (w.into >= 1 ? to : ob.runner) : from).lerp(v2.copy(from).add(to).multiplyScalar(0.5), w.into >= 1 ? 0 : 0.25), fresh = cams.swapOb !== ob || cams.swapK !== w.k;
    if (fresh || !cams.swapAt) { cams.swapAt = (cams.swapAt || new THREE.Vector3()).copy(who); cams.swapOb = ob; cams.swapK = w.k; } else cams.swapAt.lerp(who, 1 - Math.exp(-dt * 3));
    sampleSky(T.legs[w.from.leg], w.from.s, 0, o); const [along, side, high] = VIEWS[w.k], z = (phone ? 1.35 : 1) * cams.oZoom;
    v2.set(-o.tz, 0, o.tx).multiplyScalar(w.sd * side).add(up.set(o.tx, 0, o.tz).multiplyScalar(along));
    if (cams.oYaw) v2.applyAxisAngle(up.set(0, 1, 0), cams.oYaw);
    c.position.copy(cams.swapAt).addScaledVector(v2, z); c.position.y += high * z;
    cams.look.copy(cams.swapAt); c.up.set(0, 1, 0); c.lookAt(cams.look); fovTo(c, phone ? 66 : 54); ease(cams, dt); cams.snap = true; cams.skyQ = null; return true;
  }
  cams.swapOb = null;
  if (mode === 'pit' || mode === 'crew' || mode === 'overview' || car.pit) { cams.skyQ = null; return false; }
  if (mode === 'tv') {
    const cs = ob.s, L = T.legs[ob.leg].N; let best = 0, bd = 1e9;
    cams.tv.forEach((t, i) => { if (t.leg !== ob.leg) return; let d = t.s - cs; if (d < -40) d += L; if (d < bd) { bd = d; best = i; } });
    cams.tvIdx = best; c.up.set(0, 1, 0); c.position.copy(cams.tv[best].pos); cams.look.copy(g.position); c.lookAt(cams.look);
    const fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(13 / c.position.distanceTo(g.position))), 7, 60) * (phone ? 1.4 : 1);
    if (Math.abs(c.fov - fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); }
    cams.snap = false; cams.skyQ = null; return true;
  }
  if (mode === 'fpv') {
    up.set(0, 1, 0).applyQuaternion(g.quaternion); c.up.copy(up);
    q1.copy(g.quaternion).multiply(e1Q(cams.oYaw, 0));
    c.position.copy(g.position).add(v1.set(...(ob.eye || [1.35, 1.42]), 0).applyQuaternion(g.quaternion));
    cams.look.copy(c.position).add(v2.set(30, -0.6 + cams.oPitch * 20, 0).applyQuaternion(q1)); c.lookAt(cams.look);
    ease(cams, dt); fovTo(c, phone ? 88 : 76); cams.snap = false; return true;
  }
  const S = (mode === 'chase' && ob.kind === PLANE && SHOTS.fly) || SHOTS[mode] || SHOTS.live;
  if (!cams.skyQ || cams.snap) { cams.skyQ = g.quaternion.clone(); cams.snap = false; }
  else cams.skyQ.slerp(g.quaternion, 1 - Math.exp(-dt * S[6]));
  // the drag-to-look swing turns the arm the camera hangs from
  q1.copy(cams.skyQ).multiply(e1Q(-cams.oYaw, 0));
  const z = cams.oZoom, lift = THREE.MathUtils.clamp(S[1] * z + cams.oPitch * S[0] * 0.6, 1.2, 60);
  c.position.copy(g.position).add(v1.set(-S[0] * z, lift, S[2] * z).applyQuaternion(q1));
  cams.look.copy(g.position).add(v2.set(S[3], S[4], 0).applyQuaternion(q1));
  c.up.set(0, 1, 0).applyQuaternion(cams.skyQ); c.lookAt(cams.look);
  // a wider view at speed
  fovTo(c, S[5][phone ? 1 : 0] + 6 * Math.min(1, car.v / 110)); ease(cams, dt);
  return true;
}
function e1Q(yaw, pitch) { return skyCam.q.setFromEuler(e1.set(0, yaw, pitch)); }
skyCam.q = new THREE.Quaternion();
function fovTo(c, f) { if (Math.abs(c.fov - f) > 0.05) { c.fov = f; c.updateProjectionMatrix(); } }
function ease(cams, dt) {
  if (cams.dragging()) return;
  cams.oIdle += dt; if (cams.oIdle < 2.5) return;
  const e = 1 - Math.exp(-dt * 1.8); cams.oYaw -= cams.oYaw * e; cams.oPitch -= cams.oPitch * e; cams.oZoom += (1 - cams.oZoom) * e;
}
