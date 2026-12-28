// The raised track (layout 3): three loops, one for each machine. A race is laps by boat on the river, then laps by
// aircraft over the city, then laps by car on the road (js/sky/route.js puts them together). Unlike the other
// circuits it is designed by hand, and every metre of it has a height and a roll as well as a place on the map, so
// the road can cross over itself, bank, turn upside down and jump. skyTrack() gives back the car's loop, the same
// object as generateTrack() in js/track.js makes, so the pits, the stands and the cameras work on it. It also has
//   legs         the three loops in race order: boat, aircraft, car (the car's is this same object)
//   base         where each loop's metres start in the arrays the race engine reads, which hold all three end to end
//   stops        the two changes: up (boat to aircraft) and land (aircraft to car); js/sky/stops.js does the rest
// Every loop has:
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
//   dock         1 beside the places where drivers change machines (only the ones changing are held there)
//   reach        how far to each side the machines (and the docks and platforms) come
//   level        which of the eight steps of height this metre belongs to
//   marks        named places on the lap, for cameras, scenery and the coach
// No Three.js here, so Node can test it.
import { clamp } from '../rng.js';
import { SKY, SKY_LAYOUT } from './venue.js';

export const WATER_Y = -8.1;                 // the river, seen from the start line
export const NEAR_SHORE = -135;               // its near bank, east of the start straight
const HOME = 760;                             // metres of straight before the line
const FT = 0.3048, D = Math.PI / 180, G = 9.81;
const VMAX = 86, A_LAT = 33, BRAKE = 40;   // as in js/track.js
// Where a driver changes machine, everything stops: ten rows, PITCH metres apart, two drivers to a row.
export const PITCH = 14, ROWS = 10;
export const AIR = 12;                       // how high the aircraft fly above their line
export const JUMP = { ramp: 70, rise: 6, gap: 272, fall: 6.4, land: 95, level: 70, speed: 112 };

export const BOAT_OFF = 75;                  // the boats' loop runs past the pier this far from its middle
export const YARD_OFF = -42;                 // the landing platform stands this far to the side of the road

// The loops, piece by piece: len metres (or a turn: deg, r), climbing or dropping to a level by its end.
// 'a' and 'b' are the two straights of each loop stretched so that it closes.
const ROAD = () => [
    // out past the end of the start straight, round downtown and up to the landing platform
    { id: 'end', len: 220 },
    { id: 'quay1', deg: -35, r: 260, bank: 14, more: 110 },
    { id: 'quay2', deg: 35, r: 260, bank: 14 },
    { id: 'shore', len: 'a', y: 9, over: 400 },
    { id: 'town1', deg: -90, r: 170, bank: 30 },
    { id: 'main', len: 'b' },
    { id: 'mile1', deg: 45, r: 150, bank: 24 }, { id: 'mile2', deg: -90, r: 150, bank: 24 }, { id: 'mile3', deg: 45, r: 150, bank: 24, more: 200 },
    { id: 'town2', deg: -90, r: 170, bank: 34 },
    { id: 'market', len: 700 },
    { id: 'ramp1', deg: -90, r: 170, bank: 28, more: 640, to: 5, over: 640 },
    { id: 'ramp2', deg: 90, r: 170, bank: 28 },
    { id: 'pad', len: 700 },                                        // the cars from the platform join here
    { id: 'west', deg: -90, r: 170, bank: 28, to: 16, span: 3 },   // one climb over three pieces
    { id: 'rise', len: 282 },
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
    { id: 'back', len: 2651, to: 2 },
    { id: 'last', deg: -180, r: 175, to: 1, bank: 55 },
    { id: 'home', len: HOME + 160 },
];
const SKYWAY = () => [
    { id: 'pier', len: 330, y: -5 },                                // the take-off platforms
    { id: 'climb', deg: 540, r: 128, to: 20, bank: 24 },            // round the tower, up to the top
    { id: 'top', len: 200 },
    { id: 'drop', deg: 90, r: 190, to: 10, bank: 24, more: 198 },   // down over the start straight
    { id: 'wall', deg: -90, r: 150, bank: 78 },
    { id: 'dive', len: 330, to: 5 },
    { id: 'final', len: 340 },                                      // past the landing platform
    { id: 'away', len: 1850, to: 9, over: 420 },                               // over the stands, and out over the river
    { id: 'turn1', deg: -90, r: 230, bank: 40 },
    { id: 'cross', len: 'b' },
    { id: 'turn2', deg: -90, r: 230, bank: 40 },
    { id: 'weave1', deg: 40, r: 300, bank: 30 }, { id: 'weave2', deg: -80, r: 300, bank: 30 }, { id: 'weave3', deg: 40, r: 300, bank: 30 },
    { id: 'along', len: 'a' },
    { id: 'down1', deg: -50, r: 240, bank: 26, y: -5, over: 800, more: 230 },
    { id: 'down2', deg: 50, r: 240, bank: 26, more: 260 },
];
const RIVER = () => [
    { id: 'dock', len: 1140 },                                       // past the pier: the start and finish of every lap
    { id: 'hair1', deg: 90, r: 170 }, { id: 'east', len: 'b' }, { id: 'hair2', deg: 90, r: 170 },
    { id: 'far1', len: 260 }, { id: 's1', deg: 45, r: 190 }, { id: 's2', deg: -90, r: 190 }, { id: 's3', deg: 45, r: 190 },
    { id: 'far2', len: 260 }, { id: 's4', deg: 45, r: 190 }, { id: 's5', deg: -90, r: 190 }, { id: 's6', deg: 45, r: 190 },
    { id: 'far3', len: 300 }, { id: 's7', deg: 45, r: 190 }, { id: 's8', deg: -90, r: 190 }, { id: 's9', deg: 45, r: 190 }, { id: 'far4', len: 'a' },
    { id: 'hair3', deg: 90, r: 150 }, { id: 'west', len: 250 }, { id: 'hair4', deg: 90, r: 150 },
    { id: 'near', len: 1950 }, { id: 'in1', deg: -30, r: 200, more: 250 }, { id: 'in2', deg: 30, r: 200, more: 60 },
];

const box = (a, r) => {   // running mean over 2r+1 samples of a closed loop
  const N = a.length, o = new Float64Array(N); let s = 0;
  for (let j = -r; j <= r; j++) s += a[(j + N * 4) % N];
  for (let i = 0; i < N; i++) { o[i] = s / (2 * r + 1); s += a[(i + r + 1) % N] - a[(i - r + N) % N]; }
  return o;
};

// lay the pieces end to end on the map (1 m steps); la and lb are the lengths of the two free straights
function plan(make, la, lb, smooth, turn = 0) {
  const J = JUMP, kap = [], seg = [], P = make(), frac = [];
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
  const N = k.length, x = new Float64Array(N + 1), z = new Float64Array(N + 1); let h = turn * D;
  for (let i = 0; i < N; i++) { const m = h + k[i] / 2; x[i + 1] = x[i] + Math.cos(m); z[i + 1] = z[i] + Math.sin(m); h += k[i]; }
  return { P, k, seg, N, x, z, ex: x[N], ez: z[N] };
}

function close(make, turn, la = 700, lb = 400) {
  for (let it = 0; it < 12; it++) {
    const p = plan(make, la, lb, true, turn), q = plan(make, la + 20, lb, true, turn), r = plan(make, la, lb + 20, true, turn);
    const a = (q.ex - p.ex) / 20, b = (r.ex - p.ex) / 20, c = (q.ez - p.ez) / 20, d = (r.ez - p.ez) / 20, det = a * d - b * c;
    la -= (d * p.ex - b * p.ez) / det; lb -= (a * p.ez - c * p.ex) / det;
    if (Math.hypot(p.ex, p.ez) < 1) break;
  }
  if (la < 60 || lb < 60) throw new Error(`the lap does not close: ${la} ${lb}`);
  return plan(make, Math.round(la), Math.round(lb), true, turn);
}

// one closed loop. line: the piece it is measured from and how far along that is; y0: its height there; level: where
// what the rounding leaves over in height is put back; turn: the way it sets off, in degrees. make is a list of pieces, or
// a way that is already laid out: { x, z, N, P, bank, low } (js/sky/raise.js makes one from a flat circuit)
export function loop(make, { step, levels, y0: first = 0, line, even, turn = 0 }) {
  const Y = (n) => (n - 1) * step, M = typeof make === 'function' ? close(make, turn) : make, { P, N: n0 } = M;
  for (let i = 0; i <= n0; i++) { M.x[i] -= M.ex * i / n0; M.z[i] -= M.ez * i / n0; }

  // slope along the lap: even over each climb or drop, softened at both ends; the jump is written exactly
  const slope = new Float64Array(n0); let at = 1;
  const jp = P.find((p) => p.jump) || { i0: 0, i1: 0 }, J = jp.J || JUMP, tanR = Math.tan(J.rise * D), tanF = Math.tan(J.fall * D);
  const jumpDy = tanR * J.ramp / 2 + (tanR - tanF) * J.gap / 2 - tanF * J.land - tanF * J.level / 2;
  let y0 = first; const levelOf = new Uint8Array(n0); let li = 0;
  P.forEach((p, n) => {
    if (p.jump) y0 += jumpDy;
    else if (p.y !== undefined) { const dy = p.y - y0, e = p.i0 + (p.over || 120); for (let i = p.i0; i < e; i++) slope[i] = dy / (e - p.i0); y0 = p.y; }
    else if (p.to) { const e = p.over ? p.i0 + p.over : P[n + (p.span || 1) - 1].i1, dy = Y(p.to) - y0; for (let i = p.i0; i < e; i++) slope[i] = dy / (e - p.i0); y0 = Y(p.to); at = p.to; li++; }
    p.level = at; for (let i = p.i0; i < p.i1; i++) levelOf[i] = Math.min(li, levels.length - 1);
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
  const rise = { i0: P.find((p) => p.id === even[0]).i0, i1: P.find((p) => p.id === even[1]).i1 }, w = new Float64Array(n0); let ws = 0;
  for (let i = rise.i0; i < rise.i1; i++) { w[i] = Math.sin(Math.PI * (i - rise.i0 + 0.5) / (rise.i1 - rise.i0)); ws += w[i]; }
  for (let i = 0; i < n0; i++) sl[i] -= sum * w[i] / ws;

  // roll: banks in the corners, plus the ribbon that turns right over
  const bankT = new Float64Array(n0), roll0 = new Float64Array(n0), ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
  for (const p of P) {
    if (p.bank) for (let i = p.i0; i < p.arcEnd; i++) bankT[i] = Math.sign(p.deg) * p.bank * D;
    if (p.roll) for (let i = p.i0; i < p.i1; i++) { const t = ease((i - p.i0 + 0.5) / (p.i1 - p.i0)); roll0[i] = Math.PI * (p.roll[0] + (p.roll[1] - p.roll[0]) * t); }
  }
  const bank = M.bank || box(box(bankT, 34), 34);

  // walk it in 3D and cut it into exact metres
  const y = new Float64Array(n0 + 1); for (let i = 0; i < n0; i++) y[i + 1] = y[i] + sl[i];
  // near the ground a banked corner is lifted, so that its low edge stays above the pavement
  const at0 = (id) => P.find((p) => p.id === id).i0, low = M.low || (P.some((p) => p.id === 'last') ? [[at0('last'), at0('home') + HOME], [at0('quay1') - 60, at0('town1')]] : null);
  if (low) {
    const home0 = at0(line[0]) + line[1], need = new Float64Array(n0), wide = new Float64Array(n0);
    for (const [from, to] of low) {
      for (let i = from; i < to; i++) if (Math.abs(bank[i]) > 0.002) need[i] = Math.max(0, Math.sin(Math.abs(bank[i])) * 11.4 + 0.1 - (y[i] - y[home0]));
      for (let i = from; i < to; i++) for (let d = -56; d <= 56; d += 2) wide[i] = Math.max(wide[i], need[clamp(i + d, 0, n0 - 1)]);
    }
    const lift = box(box(wide, 28), 28);
    for (let i = 0; i <= n0; i++) y[i] += lift[i % n0];
  }
  const cum = new Float64Array(n0 + 1); for (let i = 0; i < n0; i++) cum[i + 1] = cum[i] + Math.hypot(1, y[i + 1] - y[i]);
  const total = cum[n0], N = Math.round(total), line0 = P.find((p) => p.id === line[0]).i0 + line[1];
  const F = (n) => new Float32Array(n), T = { N, L: N };
  for (const k of ['x', 'y', 'z', 'fx', 'fy', 'fz', 'ux', 'uy', 'uz', 'wx', 'wy', 'wz', 'tx', 'tz', 'roll', 'kl', 'kr', 'k', 'v', 'ideal', 'charge', 'air', 'reach']) T[k] = F(N);
  for (const k of ['gap', 'hold', 'level', 'straight', 'dark', 'mode', 'deck', 'free', 'dock', 'calm']) T[k] = new Uint8Array(N);
  const s0 = cum[line0], sOf = (i) => { const s = (cum[clamp(i, 0, n0)] - s0) / total * N; return ((s % N) + N) % N; };
  const src = new Int32Array(N); let j = 0;
  const lerp = (a, i, f) => a[i] + (a[i + 1] - a[i]) * f, around = (a, i, f) => a[i % n0] + (a[(i + 1) % n0] - a[i % n0]) * f;
  const order = Array.from({ length: N }, (_, i) => [(s0 + i * total / N) % total, i]).sort((a, b) => a[0] - b[0]);
  for (const [s, i] of order) {
    while (cum[j + 1] < s) j++;
    const f = (s - cum[j]) / (cum[j + 1] - cum[j]); src[i] = j;
    T.x[i] = lerp(M.x, j, f) - M.x[line0]; T.y[i] = lerp(y, j, f) - y[line0] + first; T.z[i] = lerp(M.z, j, f) - M.z[line0];
    // (the ribbon ends its turn at a full circle, which is flat again: don't blend across that seam)
    const ra = roll0[j], rb = roll0[(j + 1) % n0];
    T.roll[i] = around(bank, j, f) + (Math.abs(rb - ra) < 1 ? ra + (rb - ra) * f : ra);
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

  const marks = T.marks = {}; for (const p of P) marks[p.id] = [sOf(p.i0), sOf(p.i1)];
  if (jp.i1) { marks.lip = sOf(jp.i0 + J.ramp); marks.touch = sOf(jp.i0 + J.ramp + J.gap); }
  for (let i = 0; i < N; i++) { T.level[i] = levelOf[src[i]]; T.deck[i] = 1; T.reach[i] = 12; }
  return T;
}

// move a loop so that its metre s lies at a given place
function shift(T, s, x, y, z) { const i = Math.round(s), dx = x - T.x[i], dy = y - T.y[i], dz = z - T.z[i]; for (let n = 0; n < T.N; n++) { T.x[n] += dx; T.y[n] += dy; T.z[n] += dz; } }

// how fast each metre can be taken
function speeds(T, { top, lat, slow = null }) {
  const N = T.N, v = T.v;
  for (let i = 0; i < N; i++) v[i] = Math.min(top, slow ? slow(i) : 1e9, Math.sqrt(lat / Math.max(Math.abs(T.k[i]), 1e-5)));
  const accel = (sp) => 13 * (1 - sp / (top * 1.05)) + 1.5;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < N; i++) { const a = (i - 1 + N) % N; v[i] = Math.min(v[i], Math.sqrt(v[a] * v[a] + 2 * accel(v[a]))); }
    for (let i = N - 1; i >= 0; i--) { const b = (i + 1) % N; v[i] = Math.min(v[i], Math.sqrt(v[b] * v[b] + 2 * BRAKE)); }
  }
  T.lapTime = 0; for (let i = 0; i < N; i++) T.lapTime += 1 / v[i];
  const raw = new Float32Array(N); for (let i = 0; i < N; i++) raw[i] = Math.sign(T.k[i]) * clamp(Math.abs(T.k[i]) * 420, 0, 1) * 4.2;
  T.ideal.set(box(box(raw, 40), 40)); T.vmax = top;
  for (let i = 0; i < N; i++) T.straight[i] = Math.abs(T.k[i]) < 1 / 700 && v[i] > (T.kind === 1 ? 45 : 60) && !T.free[i] ? 1 : 0;
}

// Detroit's three loops: the road, the way through the air, which comes down exactly over the landing platform, and the
// boats' course, which runs past the pier the aircraft leave from
const DETROIT = {
  road: (o) => loop(ROAD, { ...o, line: ['home', HOME], even: ['west', 'north'] }), yard: (T) => T.marks.pad[0] + 100,
  air: (o) => loop(SKYWAY, { ...o, y0: -5, line: ['pier', 134], even: ['cross', 'along'] }), pad: (A) => A.marks.final[0] + 150,
  water: (o) => loop(RIVER, { ...o, y0: WATER_Y, line: ['dock', 660], even: ['far1', 'far4'] }),
  // land everywhere but the river; east of the start straight the river comes further in
  land: (x, z) => Math.max(Math.min(50 - z, x < 300 ? 1e9 : NEAR_SHORE - z), z - 950),
};

// venue.course: another place's loops, made the same way (js/sky/lagos.js)
export function skyTrack(venue = SKY) {
  const step = venue.topFeet * FT / Math.max(...venue.levels), levels = venue.levels, vmax = VMAX * venue.vmax, C = venue.course || DETROIT, o = { step, levels };
  const T = C.road(o), N = T.N, { marks } = T, { lip, touch } = marks;
  const yard = Math.round(C.yard(T)), A = C.air(o), pad = Math.round(C.pad(A));
  shift(A, pad, T.x[yard] + T.wx[yard] * YARD_OFF, T.y[yard], T.z[yard] + T.wz[yard] * YARD_OFF);
  const B = C.water(o);
  shift(B, 0, A.x[0] - A.wx[0] * BOAT_OFF, WATER_Y, A.z[0] - A.wz[0] * BOAT_OFF);
  T.legs = [B, A, T]; B.kind = 1; A.kind = 2; T.kind = 0;
  const change = (s) => ({ s, a: s - 24, b: s + PITCH * (ROWS - 1) + 24 });
  // Each change, seen from the middle of its platform. A, B: the loop they come from and the one they go to, the metre
  // of it beside the first row, and how far to the side of its middle the platform's middle is
  T.stops = { up: { ...change(0), F: 1, off: 0, A: { leg: 0, s: 0, off: BOAT_OFF }, B: { leg: 1, s: 0, off: 0 } }, land: { ...change(yard), F: 2, off: YARD_OFF, A: { leg: 1, s: pad, off: 0 }, B: { leg: 2, s: yard, off: YARD_OFF } } };
  A.land = pad; T.yard = yard;

  const by = (L, i, s, before, after) => { let d = i - s; if (d > L.N / 2) d -= L.N; if (d < -L.N / 2) d += L.N; return d > -before && d < PITCH * ROWS + after; };
  for (let i = 0; i < B.N; i++) {
    B.mode[i] = 1; B.deck[i] = 0; B.reach[i] = by(B, i, 0, 620, 160) ? 60 : 24; B.calm[i] = 1; B.dock[i] = 0; B.free[i] = by(B, i, 0, 620, 60) ? 1 : 0;
  }
  for (let i = 0; i < A.N; i++) {
    const p = by(A, i, 0, 50, 48);
    A.mode[i] = 2; A.deck[i] = p ? 1 : 0; A.air[i] = AIR; A.reach[i] = by(A, i, 0, 260, 160) ? 44 : 25; A.calm[i] = A.free[i] = 1;
  }
  for (let i = 0; i < N; i++) {
    T.gap[i] = i >= lip && i < touch ? 1 : 0; T.deck[i] = T.gap[i] ? 0 : 1;
    T.hold[i] = !T.gap[i] && T.uy[i] < 0.55 ? 1 : 0;
    const join = by(T, i, yard, 60, 330);
    T.free[i] = T.gap[i] || T.hold[i] || join ? 1 : 0; T.calm[i] = join ? 1 : 0;
    if (by(T, i, yard, 60, 20)) T.reach[i] = 70; else if (join) T.reach[i] = 56;
    // suction costs battery; the jets in the jump cost some too; running downhill gives it back
    T.charge[i] = T.gap[i] ? -0.02 : T.hold[i] ? -0.034 : T.fy[i] < -0.05 ? 0.05 : 0;
  }
  speeds(B, { top: 60, lat: 8.6 }); speeds(A, { top: vmax * 0.95, lat: 33 }); speeds(T, { top: vmax, lat: A_LAT });
  const { v } = T;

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
  T.land = C.land;
  // the race engine reads the three loops from one set of arrays: the car's first, then the boats', then the aircraft's
  T.base = [N, N + B.N, 0]; T.turnAt = turnAt;
  for (const L of [B, A]) { L.turnAt = new Int16Array(L.N).fill(-1); Object.assign(L, { half, width, L: L.N, sky: true }); }
  for (const k of ['v', 'k', 'kr', 'ideal', 'charge', 'air', 'reach', 'gap', 'hold', 'straight', 'mode', 'free', 'dock', 'calm', 'turnAt']) { const q = new T[k].constructor(N + B.N + A.N); q.set(T[k], 0); q.set(B[k], N); q.set(A[k], N + B.N); T[k] = q; }
  return Object.assign(T, {
    seed: 0, lapTime: T.lapTime, width, half, vmax, apex, centroid: [cx, cz], bounds: { minX, maxX, minZ, maxZ }, pit, tries: 1,
    street: false, version: SKY_LAYOUT, style: 'skyway', sky: true, step, vRef: vmax * 1.07, venueId: venue.id,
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
