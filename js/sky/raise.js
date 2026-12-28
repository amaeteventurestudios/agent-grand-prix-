// Raises one of the game's flat circuits (js/track.js) onto pillars: the same shape on the map, made larger, with the
// heights, banks, roll and jump a place asks for. It gives js/sky/skytrack.js loop() a way that is already laid out.
// No Three.js, so Node can test it.
import { clamp, hashString } from '../rng.js';
import { VENUES } from '../data.js';
import { generateTrack } from '../track.js';
import { layoutSeedKey } from '../layout.js';

const mean = (a, r) => { const N = a.length, o = new Float64Array(N); let s = 0; for (let j = -r; j <= r; j++) s += a[(j + N) % N]; for (let i = 0; i < N; i++) { o[i] = s / (2 * r + 1); s += a[(i + r + 1) % N] - a[(i - r + N) % N]; } return o; };

// id: the circuit; scale: how much larger; parts: [{ id, at, ... }] in order round the lap, in metres from the start line,
// each with what js/sky/skytrack.js reads from a piece (to, over, roll, jump and J). maxBank: degrees, in the tightest corner
export function raise(id, { scale, parts, maxBank = 52 }) {
  const venue = VENUES.find((v) => v.id === id), F = generateTrack(hashString(layoutSeedKey(id)), venue, 2), n = F.N, c = F.tx[0], s = F.tz[0];
  // turned so that the start straight runs along x, and cut into metres
  const px = new Float64Array(n + 1), pz = new Float64Array(n + 1), cum = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) { const x = (F.x[i % n] - F.x[0]) * scale, z = (F.z[i % n] - F.z[0]) * scale; px[i] = x * c + z * s; pz[i] = z * c - x * s; if (i) cum[i] = cum[i - 1] + Math.hypot(px[i] - px[i - 1], pz[i] - pz[i - 1]); }
  const N = Math.round(cum[n]); let x = new Float64Array(N), z = new Float64Array(N);
  for (let i = 0, j = 0; i < N; i++) { const d = i / N * cum[n]; while (cum[j + 1] < d) j++; const f = (d - cum[j]) / (cum[j + 1] - cum[j]); x[i] = px[j] + (px[j + 1] - px[j]) * f; z[i] = pz[j] + (pz[j + 1] - pz[j]) * f; }
  for (let k = 0; k < 3; k++) { x = mean(x, 8); z = mean(z, 8); }      // the corners of the larger steps, smoothed out
  const turn = new Float64Array(N); for (let i = 0; i < N; i++) { const a = (i + N - 5) % N, b = (i + 5) % N, ux = x[i] - x[a], uz = z[i] - z[a], vx = x[b] - x[i], vz = z[b] - z[i]; turn[i] = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz) / 5; }
  // the tighter the corner, the steeper its bank
  const bank = mean(mean(mean(turn, 20), 34).map((k) => clamp(k * 82, -maxBank * Math.PI / 180, maxBank * Math.PI / 180)), 30);
  const P = parts.map((p, i) => ({ ...p, i0: p.at, i1: i + 1 < parts.length ? parts[i + 1].at : N })); for (const p of P) p.arcEnd = p.i0;
  const close = (a) => { const o = new Float64Array(N + 1); o.set(a); o[N] = a[0]; return o; };
  // near the ground, a banked road is lifted until its low edge is clear: everywhere but on the start straight
  return { x: close(x), z: close(z), N, ex: 0, ez: 0, P, bank, low: [[Math.round(N * 0.06), Math.round(N * 0.94)]] };
}
