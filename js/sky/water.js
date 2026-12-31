// The river: waves that lift the water and whatever floats on it, ripples and the light they catch, and what a race
// boat leaves behind it: foam that stays where it was made, the two arms that spread from its bow, and spray.
// The same waves are worked out twice, here for the boats and in the shader for the water, so the two always agree.
import * as THREE from 'three';
import { clamp } from '../rng.js';

// which way each wave runs (x, z), how long it is, how high (half of crest to trough), and its start
const WAVES = [[0.94, 0.34, 34, 0.24, 0], [0.62, -0.78, 20, 0.18, 1.3], [0.98, 0.18, 11.5, 0.125, 4.1], [0.35, 0.94, 7.3, 0.08, 2.2], [0.8, -0.6, 4.6, 0.045, 5.0]]
  .map(([x, z, len, amp, ph]) => { const l = Math.hypot(x, z), k = 2 * Math.PI / len; return { x: x / l * k, z: z / l * k, k, w: Math.sqrt(9.81 * k), amp, ph }; });
const POINT = 1.7;                                           // over 1: narrow crests and wide troughs, as real waves have
const f = (n) => n.toFixed(5);
const WAVE_GLSL = `
uniform float uT; uniform vec4 uPier;
// flatter round the pier, which breaks the waves
float calmAt(vec2 p) { vec2 d = uPier.zw - uPier.xy; float t = clamp(dot(p - uPier.xy, d) / dot(d, d), 0.0, 1.0); return mix(0.3, 1.0, smoothstep(22.0, 120.0, distance(p, uPier.xy + d * t))); }
// height, and how it slopes along x and z
vec3 waves(vec2 p) {
  vec3 o = vec3(0.0); float a, s, c;
  ${WAVES.map((w) => `a = dot(p, vec2(${f(w.x)}, ${f(w.z)})) - ${f(w.w)} * uT + ${f(w.ph)}; s = max(0.5 + 0.5 * sin(a), 1e-4); c = pow(s, ${f(POINT - 1)}); o += ${f(w.amp)} * vec3(2.0 * c * s - 0.86, ${f(POINT)} * c * cos(a) * vec2(${f(w.x)}, ${f(w.z)}));`).join('\n  ')}
  return o * calmAt(p);
}`;

// a tile of small ripples: the slopes in red and green, foam in blue (all of it repeats at the edges)
function rippleTile(size) {
  const R = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, H = new Float32Array(size * size), F = new Float32Array(size * size);
  const set = Array.from({ length: 34 }, (_, i) => { const n = 2 + Math.floor(R(i) * 13), a = R(i + 50) * 6.283; return [Math.round(Math.cos(a) * n), Math.round(Math.sin(a) * n), R(i + 90) * 6.283]; }).filter(([a, b]) => a || b);
  const cells = Array.from({ length: 90 }, (_, i) => [R(i + 200) * size, R(i + 400) * size]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let h = 0; for (const [a, b, p] of set) h += Math.sin((x * a + y * b) / size * 6.28318 + p) / Math.hypot(a, b);
    // foam: a net of thin lines round open holes
    let d1 = 1e9, d2 = 1e9; for (const [cx, cy] of cells) { let dx = Math.abs(x - cx), dy = Math.abs(y - cy); dx = Math.min(dx, size - dx); dy = Math.min(dy, size - dy); const d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    H[y * size + x] = h; F[y * size + x] = clamp(1 - (Math.sqrt(d2) - Math.sqrt(d1)) / (size * 0.062) + h * 0.12, 0, 1);
  }
  const c = document.createElement('canvas'); c.width = c.height = size; const q = c.getContext('2d'), im = q.createImageData(size, size), at = (x, y) => H[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const k = (y * size + x) * 4, g = size / 256 * 210; im.data[k] = clamp(128 + (at(x + 1, y) - at(x - 1, y)) * g, 0, 255); im.data[k + 1] = clamp(128 + (at(x, y + 1) - at(x, y - 1)) * g, 0, 255); im.data[k + 2] = F[y * size + x] * 255; im.data[k + 3] = 255; }
  q.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export class Water {
  // y: the level of still water; z0, z1: its banks; pier: [x, z, x, z]; sun: which way it is; pal: the colours of the sky
  constructor(scene, { y, z0, z1, pier, sun, pal, lite }) {
    this.y = y; this.t = 0; this.pier = pier; this.lite = lite;
    const lin = (c) => new THREE.Color(c), tile = this.tile = rippleTile(lite ? 128 : 256);
    this.u = { uRefl: { value: null }, uTexMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uT: { value: 0 }, uPier: { value: new THREE.Vector4(...pier) }, uEye: { value: new THREE.Vector3() }, uTile: { value: tile }, uSun: { value: sun }, uSunC: { value: lin(pal.sun) }, uTop: { value: lin(pal.top) }, uHor: { value: lin(pal.hor) }, uY: { value: y }, uZ: { value: new THREE.Vector2(z0, z1) }, uGrey: { value: 0 } };
    // rings of ever larger pieces round the camera: fine up close, and out to the horizon
    const rings = lite ? 78 : 132, seg = lite ? 112 : 200, pos = [0, 0, 0], ix = [];
    for (let i = 0; i < rings; i++) { const r = 0.8 * Math.pow(6500 / 0.8, i / (rings - 1)); for (let j = 0; j < seg; j++) { const a = (j + (i % 2) * 0.5) / seg * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let j = 0; j < seg; j++) ix.push(0, 1 + (j + 1) % seg, 1 + j);
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) { const a = 1 + i * seg + j, b = 1 + i * seg + (j + 1) % seg, c = a + seg, d = b + seg; if (i % 2) ix.push(a, b, d, a, d, c); else ix.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix);
    const m = this.mat = new THREE.MeshPhongMaterial({ color: '#0f5f8f', specular: '#000000', shininess: 1 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${WAVE_GLSL}\nuniform vec3 uEye; uniform float uY; uniform vec2 uZ; varying vec3 vW;`)
        .replace('#include <begin_vertex>', `vec3 transformed = vec3(position.x + uEye.x, uY, clamp(position.z + uEye.z, uZ.x, uZ.y));
          transformed.y += waves(transformed.xz).x * (1.0 - smoothstep(350.0, 900.0, length(position.xz))); vW = transformed;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${WAVE_GLSL}\nuniform sampler2D uTile, uRefl; uniform mat4 uTexMat; uniform float uReflOn, uY; uniform vec3 uSun, uSunC, uTop, uHor; uniform float uGrey; varying vec3 vW; vec3 wN; float wH, wFoam;`)
        .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float far = distance(cameraPosition, vW), near1 = 1.0 - smoothstep(60.0, 260.0, far), near2 = 1.0 - smoothstep(200.0, 1100.0, far); vec2 P = vW.xz;
          vec3 w = waves(P); wH = w.x;
          // three sizes of ripple, each drifting its own way; the small ones go first with distance
          vec2 r = (texture2D(uTile, P / 23.0 + uT * vec2(0.020, 0.011)).rg - 0.5) * (0.35 + 0.65 * near2)
            + (texture2D(uTile, mat2(0.80, 0.60, -0.60, 0.80) * P / 8.3 - uT * vec2(0.045, -0.026)).rg - 0.5) * 0.8 * near2
            + (texture2D(uTile, mat2(0.28, 0.96, -0.96, 0.28) * P / 2.9 + uT * vec2(0.07, 0.09)).rg - 0.5) * 0.75 * near1
            + (texture2D(uTile, mat2(-0.5, 0.866, -0.866, -0.5) * P / 1.05 - uT * vec2(0.13, 0.1)).rg - 0.5) * 0.6 * (1.0 - smoothstep(10.0, 60.0, far));
          vec2 sl = w.yz * (0.4 + 0.6 * near2) + r * 0.62; wN = normalize(vec3(-sl.x, 1.0, -sl.y));
          // small white caps on the tallest crests
          float net = texture2D(uTile, P / 6.0 + uT * 0.01).b; wFoam = smoothstep(0.34, 0.62, wH + 0.5 * r.x) * smoothstep(0.45, 0.95, net) * 0.55 * near2;
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.72, vec3(0.03, 0.36, 0.46), clamp(0.18 + wH * 0.62 + r.y * 0.35, 0.0, 0.6));`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);')
        .replace('#include <opaque_fragment>', `
          vec3 eye = normalize(cameraPosition - vW), R = reflect(-eye, wN); R.y = abs(R.y);
          float fres = 0.03 + 0.72 * pow(1.0 - clamp(dot(wN, eye), 0.0, 1.0), 4.0);
          // what the water mirrors: warm only towards the sun, blue everywhere else
          vec2 toSun = normalize(uSun.xz); float warm = pow(clamp(dot(normalize(R.xz + 1e-4), toSun) * 0.5 + 0.5, 0.0, 1.0), 5.0);
          vec3 low = mix(vec3(0.36, 0.55, 0.78), uHor, 0.12 + 0.78 * warm), sky = mix(low, uTop, pow(clamp(R.y * 1.35, 0.0, 1.0), 0.6)); sky = mix(sky, vec3(0.45, 0.5, 0.55), uGrey);
          // the real world in the water (js/look.js renders it from below the surface): the city, the bridges, the boats, bent by the ripples
          if (uReflOn > 0.0) { float bend = 0.35 + 1.6 * near2; vec4 rp = uTexMat * vec4(vW.x + wN.x * bend * 4.0, uY, vW.z + wN.z * bend * 4.0, 1.0);
            vec3 rc = texture2D(uRefl, rp.xy / rp.w).rgb; sky = mix(sky, rc * 0.94, uReflOn); }
          float sd = max(dot(R, uSun), 0.0), sh = getShadowMask() * (1.0 - uGrey);
          vec3 glint = uSunC * (pow(sd, 420.0) * 7.0 + pow(sd, 60.0) * 0.42 + pow(sd, 9.0) * 0.10) * sh;
          outgoingLight = mix(outgoingLight * 0.62, sky * (0.72 + 0.28 * sh), fres) + glint;
          outgoingLight = mix(outgoingLight, vec3(0.92, 0.95, 0.97) * (0.62 + 0.38 * sh), wFoam);
          #include <opaque_fragment>`);
    };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = !lite; scene.add(this.mesh);
    this.wakes = new Wakes(scene, this, lite);
  }
  // how high the water stands above its level at a place; n: how many of the waves count, longest first
  height(x, z, n = WAVES.length) {
    let h = 0; for (let i = 0; i < n; i++) { const w = WAVES[i]; h += w.amp * (2 * Math.pow(0.5 + 0.5 * Math.sin(x * w.x + z * w.z - w.w * this.t + w.ph), POINT) - 0.86); }
    const [ax, az, bx, bz] = this.pier, dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = clamp((Math.hypot(x - ax - dx * k, z - az - dz * k) - 22) / 98, 0, 1);
    return h * (0.3 + 0.7 * d * d * (3 - 2 * d));
  }
  // lets something that never moves about ride the waves: its material, given where each piece stands ('at', x and z)
  float(m) {
    m.onBeforeCompile = (s) => { s.uniforms.uT = this.u.uT; s.uniforms.uPier = this.u.uPier; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${WAVE_GLSL}\nattribute vec2 at;`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 fw = waves(at); transformed.y += fw.x; transformed.xz -= fw.yz * (position.y - uFloat) * 0.8;').replace('attribute vec2 at;', `attribute vec2 at; const float uFloat = ${f(this.y)};`); };
    return m;
  }
  // a mirror picture of everything above the water, drawn from a camera below the surface (three's Reflector, done by
  // hand so the shader can bend it with the waves). js/look.js calls it before each frame; phones never do.
  reflect(renderer, scene, camera, scale = 0.5) {
    const R = this.refl ||= { rt: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }), cam: new THREE.PerspectiveCamera(), v: new THREE.Vector3(), t: new THREE.Vector3(), la: new THREE.Vector3(), rot: new THREE.Matrix4(), plane: new THREE.Plane(), clip: new THREE.Vector4(), q: new THREE.Vector4(), size: new THREE.Vector2() };
    renderer.getDrawingBufferSize(R.size); const w = Math.max(2, Math.round(R.size.x * scale)), h = Math.max(2, Math.round(R.size.y * scale));
    if (R.rt.width !== w || R.rt.height !== h) R.rt.setSize(w, h);
    const y = this.y, n = new THREE.Vector3(0, 1, 0), cam = R.cam, cp = camera.position;
    if (cp.y < y + 0.05) { this.u.uReflOn.value = 0; return; }
    cam.position.set(cp.x, 2 * y - cp.y, cp.z);
    R.rot.extractRotation(camera.matrixWorld); R.la.set(0, 0, -1).applyMatrix4(R.rot).add(cp);
    R.t.set(R.la.x, 2 * y - R.la.y, R.la.z);
    cam.up.set(0, 1, 0).applyMatrix4(R.rot).reflect(n); cam.lookAt(R.t); cam.far = camera.far; cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    this.u.uTexMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // clip everything below the surface (an oblique near plane)
    R.plane.setFromNormalAndCoplanarPoint(n, R.v.set(0, y, 0)).applyMatrix4(cam.matrixWorldInverse);
    const P = cam.projectionMatrix.elements, c = R.clip.set(R.plane.normal.x, R.plane.normal.y, R.plane.normal.z, R.plane.constant), q = R.q;
    q.set((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); c.multiplyScalar(2 / c.dot(q));
    P[2] = c.x; P[6] = c.y; P[10] = c.z + 1 - 0.003; P[14] = c.w;
    const was = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate;
    this.mesh.visible = false; this.wakes.mesh.visible = false; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(R.rt); renderer.clear(); renderer.render(scene, cam);
    renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = sh; this.mesh.visible = true; this.wakes.mesh.visible = this.wakes.n > 0;
    this.u.uRefl.value = R.rt.texture; this.u.uReflOn.value = 1;
  }
  update(dt, camera) { this.t += Math.min(dt, 0.1); this.u.uT.value = this.t; this.u.uEye.value.copy(camera.position); }
  dispose() { this.refl?.rt.dispose(); this.tile.dispose(); this.mesh.geometry.dispose(); this.mat.dispose(); this.wakes.dispose(); }
}

// ---- behind a boat -------------------------------------------------------------------------------------------
const GAP = 2.6;                                             // metres between the places a boat remembers
class Wakes {
  constructor(scene, water, lite, cap = 24) {
    this.water = water; this.rows = lite ? 28 : 46; this.cols = 11; this.cap = cap; this.paths = new Map(); this.n = 0;
    const { rows, cols } = this, N = cap * rows * cols, ix = [];
    this.a = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    for (let k = 0; k < cap; k++) for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const p = (k * rows + i) * cols + j; ix.push(p, p + 1, p + cols, p + 1, p + cols + 1, p + cols); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', this.a); g.setAttribute('foam', this.b); g.setIndex(ix); g.setDrawRange(0, 0);
    const u = this.u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]); Object.assign(u, water.u);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: u, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
      vertexShader: `#include <common>\n#include <fog_pars_vertex>\n${WAVE_GLSL}
        attribute vec3 foam; uniform float uY; varying vec3 vF; varying vec2 vP;
        void main() { vF = foam; vP = position.xz; float arm = exp(-pow((abs(foam.x) - (0.9 + foam.y * 0.150)) / 1.1, 2.0));
          vec3 p = vec3(position.x, uY + waves(position.xz).x + 0.05 + foam.z * (0.26 * arm * exp(-foam.y / 34.0) - 0.0), position.z);
          vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
      fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nuniform sampler2D uTile; uniform vec3 uSunC; varying vec3 vF; varying vec2 vP;
        void main() {
          float x = abs(vF.x), d = vF.y, fine = texture2D(uTile, vP / 1.35).b, grain = texture2D(uTile, vP.yx / 0.8).g, mid = texture2D(uTile, mat2(0.8, 0.6, -0.6, 0.8) * vP / 4.7).b, big = texture2D(uTile, vP.yx / 15.0 + 0.37).r, net = fine * 0.30 + mid * 0.26 + big * 0.26 + grain * 0.26;
          float w = 0.55 + d * 0.034, core = exp(-x * x / (w * w)) * smoothstep(3.6, 5.0, d) * exp(-d / 55.0) * 0.98;                 // the propeller's churn
          float arm = exp(-pow((x - (0.9 + d * 0.150)) / (0.28 + d * 0.016), 2.0)) * exp(-d / 30.0) * 0.95 * smoothstep(0.0, 1.5, d);    // the arms of the V
          float foil = exp(-pow((x - 1.25) / 0.17, 2.0)) * exp(-d / 13.0) * 0.9;                                                         // where each foil cuts in
          float k = clamp(max(core, max(arm, foil)), 0.0, 1.0) * vF.z, white = smoothstep(0.90 - k, 1.36 - k, net + 0.1 * k);
          float stir = clamp(core * 0.9 + arm * 0.25, 0.0, 1.0) * vF.z * 0.42;                                                          // pale, airy water under the foam
          float al = white * 0.94 + stir * (1.0 - white); if (al < 0.004) discard;
          gl_FragColor = vec4(mix(vec3(0.20, 0.52, 0.60), vec3(0.93, 0.95, 0.96), white / max(al, 0.001) * 0.94), al);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  // one boat: where its foils are now, which way it points, how hard it is running (0 to 1), and `back(d, out)`, its way d metres ago
  add(id, x, z, fx, fz, go, back) {
    if (this.n >= this.cap) return; const { rows, cols } = this, now = this.water.t, H = rows - 1; let q = this.paths.get(id);
    if (!q || Math.hypot(q.x - x, q.z - z) > 40 || now - q.t > 3) {
      q = { p: [], t: now, x, z }; const o = {}; for (let i = 0; i < H; i++) { back((i + 1) * GAP, o); q.p.push({ x: o.x, z: o.z, go, t: now - (i + 1) * GAP / 50 }); } this.paths.set(id, q);
    }
    q.x = x; q.z = z; q.t = now; const f0 = q.p[0], gone = Math.hypot(f0.x - x, f0.z - z);
    if (gone > GAP) { const n = Math.min(8, Math.floor(gone / GAP)), dx = (x - f0.x) / gone, dz = (z - f0.z) / gone; for (let i = 1; i <= n; i++) { const e = q.p.pop(); e.x = f0.x + dx * GAP * i; e.z = f0.z + dz * GAP * i; e.go = go; e.t = now; q.p.unshift(e); } }
    let k = this.n++ * rows * cols, d = 0, px = x, pz = z; const A = this.a.array, B = this.b.array;
    for (let i = 0; i < rows; i++) {
      const c = i ? q.p[i - 1] : null, cx = c ? c.x : x, cz = c ? c.z : z; d += Math.hypot(cx - px, cz - pz);
      const u = i > 1 ? q.p[i - 2] : i ? { x, z } : null, v = i < rows - 1 ? q.p[i] : c; let tx = u ? u.x - v.x : fx, tz = u ? u.z - v.z : fz; const l = Math.hypot(tx, tz); if (l > 1e-3) { tx /= l; tz /= l; } else { tx = fx; tz = fz; }
      const wide = 2.2 + d * 0.21, on = (c ? c.go * Math.exp(-(now - c.t) / 3.2) : go) * clamp((rows - 1 - i) / 9, 0, 1);
      for (let j = 0; j < cols; j++, k++) { const s = (j / (cols - 1) * 2 - 1) * wide; A[k * 3] = cx - tz * s; A[k * 3 + 2] = cz + tx * s; B[k * 3] = s; B[k * 3 + 1] = d; B[k * 3 + 2] = on; }
      px = cx; pz = cz;
    }
  }
  end() { this.geo.setDrawRange(0, this.n * (this.rows - 1) * (this.cols - 1) * 6); this.mesh.visible = this.n > 0; this.a.needsUpdate = this.b.needsUpdate = true; }
  dispose() { this.geo.dispose(); this.mesh.material.dispose(); }
}

// Water thrown up by a boat at speed: a tail behind the propeller, a fan off each foil, and a burst when the bow meets a
// crest. n: how much of it (phones get less)
const P = new THREE.Vector3(), V = new THREE.Vector3(), F = new THREE.Vector3(), S = new THREE.Vector3();
export function spray(air, water, ob, g, scale, v, dt, n) {
  const go = clamp((v - 9) / 32, 0, 1); if (go <= 0 || dt <= 0) return;
  F.set(1, 0, 0).applyQuaternion(g.quaternion); F.y = 0; F.normalize(); S.set(-F.z, 0, F.x);
  const R = Math.random, one = (x, z, keep, up, side, size, life, a) => {
    P.copy(g.position).addScaledVector(F, x * scale).addScaledVector(S, z * scale); P.y = water.y + water.height(P.x, P.z) + 0.05;
    V.copy(F).multiplyScalar(v * keep * (0.8 + R() * 0.4)).addScaledVector(S, side + (R() - 0.5) * 1.6); V.y = up * (0.45 + R() * 0.75); P.addScaledVector(F, -v * dt * R());
    air.puff(P, V, size * (0.7 + R() * 0.7), life * (0.7 + R() * 0.6), a * (0.6 + 0.4 * go), 13);
  };
  const many = (rate) => { const q = rate * 2 * n * go * dt; return Math.floor(q) + (R() < q % 1 ? 1 : 0); };
  for (let i = many(120); i > 0; i--) one(-3.8, (R() - 0.5) * 0.25, 0.55, 9.5 * (0.5 + 0.5 * go), 0, 0.55, 1.0, 0.85);
  for (const z of [1.3, -1.3]) for (let i = many(55); i > 0; i--) one(0.4, z, 0.55, 3.4, Math.sign(z) * 3.6, 0.3, 0.55, 0.7);
  // the bow: it rises, comes down on the next wave, and throws water out to both sides
  const h = water.height(g.position.x + F.x * 2.6 * scale, g.position.z + F.z * 2.6 * scale); if (h > 0.17 && (ob.bow ?? 0) <= 0.17) ob.slap = 0.16; ob.bow = h;
  if (ob.slap > 0) { ob.slap -= dt; for (let i = many(260); i > 0; i--) { const z = R() < 0.5 ? 1 : -1; one(1.0 + R() * 0.9, z * 0.42, 0.62, 3.1, z * 4.6, 0.3, 0.6, 0.62); } }
}
