// The 2091 car. It has no wheels: two magnet rails float it over the road, skirts drop at the edges when it has
// to hold on by suction, small jets steer it in the air, and a fan at the back drives it. Eight lights run
// down its spine. Built here from smooth cross-sections, so there is no file to download, and one shape
// takes any team's two colours.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const col = (h) => new THREE.Color(h);
export const SPINE = Array.from({ length: 8 }, (_, i) => [0.05 - i * 0.29, 0.905 - i * 0.012]);

// a smooth body through cross-sections [x, half width, bottom, top, squareness, z]; paint(angle, x) gives the colour
function loft(sec, paint, M = 20, sub = 3) {
  const S = [];
  for (let i = 0; i < sec.length - 1; i++) for (let k = 0; k < sub; k++) {
    const t = k / sub, p = (a) => sec[Math.max(0, Math.min(sec.length - 1, a))];
    S.push(sec[i].map((_, j) => { const a = p(i - 1)[j], b = p(i)[j], c = p(i + 1)[j], d = p(i + 2)[j]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }));
  }
  S.push(sec[sec.length - 1]);
  const pos = [], cols = [], idx = [];
  S.forEach(([x, w, y0, y1, n, z], i) => {
    for (let m = 0; m <= M; m++) {
      const a = m / M * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / n;
      pos.push(x, (y0 + y1) / 2 + Math.sign(s) * Math.abs(s) ** e * (y1 - y0) / 2, z + Math.sign(c) * Math.abs(c) ** e * Math.max(0.004, w));
      const q = paint(a, x); cols.push(q.r, q.g, q.b);
      if (i && m) { const b = i * (M + 1) + m; idx.push(b - M - 2, b - 1, b - M - 1, b - 1, b, b - M - 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// a flat blade from four corners [x, y, z], with a little thickness
function blade(p, t, c) {
  const pos = [], q = (a, b, d, e) => pos.push(...a, ...b, ...d, ...a, ...d, ...e);
  const u = p.map(([x, y, z]) => [x, y + t, z]), n = p.map(([x, y, z]) => [x, y - t, z]);
  q(...u); q(n[3], n[2], n[1], n[0]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(u[i], n[i], n[j], u[j]); }
  return tint(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), c);
}
function tint(g, c) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals(); return g;
}

export function skyCarGeometry(c1, c2, scale) {
  const A = col(c1), B = col(c2), dark = col('#14161b'), glass = col('#0a1a2b'), grey = col('#3a404a');
  const up = (a) => Math.sin(a);
  const g = [];
  // the hull: a long low nose, wide shoulders, a tapered tail; a stripe of the second colour down the nose
  g.push(loft([[2.85, 0.03, 0.26, 0.32, 2, 0], [2.3, 0.16, 0.21, 0.42, 2.2, 0], [1.4, 0.36, 0.18, 0.62, 2.4, 0], [0.5, 0.5, 0.17, 0.8, 2.6, 0], [-0.5, 0.52, 0.17, 0.88, 2.4, 0], [-1.5, 0.4, 0.2, 0.84, 2.2, 0], [-2.2, 0.3, 0.3, 0.78, 2, 0]],
    (a, x) => up(a) < -0.55 ? dark : Math.abs(Math.cos(a)) < 0.3 && up(a) > 0 && x > 0.9 ? B : A, 24, 4));
  // the canopy
  g.push(loft([[1.25, 0.05, 0.6, 0.66, 2, 0], [0.85, 0.24, 0.58, 0.86, 2.2, 0], [0.35, 0.3, 0.6, 1.02, 2.2, 0], [-0.15, 0.22, 0.7, 1.0, 2.2, 0], [-0.5, 0.06, 0.8, 0.92, 2, 0]], () => glass, 16, 4));
  for (const s of [1, -1]) {
    // the magnet rails: long pods that ride just off the road
    g.push(loft([[2.0, 0.04, 0.14, 0.2, 3, s * 0.8], [1.6, 0.14, 0.09, 0.34, 3, s * 0.83], [0.6, 0.19, 0.08, 0.44, 3.4, s * 0.86], [-1.0, 0.21, 0.08, 0.48, 3.4, s * 0.86], [-2.0, 0.17, 0.09, 0.44, 3, s * 0.84], [-2.5, 0.05, 0.16, 0.34, 3, s * 0.8]],
      (a, x) => up(a) < -0.2 ? dark : up(a) > 0.75 ? B : x < -1.7 ? dark : A, 16, 3));
    // the decks that join them to the hull, with an open air channel in front
    g.push(blade([[1.35, 0.33, s * 0.28], [0.9, 0.31, s * 0.75], [0.35, 0.31, s * 0.75], [0.65, 0.34, s * 0.4]], 0.025, B));
    g.push(blade([[0.05, 0.42, s * 0.42], [-0.35, 0.38, s * 0.8], [-1.9, 0.38, s * 0.8], [-1.75, 0.46, s * 0.3]], 0.03, A));
    // front canards and the two swept tail fins
    g.push(blade([[2.45, 0.27, s * 0.12], [2.0, 0.24, s * 1.0], [1.72, 0.24, s * 1.0], [2.0, 0.27, s * 0.2]], 0.018, B));
    g.push(blade([[-1.35, 0.5, s * 0.8], [-2.15, 1.12, s * 0.98], [-2.55, 1.12, s * 0.98], [-2.25, 0.46, s * 0.8]], 0.022, A));
    g.push(blade([[-2.12, 1.09, s * 0.97], [-2.05, 1.15, s * 0.5], [-2.42, 1.15, s * 0.5], [-2.52, 1.09, s * 0.97]], 0.02, B));
  }
  // the ridge the spine lights sit on
  g.push(loft([[0.2, 0.03, 0.82, 0.88, 3, 0], [-0.3, 0.09, 0.8, 0.905, 3, 0], [-1.6, 0.09, 0.76, 0.87, 3, 0], [-2.15, 0.05, 0.7, 0.8, 3, 0]], () => dark, 10, 2));
  // the fan and its ring
  const ring = new THREE.TorusGeometry(0.4, 0.06, 10, 28); ring.scale(1, 1, 2.2); ring.rotateY(Math.PI / 2); ring.translate(-2.32, 0.6, 0); g.push(tint(ring, B));
  const hub = new THREE.ConeGeometry(0.1, 0.34, 12); hub.rotateZ(Math.PI / 2); hub.translate(-2.45, 0.6, 0); g.push(tint(hub, grey));
  for (let k = 0; k < 9; k++) { const b = new THREE.BoxGeometry(0.03, 0.34, 0.11); b.rotateY(0.6); b.translate(0, 0.2, 0); b.rotateX(k / 9 * Math.PI * 2); b.translate(-2.33, 0.6, 0); g.push(tint(b, grey)); }
  const m = mergeGeometries(g.map((x) => { const y = x.index ? x.toNonIndexed() : x; return y; }));
  g.forEach((x) => x.dispose()); m.scale(scale, scale, scale);
  return m;
}

// the skirts: a thin wall down each side that drops to the road (drawn at its full drop, scaled up out of sight)
export function skirtGeometry(scale) {
  const parts = [];
  for (const s of [1, -1]) { const b = new THREE.BoxGeometry(3.6, 0.3, 0.05); b.translate(-0.3, -0.15, s * 1.03); parts.push(b); }
  const f = new THREE.BoxGeometry(0.05, 0.3, 2.06); f.translate(1.5, -0.15, 0); parts.push(f);
  const r = f.clone(); r.translate(-3.6, 0, 0); parts.push(r);
  const g = mergeGeometries(parts); g.scale(scale, scale, scale); return g;
}
