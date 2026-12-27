// The name painted on each boat, one per driver, on the deck beside the cockpit, both sides. The letters are drawn on a copy of
// the hull's own panels, so they follow its shape.
import * as THREE from 'three';
import { BOATS } from './venue.js';

const LIST = Object.entries(BOATS).flatMap(([t, n]) => n.map((x, k) => [`${t}-${k}`, x]));

// where the letters go, in the boat's own metres: from x0 (stern end) to x1 (bow end), on panels that face the way
// of `n`, on one side of the middle
const SPOT = { x0: -1.6, x1: 0.48, z0: 0.835, z1: 1.095 };
const CW = 1024, CH = 128;

export function boatNames(world, model, scale) {
  const pos = [], nor = [], uv = [], v = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), e = new THREE.Vector3();
  for (const p of model.lods[0]) {
    if (p.glass || p.wheel || p.prop) continue;
    const a = p.geo.attributes.position, ix = p.geo.index, N = ix ? ix.count : a.count;
    for (let t = 0; t < N; t += 3) {
      v.forEach((q, k) => q.fromBufferAttribute(a, ix ? ix.getX(t + k) : t + k).applyMatrix4(p.local));
      n.subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0])).normalize(); if (n.y < 0.45) continue;
      const sd = v[0].z + v[1].z + v[2].z < 0 ? -1 : 1, x = v.map((q) => q.x), z = v.map((q) => q.z * sd), y = Math.min(...v.map((q) => q.y));
      if (Math.max(...x) < SPOT.x0 || Math.min(...x) > SPOT.x1 || Math.max(...z) < SPOT.z0 || Math.min(...z) > SPOT.z1 || y < 0.9) continue;
      for (const q of v) {      // read from the outside of the boat, looking in
        const u = (q.x - SPOT.x0) / (SPOT.x1 - SPOT.x0), w = (SPOT.z1 - q.z * sd) / (SPOT.z1 - SPOT.z0);
        pos.push(q.x + n.x * 0.006, q.y + n.y * 0.006, q.z + n.z * 0.006); nor.push(n.x, n.y, n.z); uv.push(sd > 0 ? u : 1 - u, w);
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const cv = document.createElement('canvas'); cv.width = CW * 2; cv.height = CH * 10; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  LIST.forEach(([, s], i) => { let h = 112; do c.font = `italic 700 ${h -= 4}px "Barlow Semi Condensed", system-ui, sans-serif`; while (c.measureText(s).width > CW * 0.94); c.fillText(s, (i % 2 + 0.5) * CW, (Math.floor(i / 2) + 0.54) * CH); });
  const map = new THREE.CanvasTexture(cv); map.anisotropy = 8;
  const cap = 80, slot = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('slot', slot);
  const m = new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float slot; varying float vSlot; varying vec2 vCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSlot = slot; vCell = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSlot; varying vec2 vCell;')
      .replace('#include <map_fragment>', 'if (vCell.x < 0.0 || vCell.x > 1.0 || vCell.y < 0.0 || vCell.y > 1.0) discard; float k = floor(vSlot + 0.5); vec2 at = vec2((mod(k, 2.0) + vCell.x) / 2.0, 1.0 - (floor(k / 2.0) + 1.0 - vCell.y) / 10.0); diffuseColor.a *= texture2D(map, at).a;');
  };
  const im = new THREE.InstancedMesh(g, m, cap); im.setColorAt(0, new THREE.Color('#fff')); im.frustumCulled = false; im.count = 0; im.receiveShadow = true; world.carGroup.add(im);
  const M = new THREE.Matrix4(), S = new THREE.Vector3(scale, scale, scale), C = new THREE.Color();
  return {
    count: pos.length / 9,
    // light letters on dark paint, dark on light
    update(list) {
      let k = 0;
      for (const q of list) {
        const i = LIST.findIndex((e2) => e2[0] === q.who); if (i < 0 || k >= cap) continue;
        im.setMatrixAt(k, M.compose(q.group.position, q.group.quaternion, S)); C.set(q.c1); const lum = 0.3 * C.r + 0.59 * C.g + 0.11 * C.b; im.setColorAt(k, C.set(lum > 0.3 ? '#14171c' : '#fffaf0')); slot.setX(k++, i);
      }
      im.count = k; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = slot.needsUpdate = true;
    },
  };
}
