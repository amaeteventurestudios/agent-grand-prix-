// The season on a globe: it turns to each city in turn. Drag it to spin, or press a city's name.
import LAND from './land.js';
import { whileSeen } from './home.js';

const RAD = Math.PI / 180;
const unit = (lat, lon) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];

export function start(still) {
  const canvas = document.querySelector('.globe canvas'), x = canvas.getContext('2d'), here = document.querySelector('.here');
  const css = getComputedStyle(document.documentElement), col = (n) => css.getPropertyValue(n).trim();
  const INK = col('--ink'), DIM = col('--ink-2'), HOT = col('--accent'), NIGHT = col('--night'), DEEP = col('--ember');
  const land = [];
  for (let i = 0; i < LAND.length; i += 2) land.push(unit(LAND[i + 1] / 10, LAND[i] / 10));
  const cities = [...document.querySelectorAll('.world button')].map((el) => {
    const [lat, lon] = el.dataset.at.split(',').map(Number);
    return { el, name: el.textContent, water: el.dataset.water, lat, lon, at: unit(lat, lon), lit: 0 };
  });

  let now = -1, from = 0, since = 0, lon = -83, lat = 25, vx = 0, held = false, rest = 0;
  function pick(i, fast) {
    if (now >= 0) { cities[now].el.removeAttribute('aria-current'); from = now; }
    now = i; since = 0;
    const c = cities[i];
    c.el.setAttribute('aria-current', 'true');
    const [b, s, note] = here.children;
    b.textContent = c.name; s.textContent = c.water;
    note.textContent = c.name === 'Detroit' ? 'Open now' : c.name === 'Los Angeles' ? 'New to the game, being built' : 'By car today, water and air to come';
    here.classList.toggle('open', c.name === 'Detroit');
    if (fast) { lon = c.lon; lat = c.lat * .6; }
  }

  function draw() {
    const W = canvas.width, R = W * .43, C = W / 2, k = W / 900;
    const cy = Math.cos(lon * RAD), sy = Math.sin(lon * RAD), cp = Math.cos(lat * RAD), sp = Math.sin(lat * RAD);
    // turn a point on the ground to the screen: x, y, and how far it faces us
    const put = ([a, b, c]) => { const u = a * cy - c * sy, w = a * sy + c * cy; return [C + u * R, C - (b * cp - w * sp) * R, b * sp + w * cp]; };
    x.clearRect(0, 0, W, W);
    let g = x.createRadialGradient(C, C, R * .92, C, C, R * 1.16);
    g.addColorStop(0, HOT); g.addColorStop(1, 'transparent');
    x.globalAlpha = .28; x.fillStyle = g; x.beginPath(); x.arc(C, C, R * 1.16, 0, 7); x.fill();
    g = x.createRadialGradient(C - R * .35, C - R * .45, R * .1, C, C, R);
    g.addColorStop(0, DEEP); g.addColorStop(1, NIGHT);
    x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.arc(C, C, R, 0, 7); x.fill();
    x.fillStyle = DIM;
    for (const p of land) { const [a, b, z] = put(p); if (z <= 0) continue; x.globalAlpha = .18 + z * .6; const d = (1.3 + z * 1.7) * k; x.fillRect(a - d, b - d, d * 2, d * 2); }
    // the hop from the last city to this one
    if (now >= 0 && from !== now) {
      const a = cities[from].at, b = cities[now].at, dot = Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), w = Math.acos(dot), end = Math.min(1, since / .9);
      if (w > .001) {
        x.strokeStyle = HOT; x.lineWidth = 3 * k; x.globalAlpha = .9; x.beginPath();
        let pen = false;
        for (let i = 0; i <= 40; i++) {
          const f = i / 40 * end, s1 = Math.sin((1 - f) * w) / Math.sin(w), s2 = Math.sin(f * w) / Math.sin(w), h = 1 + Math.sin(f * Math.PI) * Math.min(.22, w * .25);
          const [px, py, z] = put([0, 1, 2].map((n) => (a[n] * s1 + b[n] * s2) * h));
          if (z < 0) { pen = false; continue; }
          pen ? x.lineTo(px, py) : x.moveTo(px, py); pen = true;
        }
        x.stroke();
      }
    }
    cities.forEach((c, i) => {
      const [a, b, z] = put(c.at);
      if (z <= .02) return;
      const on = i === now, home = i === 0;
      x.globalAlpha = Math.min(1, z * 3);
      x.fillStyle = on || home ? HOT : INK;
      x.beginPath(); x.arc(a, b, (on ? 9 : home ? 7 : 4.5) * k, 0, 7); x.fill();
      if (!on) return;
      for (let r = 0; r < 2; r++) { const f = still ? .4 + r * .3 : (since * .7 + r * .5) % 1; x.globalAlpha = (1 - f) * .9; x.strokeStyle = HOT; x.lineWidth = 3 * k; x.beginPath(); x.arc(a, b, (9 + f * 42) * k, 0, 7); x.stroke(); }
    });
    x.globalAlpha = 1;
  }

  function step(dt) {
    since += dt;
    if (!held) {
      if (rest > 0) { rest -= dt; lon += vx * dt; vx *= .94; }
      else {
        const c = cities[now], e = 1 - Math.exp(-dt * 3.4);
        lon += (((c.lon - lon) % 360 + 540) % 360 - 180) * e;
        lat += (c.lat * .6 - lat) * e;
        if (since > 2.6) pick((now + 1) % cities.length);
      }
    }
    draw();
  }

  let px = 0, py = 0, pt = 0;
  canvas.addEventListener('pointerdown', (e) => { held = true; vx = 0; px = e.clientX; py = e.clientY; pt = e.timeStamp; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!held) return;
    const s = 110 / canvas.clientWidth, dx = (e.clientX - px) * s;
    lon -= dx; lat = Math.max(-60, Math.min(70, lat + (e.clientY - py) * s));
    vx = -dx / Math.max(.008, (e.timeStamp - pt) / 1000);
    px = e.clientX; py = e.clientY; pt = e.timeStamp;
    if (still) draw();
  });
  const drop = () => { if (held) { held = false; rest = 2.5; since = 0; } };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  cities.forEach((c, i) => c.el.addEventListener('click', () => { rest = 0; pick(i, still); since = still ? 1 : -3; if (still) draw(); }));

  const size = () => { const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)); if (w && w !== canvas.width) { canvas.width = canvas.height = w; draw(); } };
  pick(0, true); size(); draw();
  new ResizeObserver(size).observe(canvas);
  if (!still) whileSeen(canvas, step);
}
