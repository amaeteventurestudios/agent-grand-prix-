// Cameras for the raised track. They hang from the car's own idea of "up", eased a little, so the view banks
// with the road and turns over with it. The crew and overview shots are the game's usual ones.
//
// Whatever camera is chosen, the car must be in the picture. Each one asks Sight whether something solid stands in the
// way, now and a moment from now, and cuts to a clear view before the car is lost.
import * as THREE from 'three';
import { sampleSky } from './skytrack.js';
import { PLANE } from './stops.js';
import { Sight } from './sight.js';

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), up = new THREE.Vector3(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler();
const o = {};

// trackside cameras: beside the road and a little above it, one on the outside, then one higher up on the inside
export function skyStations(road) {
  const out = []; road.legs.forEach((T, leg) => {
    const n = Math.floor(T.N / 105);
    for (let k = 0; k < n; k++) {
      const s = k * T.N / n + 60, i = Math.floor(s) % T.N;
      const fly = T.mode[i] === 2, wet = T.mode[i] === 1, flying = T.gap[i], in_ = k % 2;
      sampleSky(T, s, 0, o, T.air[i]);
      const sd = (Math.abs(T.kr[i]) > 0.001 ? -Math.sign(T.kr[i]) : k % 4 > 1 ? 1 : -1) * (in_ ? -1 : 1), off = flying ? 34 : fly ? 11 : wet ? 30 : 24 + (k % 3) * 5;
      const high = (flying ? -6 : T.hold[i] ? 1 : fly ? 5 : wet ? 4 : 6) + (in_ && !T.hold[i] ? 7 : 0);
      out.push({ leg, s, pos: new THREE.Vector3(o.x - o.tz * off * sd, Math.max(wet ? -3 : 3, o.y + high), o.z + o.tx * off * sd) });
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

// The other places the camera may ride when its own is hidden (back, up, side; from the car, turning over with it)
const RIDES = [[14, 11, 0], [17, 5.8, -4.6], [17, 5.8, 4.6], [6, 24, 0], [8, 3, 0], [-15, 8, 3], [5, 14, 13], [5, 14, -13], [4.5, 2.4, 0]];
// Over the pit lane: along it, up, and out over the track. The first is the shot; at the stop it comes lower
const OVER = [[-9, 15, 6], [-9, 15, -4], [1, 21, 1], [10, 15, 6], [-15, 9, 1], [-6, 9, 9], [9, 8, 7], [-7, 4.5, 1.5]];
const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), at = new THREE.Vector3(), way = new THREE.Vector3(), out3 = new THREE.Vector3();
const HOLD = 1.6;       // seconds a shot stays, unless the car is about to be hidden

function sight(W) { if (!W.sight || W.sightOf !== W.paddock) { W.sight = new Sight(W); W.sightOf = W.paddock; } return W.sight; }
// where the car will be in t seconds, near enough
function ahead(T, ob, t, v) {
  const leg = T.legs[ob.leg], fly = ob.kind === PLANE; sampleSky(leg, ob.s + ob.car.v * t, ob.lastLat ?? ob.car.lat ?? 0, o, fly ? 0 : 1);
  v.set(o.x, o.y, o.z); if (fly) v.y += ob.high + 1; return v;
}
// keep the shot in use while it is clear; when it is not, take the first in the list that is
function pick(cams, key, n, place, clear, dt) {
  const K = cams.cut?.key === key ? cams.cut : (cams.cut = { key, i: -1, t: 9 }); K.t += dt;
  const ok = (i) => clear(place(i, at));
  if (K.i >= 0 && ok(K.i) && (K.i === 0 || K.t < HOLD || !ok(0))) return K.i;
  const was = K.i; K.i = 0; for (let i = 0; i < n; i++) if (ok(i)) { K.i = i; break; }
  if (was !== K.i) K.t = 0;
  return K.i;
}

// where the camera stands at each stop: along the course, out to the side, and up from the driver
const VIEWS = [[-8.5, 3, 4.6], [9.5, -1, 4.4]];

export function skyCam(cams, dt, sel) {
  const W = cams.world, T = W.T, c = cams.camera, ob = W.carObjs.get(sel);
  if (!ob) return false;
  const car = ob.car, g = ob.group, mode = cams.mode, phone = c.aspect < 0.8;
  // a change of machine: walk along with the driver, from far enough to see both machines and what is between them
  // (an aircraft that starts the race on its pad, driver aboard, has no change to show)
  if (ob.swap && mode !== 'overview' && (!ob.swap.inB || cams.swapOb === ob)) {
    const w = ob.swap, from = ob.items.find((q) => q.m === w.from).group.position, to = ob.items.find((q) => q.m === w.to).group.position;
    const who = v1.copy(w.into >= 1 ? to : ob.runs === w.k && w.out > 0 ? ob.runner : from).lerp(v2.copy(from).add(to).multiplyScalar(0.5), w.into >= 1 ? 0 : 0.25), fresh = cams.swapOb !== ob || cams.swapK !== w.k;
    if (fresh || !cams.swapAt) { cams.swapAt = (cams.swapAt || new THREE.Vector3()).copy(who); cams.swapOb = ob; cams.swapK = w.k; } else cams.swapAt.lerp(who, 1 - Math.exp(-dt * 3));
    sampleSky(T.legs[w.from.leg], w.from.s, 0, o); const V = VIEWS[w.k], z = (phone ? 1.35 : 1) * cams.oZoom, tx = o.tx, tz = o.tz;
    const views = [V, [-V[0], V[1], V[2]], [V[0], -V[1] || 6, V[2]], [V[0] * 0.5, 0.5, 10]], place = (i, v) => {
      const [along, side, high] = views[i]; v2.set(-tz, 0, tx).multiplyScalar(w.sd * side).add(up.set(tx, 0, tz).multiplyScalar(along));
      if (cams.oYaw) v2.applyAxisAngle(up.set(0, 1, 0), cams.oYaw);
      v.copy(cams.swapAt).addScaledVector(v2, z); v.y += high * z; return v;
    };
    p0.copy(cams.swapAt); p0.y += 1; place(pick(cams, 'swap' + w.k, views.length, place, (v) => sight(W).clear(p0, v, 2), dt), c.position);
    cams.look.copy(cams.swapAt); c.up.set(0, 1, 0); c.lookAt(cams.look); fovTo(c, phone ? 66 : 54); ease(cams, dt); cams.snap = true; cams.skyQ = null; return true;
  }
  cams.swapOb = null;
  if (mode === 'crew' || mode === 'overview') { cams.skyQ = null; return false; }
  const S0 = sight(W), z0 = cams.oZoom; p0.set(0, 1, 0).applyQuaternion(g.quaternion).add(g.position);
  if (car.pit && mode !== 'fpv') {
    // in the pits: from overhead, along the lane, down to the box and out again
    const P = T.pit, L = T.legs[2]; sampleSky(L, ob.s, 0, o); way.set(o.tx, 0, o.tz); out3.set(o.tz, 0, -o.tx).multiplyScalar(P.side);
    // (out3 points away from the garages, over the track)
    if ((sampleSky(L, ob.s, P.side, o), (o.x - g.position.x) * out3.x + (o.z - g.position.z) * out3.z) < 0) out3.negate();
    cams.low = (cams.low ?? 0) + ((car.stopT > 0 ? 1 : 0) - (cams.low ?? 0)) * (1 - Math.exp(-dt * 2));
    const k = (1 - 0.28 * cams.low) * (phone ? 1.15 : 1) * z0;
    const place = (i, v) => { const q = OVER[i]; v2.copy(way).multiplyScalar(q[0]).addScaledVector(out3, q[2]); if (cams.oYaw) v2.applyAxisAngle(up.set(0, 1, 0), cams.oYaw); v.copy(g.position).addScaledVector(v2, k); v.y += q[1] * k; return v; };
    place(pick(cams, 'pit', OVER.length, place, (v) => S0.clear(p0, v), dt), c.position);
    cams.look.copy(g.position); cams.look.y += 0.6; c.up.set(0, 1, 0); c.lookAt(cams.look); fovTo(c, phone ? 62 : 50); ease(cams, dt); cams.snap = true; cams.skyQ = null; return true;
  }
  if (mode === 'tv') {
    // the trackside camera that will keep the car in view the longest; between them, a camera that flies with it
    const D = cams.tvCut ||= { i: -1, t: 9 }; if (cams.snap) { D.i = -1; D.t = 9; } D.t += dt;
    const far = (i) => cams.tv[i].pos.distanceTo(g.position), ok = (i, t) => { const q = cams.tv[i].pos; return S0.clear(t ? ahead(T, ob, t, p1) : p0, q) && (t || S0.clear(at.copy(g.position).lerp(p0, 0.6), q)); };
    if (D.i >= 0 && (cams.tv[D.i].leg !== ob.leg || far(D.i) > (D.t > 2 && cams.tv[D.i].s < ob.s ? 220 : 330) || far(D.i) < 9 || !ok(D.i, 0) || !ok(D.i, 0.2))) { D.i = -1; D.look = 0; }
    if (D.i < 0 && (D.look = (D.look ?? 0) - dt) <= 0) {
      D.look = D.fly > 0 && D.fly < HOLD ? 0.1 : 0.3; let best = -1, most = 3.5;
      if (!(D.fly > 0 && D.fly < HOLD)) cams.tv.forEach((q, i) => {
        if (q.leg !== ob.leg || i === D.was) return; const d = far(i); if (d > 300 || d < 12) return;
        let n = 0; while (n < 14 && ok(i, n * 0.5) && q.pos.distanceTo(n ? p1 : p0) < 320) n++;
        if (n - d / 400 > most) { most = n - d / 400; best = i; }
      });
      if (best >= 0) { D.i = D.was = best; D.t = 0; D.fly = 0; }
    }
    if (D.i >= 0) {
      cams.tvIdx = D.i; c.up.set(0, 1, 0); c.position.copy(cams.tv[D.i].pos); cams.look.copy(g.position); c.lookAt(cams.look);
      fovTo(c, THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(13 / c.position.distanceTo(g.position))), 7, 60) * (phone ? 1.4 : 1));
      cams.snap = false; cams.skyQ = null; return true;
    }
    D.fly = (D.fly || 0) + dt;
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
  const z = z0, first = mode === 'pit' ? [7, 22, 0] : mode === 'tv' ? [13, 9, 9] : S;
  const place = (i, v) => { const q = i ? RIDES[i - 1] : first; return v.set(-q[0] * z, THREE.MathUtils.clamp(q[1] * z + cams.oPitch * q[0] * 0.6, 1.2, 60), q[2] * z).applyQuaternion(q1).add(g.position); };
  // the look a moment ahead: the same arm, on the car as it will be
  const ride = pick(cams, mode, RIDES.length + 1, place, (v) => S0.clear(p0, v), dt); place(ride, c.position);
  const near = ride === 0 && first === S, steep = ride ? RIDES[ride - 1] : first;
  cams.look.copy(g.position).add(v2.set(near ? S[3] : steep[0] < 0 || steep[1] > steep[0] ? 0 : 5, S[4], 0).applyQuaternion(q1));
  c.up.set(steep[1] > 20 ? 1 : 0, 1, 0).applyQuaternion(cams.skyQ); c.lookAt(cams.look);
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
