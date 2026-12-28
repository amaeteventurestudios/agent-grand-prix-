// Can the camera see the car? Every solid thing on the course, kept as triangles sorted into squares on the map,
// so that a look from one point to another costs next to nothing and can be asked many times a frame.
import * as THREE from 'three';

const CELL = 20, SMALL = 90;       // metres; a repeated thing with more triangles than this counts as its box
const BOX = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];

export class Sight {
  constructor(world) {
    const skip = new Set([world.carGroup, world.ring, world.halo, world.sky, world.clouds?.group, world.scCar, world.water?.mesh, world.boats?.group, world.rings?.core, world.rings?.lamps, world.pads?.ring].filter(Boolean)), P = world.paddock;
    // the people and what they carry never count
    if (P) for (const m of [P.bodies, P.helmets, P.hoses, ...Object.values(P.figs || {}), ...Object.values(P.kitM || {})]) if (m) skip.add(m);
    const tris = [], m4 = new THREE.Matrix4(), a = new THREE.Vector3();
    const solid = (o) => {
      if (!o.isMesh || o.isSkinnedMesh || !o.visible || !o.geometry?.attributes.position) return false;
      const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.transparent || m.depthWrite === false || m.side === THREE.BackSide) return false;
      if (o.isInstancedMesh && o.instanceMatrix.usage === THREE.DynamicDrawUsage) return false;
      for (let q = o; q; q = q.parent) if (skip.has(q)) return false;
      return true;
    };
    world.scene.updateMatrixWorld(true);
    world.scene.traverse((o) => {
      if (!solid(o)) return;
      const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, box = o.isInstancedMesh && n / 3 > SMALL;
      if (box && !g.boundingBox) g.computeBoundingBox();
      const pts = box ? new Float32Array(24) : new Float32Array(p.count * 3), B = g.boundingBox;
      if (box) for (let i = 0; i < 8; i++) { pts[i * 3] = i & 1 ? B.max.x : B.min.x; pts[i * 3 + 1] = i & 2 ? B.max.y : B.min.y; pts[i * 3 + 2] = i & 4 ? B.max.z : B.min.z; }
      else for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); a.toArray(pts, i * 3); }
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k, m4); m4.premultiply(o.matrixWorld); } else m4.copy(o.matrixWorld);
        const w = new Float32Array(pts.length); for (let i = 0; i < pts.length; i += 3) a.fromArray(pts, i).applyMatrix4(m4).toArray(w, i);
        const c = box ? 36 : n; for (let i = 0; i + 2 < c; i += 3) for (let j = 0; j < 3; j++) { const v = (box ? BOX[i + j] : ix ? ix.getX(i + j) : i + j) * 3; tris.push(w[v], w[v + 1], w[v + 2]); }
      }
    });
    this.t = new Float32Array(tris); const T = this.t; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < T.length; i += 3) { x0 = Math.min(x0, T[i]); x1 = Math.max(x1, T[i]); z0 = Math.min(z0, T[i + 2]); z1 = Math.max(z1, T[i + 2]); }
    // ground that reaches past the course is met only by looks that go below it, and none do: leave the far cells out
    const lim = 9000; this.x0 = x0 = Math.max(x0, -lim); this.z0 = z0 = Math.max(z0, -lim); this.nx = Math.ceil((Math.min(x1, lim) - x0) / CELL) + 1; this.nz = Math.ceil((Math.min(z1, lim) - z0) / CELL) + 1;
    const each = (f) => {
      for (let i = 0; i < T.length; i += 9) {
        const u0 = Math.floor((Math.min(T[i], T[i + 3], T[i + 6]) - x0) / CELL), u1 = Math.floor((Math.max(T[i], T[i + 3], T[i + 6]) - x0) / CELL);
        const v0 = Math.floor((Math.min(T[i + 2], T[i + 5], T[i + 8]) - z0) / CELL), v1 = Math.floor((Math.max(T[i + 2], T[i + 5], T[i + 8]) - z0) / CELL);
        if ((u1 - u0 + 1) * (v1 - v0 + 1) > 2500) continue;       // the ground and the sea
        for (let v = Math.max(0, v0); v <= Math.min(this.nz - 1, v1); v++) for (let u = Math.max(0, u0); u <= Math.min(this.nx - 1, u1); u++) f(v * this.nx + u, i);
      }
    };
    const at = this.at = new Uint32Array(this.nx * this.nz + 1); each((c) => { at[c + 1]++; }); for (let i = 1; i < at.length; i++) at[i] += at[i - 1];
    const fill = at.slice(), list = this.list = new Uint32Array(at[at.length - 1]); each((c, i) => { list[fill[c]++] = i; });
  }

  // Is the way from the car (p) to the camera (c) open? The first metre at the car and the last bit at the lens don't count
  clear(p, c, near = 1, far = 0.3) {
    const dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, L = Math.hypot(dx, dy, dz); if (L < near + far) return true;
    const t0 = near / L, t1 = 1 - far / L, T = this.t; let u = Math.floor((p.x - this.x0) / CELL), v = Math.floor((p.z - this.z0) / CELL);
    const su = Math.sign(dx), sv = Math.sign(dz), eu = Math.floor((c.x - this.x0) / CELL), ev = Math.floor((c.z - this.z0) / CELL);
    const ku = su ? CELL / Math.abs(dx) : Infinity, kv = sv ? CELL / Math.abs(dz) : Infinity;
    let tu = su ? ((u + (su > 0 ? 1 : 0)) * CELL + this.x0 - p.x) / dx : Infinity, tv = sv ? ((v + (sv > 0 ? 1 : 0)) * CELL + this.z0 - p.z) / dz : Infinity;
    for (let n = Math.abs(eu - u) + Math.abs(ev - v); n >= 0; n--) {
      if (u >= 0 && v >= 0 && u < this.nx && v < this.nz) for (let k = this.at[v * this.nx + u], e = this.at[v * this.nx + u + 1]; k < e; k++) {
        const i = this.list[k], ax = T[i], ay = T[i + 1], az = T[i + 2], e1x = T[i + 3] - ax, e1y = T[i + 4] - ay, e1z = T[i + 5] - az, e2x = T[i + 6] - ax, e2y = T[i + 7] - ay, e2z = T[i + 8] - az;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-9 && det < 1e-9) continue;
        const q = 1 / det, sx = p.x - ax, sy = p.y - ay, sz = p.z - az, a = (sx * px + sy * py + sz * pz) * q; if (a < 0 || a > 1) continue;
        const rx = sy * e1z - sz * e1y, ry = sz * e1x - sx * e1z, rz = sx * e1y - sy * e1x, b = (dx * rx + dy * ry + dz * rz) * q; if (b < 0 || a + b > 1) continue;
        const t = (e2x * rx + e2y * ry + e2z * rz) * q; if (t > t0 && t < t1) return false;
      }
      if (tu < tv) { u += su; tu += ku; } else { v += sv; tv += kv; }
    }
    return true;
  }
}
