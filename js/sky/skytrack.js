// The raised track (layout 3). Unlike the other circuits it is designed by hand, and every metre of it has a
// height and a roll as well as a place on the map, so it can cross over itself, bank, turn upside down and
// jump. It gives back the same object as generateTrack() in js/track.js, plus:
//   y            height of the road (0 is the start straight)
//   f*, u*, w*   three directions at each metre: forward, up off the road surface, and to the left
//   roll, bank   how far the road is rolled over (radians); 0 is flat, Math.PI is upside down
//   gap          1 where there is no road (the jump)
//   hold         1 where the car must hold itself on by suction (steep walls and upside down)
//   charge       battery gained or spent there, per second
//   mode         what races there: 0 the car, 1 the boat, 2 the aircraft
//   deck         1 where there is a road to stand on (none over the water or in the air)
//   free         1 where nobody crashes, stops or touches (in the air, on the walls, at the docks)
//   air          how far above the line the aircraft fly
//   dock         1 where the drivers stop and change machines
//   stops        the three changes of a lap; js/sky/stops.js moves the machines round them
//   reach        how far to each side the machines (and the docks and platforms) come
//   level        which of the eight steps of height this metre belongs to
//   marks        named places on the lap, for cameras, scenery and the coach
// No Three.js here, so Node can test it.
import { clamp } from '../rng.js';
import { SKY, SKY_LAYOUT } from './venue.js';

export const WATER_Y = -8.1;                 // the river, seen from the start line
const HOME = 760;                             // metres of straight before the line
const FT = 0.3048, D = Math.PI / 180, G = 9.81;
const VMAX = 86, A_LAT = 33, BRAKE = 40;   // as in js/track.js
// Where a driver changes machine, everything stops: ten rows, PITCH metres apart, two drivers to a row.
export const PITCH = 14, ROWS = 10;
export const slotOf = (h, i) => h.s + PITCH * (Math.floor(i / 2) % ROWS);
export const AIR = 12;                       // how high the aircraft fly above their line
export const JUMP = { ramp: 70, rise: 6, gap: 272, fall: 6.4, land: 95, level: 70, speed: 112 };

// The lap, piece by piece: len metres (or a turn: deg, r), climbing or dropping to a level by its end.
// 'a' and 'b' are the two straights stretched so that the lap closes.
function pieces() {
  return [
    // the cars stop on a pier and the drivers climb down into the boats
    { id: 'pier1', len: 330, y: -5 },
    { id: 'splash', len: 90, y: WATER_Y, water: true },
    { id: 'swing1', deg: 40, r: 230, more: 60, water: true },
    { id: 'swing2', deg: -80, r: 230, more: 60, water: true },
    { id: 'swing3', deg: 40, r: 230, more: 130, water: true },
    { id: 'pier2', len: 330, y: -5 },                               // the boats dock, the aircraft take off
    { id: 'climb', deg: 540, r: 128, to: 20, bank: 24 },            // round the tower, up to the top
    { id: 'top', len: 200 },
    { id: 'drop', deg: 90, r: 190, to: 10, bank: 24, more: 240 },   // down over the start straight
    { id: 'wall', deg: -90, r: 150, bank: 78 },
    { id: 'dive', len: 330, to: 5 },
    { id: 'pad', len: 400 },                                        // they land, and the cars take over
    { id: 'west', deg: -90, r: 170, bank: 28, to: 16, span: 3 },   // one climb over three pieces
    { id: 'rise', len: 'b' },
    { id: 'north', deg: -90, r: 170, bank: 28 },
    { id: 'rollin', len: 230, roll: [0, 1] },
    { id: 'over', len: 260, roll: [1, 1] },                         // upside down
    { id: 'rollout', len: 230, roll: [1, 2] },
    { id: 'settle', len: 110 },
    { id: 'jump', jump: true },
    { id: 'runout', len: 230 },                                     // room to settle after the landing
    { id: 'east', deg: -90, r: 170, bank: 58, to: 8, more: 330 },
    { id: 'south', deg: -90, r: 150, bank: 60, to: 4 },
    { id: 'canyon', len: 280 },                                     // between the tall buildings
    { id: 'back', len: 'a', to: 2 },
    { id: 'last', deg: -180, r: 175, to: 1, bank: 55 },
    { id: 'home', len: HOME + 290 },
  ];
}

const box = (a, r) => {   // running mean over 2r+1 samples of a closed loop
  const N = a.length, o = new Float64Array(N); let s = 0;
  for (let j = -r; j <= r; j++) s += a[(j + N * 4) % N];
  for (let i = 0; i < N; i++) { o[i] = s / (2 * r + 1); s += a[(i + r + 1) % N] - a[(i - r + N) % N]; }
  return o;
};

// lay the pieces end to end on the map (1 m steps); la and lb are the lengths of the two free straights
function plan(la, lb, smooth) {
  const J = JUMP, kap = [], seg = [], P = pieces(), frac = [];
  P.forEach((p, n) => {
    const jl = J.ramp + J.gap + J.land + J.level;
    const arc = p.deg ? Math.abs(p.deg) * D * p.r : 0, line = p.jump ? jl : p.len === 'a' ? la : p.len === 'b' ? lb : p.len || p.more || 0;
    p.i0 = kap.length;
    const na = Math.round(arc), nl = Math.round(line);
    for (let i = 0; i < na; i++) { kap.push(p.deg * D / na); seg.push(n); }
    for (let i = 0; i < nl; i++) { kap.push(0); seg.push(n); }
    p.i1 = kap.length; p.arcEnd = p.i0 + na;
    frac.push([arc - na, line - nl]);
  });
  // the free straights are whole metres in steps; the remainder shows up as a tiny closing error, spread later
  const k = smooth ? box(box(Float64Array.from(kap), 28), 28) : kap;
  const N = k.length, x = new Float64Array(N + 1), z = new Float64Array(N + 1); let h = 0;
  for (let i = 0; i < N; i++) { const m = h + k[i] / 2; x[i + 1] = x[i] + Math.cos(m); z[i + 1] = z[i] + Math.sin(m); h += k[i]; }
  return { P, k, seg, N, x, z, ex: x[N], ez: z[N] };
}

function close() {
  let la = 700, lb = 520;
  for (let it = 0; it < 12; it++) {
    const p = plan(la, lb, true), q = plan(la + 20, lb, true), r = plan(la, lb + 20, true);
    const a = (q.ex - p.ex) / 20, b = (r.ex - p.ex) / 20, c = (q.ez - p.ez) / 20, d = (r.ez - p.ez) / 20, det = a * d - b * c;
    la -= (d * p.ex - b * p.ez) / det; lb -= (a * p.ez - c * p.ex) / det;
    if (Math.hypot(p.ex, p.ez) < 1) break;
  }
  if (la < 100 || lb < 100) throw new Error('the lap does not close');
  return plan(Math.round(la), Math.round(lb), true);
}

export function skyTrack(venue = SKY) {
  const step = venue.topFeet * FT / Math.max(...venue.levels), Y = (n) => (n - 1) * step;
  const M = close(), { P, N: n0 } = M;
  for (let i = 0; i <= n0; i++) { M.x[i] -= M.ex * i / n0; M.z[i] -= M.ez * i / n0; }

  // slope along the lap: even over each climb or drop, softened at both ends; the jump is written exactly
  const slope = new Float64Array(n0), J = JUMP; let at = 1;
  const jp = P.find((p) => p.jump), tanR = Math.tan(J.rise * D), tanF = Math.tan(J.fall * D);
  const jumpDy = tanR * J.ramp / 2 + (tanR - tanF) * J.gap / 2 - tanF * J.land - tanF * J.level / 2;
  let y0 = 0; const levelOf = new Uint8Array(n0); let li = 0;
  P.forEach((p, n) => {
    if (p.jump) y0 += jumpDy;
    else if (p.y !== undefined) { const dy = p.y - y0, e = Math.min(p.i1, p.i0 + 120); for (let i = p.i0; i < e; i++) slope[i] = dy / (e - p.i0); y0 = p.y; }
    else if (p.to) { const e = P[n + (p.span || 1) - 1].i1, dy = Y(p.to) - y0; for (let i = p.i0; i < e; i++) slope[i] = dy / (e - p.i0); y0 = Y(p.to); at = p.to; li++; }
    p.level = at; for (let i = p.i0; i < p.i1; i++) levelOf[i] = Math.min(li, venue.levels.length - 1);
  });
  let sl = box(box(slope, 30), 30);
  // the softening spills into the straight before the jump and out of it after: the jump keeps its own shape
  for (let i = jp.i0; i < jp.i1; i++) {
    const d = i - jp.i0 + 0.5;
    sl[i] = d < J.ramp ? tanR * d / J.ramp : d < J.ramp + J.gap ? tanR - (tanR + tanF) * (d - J.ramp) / J.gap
      : d < J.ramp + J.gap + J.land ? -tanF : -tanF * (1 - (d - J.ramp - J.gap - J.land) / J.level);
  }
  // whatever that changed in total is put back over the long climb, so the lap ends at the height it began
  let sum = 0; for (let i = 0; i < n0; i++) sum += sl[i];
  const rise = { i0: P.find((p) => p.id === 'west').i0, i1: P.find((p) => p.id === 'north').i1 }, w = new Float64Array(n0); let ws = 0;
  for (let i = rise.i0; i < rise.i1; i++) { w[i] = Math.sin(Math.PI * (i - rise.i0 + 0.5) / (rise.i1 - rise.i0)); ws += w[i]; }
  for (let i = 0; i < n0; i++) sl[i] -= sum * w[i] / ws;

  // roll: banks in the corners, plus the ribbon that turns right over
  const bankT = new Float64Array(n0), roll0 = new Float64Array(n0), ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
  for (const p of P) {
    if (p.bank) for (let i = p.i0; i < p.arcEnd; i++) bankT[i] = Math.sign(p.deg) * p.bank * D;
    if (p.roll) for (let i = p.i0; i < p.i1; i++) { const t = ease((i - p.i0 + 0.5) / (p.i1 - p.i0)); roll0[i] = Math.PI * (p.roll[0] + (p.roll[1] - p.roll[0]) * t); }
  }
  const bank = box(box(bankT, 34), 34);

  // walk it in 3D and cut it into exact metres
  const y = new Float64Array(n0 + 1); for (let i = 0; i < n0; i++) y[i + 1] = y[i] + sl[i];
  // near the ground a banked corner is lifted, so that its low edge stays above the pavement
  {
    const home0 = P.find((p) => p.id === 'home').i0 + HOME, last = P.find((p) => p.id === 'last'), need = new Float64Array(n0);
    for (let i = last.i0; i < home0; i++) need[i] = Math.max(0, Math.sin(Math.abs(bank[i])) * 11.4 + 0.1 - (y[i] - y[home0]));
    const wide = need.map((_, i) => { let m = 0; if (i >= last.i0 && i < home0) for (let d = -56; d <= 56; d += 2) m = Math.max(m, need[clamp(i + d, 0, n0 - 1)]); return m; }), lift = box(box(wide, 28), 28);
    for (let i = 0; i < n0; i++) y[i] += lift[i];
  }
  const cum = new Float64Array(n0 + 1); for (let i = 0; i < n0; i++) cum[i + 1] = cum[i] + Math.hypot(1, y[i + 1] - y[i]);
  const total = cum[n0], N = Math.round(total), home = P.find((p) => p.id === 'home');
  // the start line: on the home straight, far enough along it for the whole grid and the pit lane
  const line0 = home.i0 + HOME;
  const F = (n) => new Float32Array(n), T = { N, L: N };
  for (const k of ['x', 'y', 'z', 'fx', 'fy', 'fz', 'ux', 'uy', 'uz', 'wx', 'wy', 'wz', 'tx', 'tz', 'roll', 'kl', 'kr', 'k', 'v', 'ideal', 'charge', 'air']) T[k] = F(N);
  for (const k of ['gap', 'hold', 'level', 'straight', 'dark', 'mode', 'deck', 'free']) T[k] = new Uint8Array(N);
  const s0 = cum[line0], sOf = (i) => { const s = (cum[clamp(i, 0, n0)] - s0) / total * N; return ((s % N) + N) % N; };
  const src = new Int32Array(N); let j = 0;
  const lerp = (a, i, f) => a[i] + (a[i + 1] - a[i]) * f, loop = (a, i, f) => a[i % n0] + (a[(i + 1) % n0] - a[i % n0]) * f;
  const order = Array.from({ length: N }, (_, i) => [(s0 + i * total / N) % total, i]).sort((a, b) => a[0] - b[0]);
  for (const [s, i] of order) {
    while (cum[j + 1] < s) j++;
    const f = (s - cum[j]) / (cum[j + 1] - cum[j]); src[i] = j;
    T.x[i] = lerp(M.x, j, f) - M.x[line0]; T.y[i] = lerp(y, j, f) - y[line0]; T.z[i] = lerp(M.z, j, f) - M.z[line0];
    // (the ribbon ends its turn at a full circle, which is flat again: don't blend across that seam)
    const ra = roll0[j], rb = roll0[(j + 1) % n0];
    T.roll[i] = loop(bank, j, f) + (Math.abs(rb - ra) < 1 ? ra + (rb - ra) * f : ra);
  }
  const mid = (a, i, d) => a[(i + d + N) % N];
  for (let i = 0; i < N; i++) {
    let a = mid(T.x, i, 1) - mid(T.x, i, -1), b = mid(T.y, i, 1) - mid(T.y, i, -1), c = mid(T.z, i, 1) - mid(T.z, i, -1);
    const l = Math.hypot(a, b, c); a /= l; b /= l; c /= l;
    T.fx[i] = a; T.fy[i] = b; T.fz[i] = c;
    const h = Math.hypot(a, c); T.tx[i] = a / h; T.tz[i] = c / h;
    // left on the level, and up square to the road; then both turned by the roll
    const Wx = -c / h, Wz = a / h, Ux = -b * a / h, Uy = h, Uz = -b * c / h, co = Math.cos(T.roll[i]), si = Math.sin(T.roll[i]);
    T.ux[i] = Ux * co + Wx * si; T.uy[i] = Uy * co; T.uz[i] = Uz * co + Wz * si;
    T.wx[i] = Wx * co - Ux * si; T.wy[i] = -Uy * si; T.wz[i] = Wz * co - Uz * si;
  }
  // how hard the road turns, seen from the driver's seat; a bank carries part of it
  for (let i = 0; i < N; i++) {
    const a = 6, dx = mid(T.fx, i, a) - mid(T.fx, i, -a), dy = mid(T.fy, i, a) - mid(T.fy, i, -a), dz = mid(T.fz, i, a) - mid(T.fz, i, -a);
    T.kl[i] = (dx * -T.tz[i] + dz * T.tx[i]) / (2 * a);   // the turn seen on the map, for what flies
    T.kr[i] = (dx * T.wx[i] + dy * T.wy[i] + dz * T.wz[i]) / (2 * a);
    T.k[i] = T.kr[i] / (1 + 0.45 * Math.abs(Math.sin(T.roll[i])));
  }

  const marks = {}; for (const p of P) marks[p.id] = [sOf(p.i0), sOf(p.i1)];
  const lip = sOf(jp.i0 + J.ramp), touch = sOf(jp.i0 + J.ramp + J.gap);
  marks.lip = lip; marks.touch = touch;
  // the changes: s is the first row, a and b the stretch where everybody is stopping or pulling away
  const change = (s, from, to) => ({ s, a: s - 24, b: s + PITCH * (ROWS - 1) + 24, from, to });
  const R = T.stops = { out: change(marks.pier1[0] + 134, 0, 1), up: change(marks.pier2[0] + 134, 1, 2), land: change(marks.pad[0] + 160, 2, 0) };
  T.dock = new Uint8Array(N); T.reach = F(N); T.calm = new Uint8Array(N);
  const wet0 = marks.pier1[1], wet1 = marks.pier2[0], sky0 = marks.pier2[1], sky1 = marks.pad[0] + 40;
  for (let i = 0; i < N; i++) {
    T.mode[i] = i >= R.out.b && i < R.up.s ? 1 : i >= R.up.s && i < R.land.s ? 2 : 0;
    T.deck[i] = (i >= wet0 && i < wet1) || (i >= lip && i < touch) || (i >= sky0 && i < sky1) ? 0 : 1;
    T.air[i] = T.mode[i] === 2 ? AIR : 0;
    for (const d of [R.out, R.up, R.land]) if (i > d.a - 30 && i < d.b + 40) T.dock[i] = 1;
    T.reach[i] = T.mode[i] === 2 ? 25 : T.mode[i] === 1 ? 23 : 12; for (const d of [R.out, R.up, R.land]) if (i > d.a - 260 && i < d.b + 160) T.reach[i] = Math.max(T.reach[i], d === R.land ? 28 : 44);
    T.calm[i] = T.mode[i] || [R.out, R.up, R.land].some((d) => i > d.a - 280 && i < d.b + 200) ? 1 : 0;      // everybody keeps clear by looking along their own way
  }
  const near = (i, d) => i > d.a - 70 && i < d.b + 90;
  for (let i = 0; i < N; i++) {
    const c = src[i];
    T.gap[i] = i >= lip && i < touch ? 1 : 0;
    T.level[i] = levelOf[c];
    T.dark[i] = 0;
    const cosUp = T.uy[i];
    T.hold[i] = !T.gap[i] && T.mode[i] === 0 && cosUp < 0.55 ? 1 : 0;
    const dock = near(i, R.out) || near(i, R.up) || near(i, R.land);
    T.free[i] = T.gap[i] || T.hold[i] || T.mode[i] === 2 || dock ? 1 : 0;
    // suction costs battery; the jets in the jump cost some too; running downhill gives it back
    T.charge[i] = T.gap[i] ? -0.02 : T.hold[i] ? -0.034 : dock ? 0.03 : T.mode[i] ? 0 : T.fy[i] < -0.05 ? 0.05 : 0;
  }

  const vmax = VMAX * venue.vmax, v = T.v;
  for (let i = 0; i < N; i++) {
    const m = T.mode[i];
    v[i] = Math.min(m === 1 ? 66 : m === 2 ? vmax * 1.12 : vmax, Math.sqrt((m === 2 ? 62 : A_LAT) / Math.max(Math.abs(T.k[i]), 1e-5)));
    if (T.dock[i]) v[i] = Math.min(v[i], 34);
  }
  const accel = (sp) => 13 * (1 - sp / (vmax * 1.05)) + 1.5;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < N; i++) { const a = (i - 1 + N) % N; v[i] = Math.min(v[i], Math.sqrt(v[a] * v[a] + 2 * accel(v[a]))); }
    for (let i = N - 1; i >= 0; i--) { const b = (i + 1) % N; v[i] = Math.min(v[i], Math.sqrt(v[b] * v[b] + 2 * BRAKE)); }
  }
  let lapTime = 0; for (let i = 0; i < N; i++) lapTime += 1 / v[i];

  const raw = F(N); for (let i = 0; i < N; i++) raw[i] = Math.sign(T.k[i]) * clamp(Math.abs(T.k[i]) * 420, 0, 1) * 4.2;
  T.ideal.set(box(box(raw, 40), 40));
  for (let i = 0; i < N; i++) T.straight[i] = Math.abs(T.k[i]) < 1 / 700 && v[i] > 60 && !T.free[i] ? 1 : 0;

  let cx = 0, cz = 0, minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < N; i++) { cx += T.x[i]; cz += T.z[i]; minX = Math.min(minX, T.x[i]); maxX = Math.max(maxX, T.x[i]); minZ = Math.min(minZ, T.z[i]); maxZ = Math.max(maxZ, T.z[i]); }
  cx /= N; cz /= N;

  // the pits: a real pit lane on the level start straight, on the side away from the rest of the lap
  const width = 18, half = 9, side = -1, inS = -300, outS = 230;
  const boxSpacing = 16, boxStart = inS + 70, pit = { side, inS, outS, box: Array.from({ length: 10 }, (_, t) => boxStart + t * boxSpacing), lat: side * (half + 15), fast: side * (half + 8.6), speed: 45 };

  const apex = [];
  for (let i = 0; i < N; i++) {
    const a = v[(i - 1 + N) % N], c = v[(i + 1) % N];
    if (v[i] <= a && v[i] < c && v[i] < vmax * 0.85 && (!apex.length || i - apex[apex.length - 1] > 120)) apex.push(i);
  }
  const turnAt = new Int16Array(N).fill(-1);
  apex.forEach((ai, n) => { for (let q = -30; q <= 6; q++) turnAt[(ai + q + N) % N] = n; });
  // land everywhere but the river; east of the first pier the river comes right in under the lap
  T.land = (x, z) => Math.max(Math.min(50 - z, x < 300 ? 1e9 : -60 - z), z - 950);
  return Object.assign(T, {
    seed: 0, lapTime, width, half, vmax, apex, turnAt, centroid: [cx, cz], bounds: { minX, maxX, minZ, maxZ }, pit, tries: 1,
    street: false, version: SKY_LAYOUT, style: 'skyway', sky: true, step, marks, vRef: vmax * 1.07, venueId: venue.id,
  });
}

// everything about a place on the raised road: position, and the three directions there
export function sampleSky(T, s, lat, out, lift = 0) {
  const N = T.N; s = ((s % N) + N) % N;
  const i = Math.floor(s) % N, j = (i + 1) % N, f = s - Math.floor(s), m = (a) => a[i] + (a[j] - a[i]) * f;
  let a = m(T.ux), b = m(T.uy), c = m(T.uz), l = Math.hypot(a, b, c) || 1; out.ux = a / l; out.uy = b / l; out.uz = c / l;
  a = m(T.fx); b = m(T.fy); c = m(T.fz); l = Math.hypot(a, b, c) || 1; out.fx = a / l; out.fy = b / l; out.fz = c / l;
  // left = forward x up, kept square
  out.wx = out.fy * out.uz - out.fz * out.uy; out.wy = out.fz * out.ux - out.fx * out.uz; out.wz = out.fx * out.uy - out.fy * out.ux;
  out.x = m(T.x) + out.wx * lat + out.ux * lift; out.y = m(T.y) + out.wy * lat + out.uy * lift; out.z = m(T.z) + out.wz * lat + out.uz * lift;
  a = m(T.tx); c = m(T.tz); l = Math.hypot(a, c) || 1; out.tx = a / l; out.tz = c / l;
  return out;
}
