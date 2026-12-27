// Modelled cars, built in Blender (see art/vehicles) and exported as compressed GLB files with three
// levels of detail. Every vertex carries a livery mask in its colour (R primary, G secondary,
// B light strip, A finish), so one file serves every team: the shader tints it per car.
// All cars at one level of detail are drawn together (instancing), a handful of draw calls in all.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

import { MACHINES } from './carspec.js';
import { FINISHES } from './data.js';

export const MODELS = MACHINES;

// a compressed GLB from assets/ (path without the extension); some hosts won't serve .glb files,
// so the same file can come as a base64 module beside it
const files = new Map();
export function loadGLB(path) {
  if (!files.has(path)) {
    files.set(path, new Promise((res, rej) => {
      const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
      const fallback = () => import(`../assets/${path}.glb.js`)
        .then((m) => { const b = Uint8Array.from(atob(m.default), (c) => c.charCodeAt(0)); l.parse(b.buffer, '', (g) => res(g.scene), rej); }).catch(rej);
      l.load(new URL(`../assets/${path}.glb`, import.meta.url).href, (g) => res(g.scene), undefined, fallback);
    }));
  }
  return files.get(path);
}

const cache = new Map();
export function loadCar(id) {
  if (!cache.has(id)) cache.set(id, loadGLB(`vehicles/${id}/${id}`).then((scene) => parse(scene, id)));
  return cache.get(id);
}

// each level: its parts (geometry + placement in the car), wheels marked with their hub
function parse(root, id) {
  root.updateMatrixWorld(true);
  const lods = [], cams = {};
  for (let i = 0; i < 3; i++) {
    const L = root.getObjectByName(`${id}_LOD${i}`);
    const inv = L.matrixWorld.clone().invert(), parts = [];
    L.traverse((o) => {
      if (o.isMesh) {
        const local = inv.clone().multiply(o.matrixWorld);
        // the compressor moves each mesh into an unnamed node inside the one that carries its name
        let name = o.name; for (let q = o.parent; q && q !== L; q = q.parent) name = `${q.name}/${name}`;
        const wheel = /wheel_(FL|FR|RL|RR)/.exec(name)?.[1] || null;
        const glass = /glass/.test(name) || /glass/.test(o.material?.name || '');
        const prop = /prop_/.test(name) ? (/lower/.test(name) ? -1 : 1) * (/right/.test(name) ? -1 : 1) : 0;      // which way it turns
        const part = { geo: o.geometry, local, wheel, glass, prop };
        if (!wheel && !glass) markHelmet(o.geometry, local);
        if (glass) { const b = new THREE.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(local); part.front = new THREE.Vector3(b.max.x, b.min.y, 0); }
        if (wheel || prop) {
          o.geometry.computeBoundingBox();
          const hub = o.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(local);
          part.hub = hub;
          if (prop) { const s = o.geometry.boundingBox.clone().applyMatrix4(local).getSize(new THREE.Vector3()); part.reach = Math.max(s.x, s.z) / 2; }
          part.pre = new THREE.Matrix4().makeTranslation(-hub.x, -hub.y, -hub.z).multiply(local);
        }
        parts.push(part);
        if (SCREWS[id] && !glass) splitScrew(part, parts, SCREWS[id]);
      } else if (o.name.startsWith('cam_')) cams[o.name.slice(4)] = o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    });
    lods.push(parts);
  }
  return { id, lods, cams };
}

// A boat's propeller is part of its hull mesh: take the triangles round its hub out into a part of their own, so that it
// can turn. at: the hub; r, l: how far it reaches, across and along; grow: drawn a little larger, to be seen at speed
const SCREWS = { skiff: { at: [-3.54, 0.345, 0], r: 0.135, l: 0.075, grow: 2.1 } };
function splitScrew(part, parts, { at, r, l, grow }) {
  const g = part.geo, p = g.attributes.position, ix = g.index.array, v = new THREE.Vector3(), own = [], rest = [];
  const inside = (i) => { v.fromBufferAttribute(p, i).applyMatrix4(part.local); return Math.abs(v.x - at[0]) < l && Math.hypot(v.y - at[1], v.z - at[2]) < r; };
  for (let t = 0; t < ix.length; t += 3) (inside(ix[t]) && inside(ix[t + 1]) && inside(ix[t + 2]) ? own : rest).push(ix[t], ix[t + 1], ix[t + 2]);
  if (!own.length) return;
  const cut = (list) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(list); return q; }, hub = new THREE.Vector3(...at);
  part.geo = cut(rest); parts.push({ geo: cut(own), local: part.local, wheel: null, glass: false, prop: 0, screw: true, hub, pre: new THREE.Matrix4().makeScale(1.3, grow, grow).multiply(new THREE.Matrix4().makeTranslation(-hub.x, -hub.y, -hub.z)).multiply(part.local) });
}

// the driver's helmet is part of the body mesh: find it (the loose piece of the right size sitting in
// the cockpit) and mark its vertices, so a car whose driver has climbed out can leave it out
function markHelmet(geo, local) {
  if (geo.attributes.helm) return;
  const pos = geo.attributes.position, n = pos.count, idx = geo.index;
  const helm = new Float32Array(n);
  geo.setAttribute('helm', new THREE.BufferAttribute(helm, 1));
  if (!idx) return;
  // pieces: vertices joined by triangles
  const up = new Int32Array(n); for (let i = 0; i < n; i++) up[i] = i;
  const find = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  const ix = idx.array;
  for (let t = 0; t < ix.length; t += 3) {
    const a = find(ix[t]), b = find(ix[t + 1]), c = find(ix[t + 2]);
    up[b] = a; up[find(c)] = a;
  }
  const box = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const r = find(i); v.fromBufferAttribute(pos, i).applyMatrix4(local);
    let b = box.get(r); if (!b) box.set(r, b = new THREE.Box3());
    b.expandByPoint(v);
  }
  // in the car's frame: x forward, y up; a helmet is about 0.4 long, 0.26 wide and tall, on the centre line
  let best = null, bs = 1e9;
  const sz = new THREE.Vector3(), ct = new THREE.Vector3();
  for (const [r, b] of box) {
    b.getSize(sz); b.getCenter(ct);
    if (Math.abs(ct.z) > 0.06 || ct.y < 0.3 || ct.y > 0.8 || ct.x < -1.2 || ct.x > 1.2) continue;
    if (sz.x < 0.15 || sz.x > 0.6 || sz.y < 0.1 || sz.y > 0.4 || sz.z < 0.12 || sz.z > 0.36) continue;
    const score = Math.abs(sz.x - 0.4) + Math.abs(sz.y - 0.26) + Math.abs(sz.z - 0.26);
    if (score < bs) { bs = score; best = r; }
  }
  if (best != null) for (let i = 0; i < n; i++) if (find(i) === best) helm[i] = 1;
}

const glow = { value: 0.8 };
// how brightly the light strips glow (the showroom's night preview turns them up)
export const liveryGlow = (k) => { const was = glow.value; if (k !== undefined) glow.value = k; return was; };
// a team's paint finish (gloss when none is set)
export const finishOf = (k) => FINISHES[k] || FINISHES.gloss;

export function liveryMaterial(env) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0, envMap: env, envMapIntensity: 1.0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = glow;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 iC1;\nattribute vec3 iC2;\nattribute vec3 iC3;\nattribute vec2 iF;\nattribute float iE;\nattribute float helm;\nvarying vec3 vC1;\nvarying vec3 vC2;\nvarying vec3 vC3;\nvarying vec2 vF;')
      // an empty cockpit (the driver is out celebrating): the helmet folds away to nothing
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvC1 = iC1; vC2 = iC2; vC3 = iC3; vF = iF;\ntransformed *= 1.0 - step(0.5, helm * iE);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vC1;\nvarying vec3 vC2;\nvarying vec3 vC3;\nvarying vec2 vF;\nuniform float uGlow;')
      .replace('#include <color_fragment>', `
        vec4 mk = vColor;
        // the mask blends between vertices; a sharp step at 0.5, a pixel wide, gives crisp livery edges
        mk.rgb = clamp((mk.rgb - 0.5) / max(fwidth(mk.rgb), vec3(1e-3)) + 0.5, 0.0, 1.0);
        float isMetal = step(0.7, mk.a) * step(mk.a, 0.9);
        vec3 base = mix(vec3(0.010, 0.011, 0.013), vec3(0.11, 0.115, 0.125), isMetal);
        base = mix(base, vC1, mk.r);
        base = mix(base, vC2, mk.g);
        float tail = step(0.6, mk.a) * step(mk.a, 0.7);   // a light strip marked as a tail lamp is always red
        vec3 lit = mix(vC3, vec3(1.0, 0.03, 0.02), tail);
        base = mix(base, mix(lit, vec3(1.0), 0.35 * (1.0 - tail)), mk.b);
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', `
        // painted panels take the team's finish (gloss, satin, matte, metallic); carbon, metal and rubber keep theirs
        float painted = step(0.95, mk.a) * clamp(mk.r + mk.g, 0.0, 1.0);
        float roughnessFactor = mix(mix(clamp(0.86 - 0.66 * mk.a, 0.2, 0.9), 0.32, isMetal), vF.x, painted);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(isMetal * 0.85, vF.y, painted);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += mk.b * lit * uGlow;');
  };
  m.customProgramCacheKey = () => 'agp-livery-5';
  return m;
}

// an environment map from the venue's own sky, so paint and glass reflect the right colours
export function skyEnv(renderer, world) {
  const s = new THREE.Scene(), sky = world.sky.clone();
  sky.scale.setScalar(40 / 4000); s.add(sky);
  const g = new THREE.Mesh(new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: world.venue.time === 'night' ? '#15171c' : '#5d6168' }));
  g.position.y = -1.5; s.add(g);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02, 0.1, 100); pm.dispose();
  return rt;
}

const M = new THREE.Matrix4(), W = new THREE.Matrix4(), R = new THREE.Matrix4(), Y = new THREE.Matrix4(), Sc = new THREE.Matrix4();
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), V = new THREE.Vector3(1, 1, 1), C = new THREE.Color();

// a rotor's blur: two soft bright sweeps behind the blades, a pale disc and a brighter rim
function blurMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP;
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x) / 3.14159265;          // two blades: the pattern repeats every half turn
        float sweep = pow(1.0 - fract(a), 2.0), rim = smoothstep(0.86, 0.95, r) * (1.0 - smoothstep(0.975, 1.0, r));
        float k = smoothstep(0.08, 0.3, r) * (1.0 - smoothstep(0.97, 1.0, r));
        gl_FragColor = vec4(mix(vec3(0.75, 0.8, 0.86), vec3(1.0), sweep), k * (0.16 + 0.5 * sweep) + rim * (0.4 + 0.5 * sweep));
      }`,
  });
}

// the race cars (and the paddock's spare cars) drawn from one model
export class Fleet {
  constructor(world, model, scale, cap = 48) {
    this.world = world; this.model = model; this.scale = scale;
    // every fleet in a world shares one environment map and one pair of materials
    const sh = world.carShared ||= (() => {
      const env = skyEnv(world.renderer, world);
      const mat = liveryMaterial(env.texture);
      const glassMat = new THREE.MeshStandardMaterial({ color: '#0a0d12', roughness: 0.04, metalness: 0, envMap: env.texture, envMapIntensity: 1.4, transparent: true, opacity: 0.72 });
      return { env, mat, glassMat, dispose() { mat.dispose(); glassMat.dispose(); env.dispose(); } };
    })();
    this.env = sh.env; this.mat = sh.mat; this.glassMat = sh.glassMat;
    this.group = new THREE.Group(); world.scene.add(this.group);
    this.cap = cap;
    this.layers = model.lods.map((parts, lod) => parts.map((p) => {
      const geo = p.geo.clone();
      geo.setAttribute('iC1', new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3));
      geo.setAttribute('iC2', new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3));
      geo.setAttribute('iC3', new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3));
      geo.setAttribute('iF', new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 2), 2));
      geo.setAttribute('iE', new THREE.InstancedBufferAttribute(new Float32Array(this.cap), 1));
      const im = new THREE.InstancedMesh(geo, p.glass ? this.glassMat : this.mat, this.cap);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false; im.count = 0;
      this.group.add(im);
      return { im, p };
    }));
    // every car's shadow comes from its lightest body, drawn only into the shadow map
    const sp = model.lods[2].find((p) => !p.wheel && !p.glass);
    this.shadow = { im: new THREE.InstancedMesh(sp.geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), this.cap), local: sp.local };
    this.shadow.im.castShadow = true; this.shadow.im.frustumCulled = false; this.shadow.im.count = 0;
    this.group.add(this.shadow.im);
    // rotors: a spinning blur over the blades, so they read as turning from any distance and at any frame rate
    this.nProps = model.lods[0].filter((p) => p.prop).length;
    if (this.nProps) {
      this.blur = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), blurMaterial(), this.cap * this.nProps);
      this.blur.frustumCulled = false; this.blur.count = 0; this.blur.renderOrder = 3; this.blur.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(this.blur);
    }
    this.state = new Map(); // per car: wheel spin, steer, last position
    this.glowDefault = MACHINES.find((c) => c.id === model.id)?.glow || '#d8f0ff';
  }

  setGlow(k) { glow.value = k; }

  counts() { return this.layers.map((L) => L[0].im.count); }

  // cars: [{ id, group, c1, c2, glow, selected }]; the camera picks each car's level of detail
  update(cars, camera, dt) {
    for (const L of this.layers) for (const { im } of L) im.count = 0;
    const sh = this.shadow; sh.im.count = 0; if (this.blur) this.blur.count = 0;
    const tanF = Math.tan(camera.fov * Math.PI / 360), lite = this.world.lite;
    for (const c of cars) {
      if (!c.group.visible) continue;
      let st = this.state.get(c.id);
      if (!st) { st = { spin: 0, steer: 0, x: c.group.position.x, z: c.group.position.z, ry: c.group.rotation.y }; this.state.set(c.id, st); }
      if (dt > 0) {
        const mv = c.moved ?? Math.hypot(c.group.position.x - st.x, c.group.position.z - st.z);
        st.spin = (st.spin + mv / (0.34 * this.scale)) % (Math.PI * 2);
        let dy = c.group.rotation.y - st.ry; if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2;
        st.turn = ((st.turn || 0) + (c.still ? 0 : dt * 27)) % (Math.PI * 2);
        st.steer += (THREE.MathUtils.clamp(dy / Math.max(dt, 1e-3) * 0.35, -0.4, 0.4) - st.steer) * Math.min(1, dt * 8);
        if (c.steer !== undefined) st.steer = c.steer;
      }
      st.x = c.group.position.x; st.z = c.group.position.z; st.ry = c.group.rotation.y;
      // how big the car is on screen picks the detail: close-ups get the full model
      const px = 5.4 * this.scale / (Math.max(0.1, camera.position.distanceTo(c.group.position)) * tanF);
      const lod = px > 2.5 || (c.selected && px > (lite ? 0.6 : 0.3)) ? 0 : px > (lite ? 0.7 : 0.3) ? 1 : 2;
      c.group.updateMatrix();
      W.copy(c.group.matrix).multiply(Sc.makeScale(this.scale, this.scale, this.scale));
      sh.im.setMatrixAt(sh.im.count++, M.copy(W).multiply(sh.local));
      for (const { im, p } of this.layers[lod]) {
        const i = im.count++;
        if (p.wheel) {
          R.makeRotationZ(-st.spin);
          if (p.wheel[0] === 'F') R.premultiply(Y.makeRotationY(st.steer));
          M.makeTranslation(p.hub.x, p.hub.y, p.hub.z).multiply(R).multiply(p.pre);
          im.setMatrixAt(i, M.premultiply(W));
        } else if (p.screw) {
          M.makeTranslation(p.hub.x, p.hub.y, p.hub.z).multiply(R.makeRotationX(st.spin * 2)).multiply(p.pre); im.setMatrixAt(i, M.premultiply(W));
        } else if (p.prop) {
          M.makeTranslation(p.hub.x, p.hub.y, p.hub.z).multiply(R.makeRotationY(p.prop * (st.turn || 0))).multiply(p.pre);
          im.setMatrixAt(i, M.premultiply(W));
          if (!c.still) this.blur.setMatrixAt(this.blur.count++, M.makeTranslation(p.hub.x, p.hub.y, p.hub.z).multiply(R.makeRotationY(p.prop * (st.turn || 0))).multiply(Sc.makeScale(p.reach, 1, p.reach)).premultiply(W));
        } else if (p.glass && c.open > 0) {
          // the canopy tips up and forward on its front edge
          M.makeTranslation(p.front.x, p.front.y, p.front.z).multiply(R.makeRotationZ(-1.05 * c.open)).multiply(Y.makeTranslation(-p.front.x, -p.front.y, -p.front.z)).multiply(p.local); im.setMatrixAt(i, M.premultiply(W));
        } else im.setMatrixAt(i, M.copy(W).multiply(p.local));
        C.set(c.c1); im.geometry.attributes.iC1.setXYZ(i, C.r, C.g, C.b);
        C.set(c.c2); im.geometry.attributes.iC2.setXYZ(i, C.r, C.g, C.b);
        C.set(c.glow || this.glowDefault); im.geometry.attributes.iC3.setXYZ(i, C.r, C.g, C.b);
        const f = finishOf(c.finish); im.geometry.attributes.iF.setXY(i, f.r, f.m);
        im.geometry.attributes.iE.setX(i, c.empty ? 1 : 0);
      }
    }
    sh.im.instanceMatrix.needsUpdate = true; if (this.blur) this.blur.instanceMatrix.needsUpdate = true;
    for (const L of this.layers) for (const { im } of L) {
      if (!im.count) continue;
      im.instanceMatrix.needsUpdate = true;
      im.geometry.attributes.iC1.needsUpdate = im.geometry.attributes.iC2.needsUpdate = im.geometry.attributes.iC3.needsUpdate = im.geometry.attributes.iF.needsUpdate = im.geometry.attributes.iE.needsUpdate = true;
    }
  }

  dispose() {
    this.world.scene.remove(this.group);
    for (const L of this.layers) for (const { im } of L) im.geometry.dispose();
    this.shadow.im.dispose(); if (this.blur) { this.blur.geometry.dispose(); this.blur.material.dispose(); this.blur.dispose(); }
  }
}
