// "Just watch" on the practice track: the whole short race as a show. The camera moves among the front runners,
// but when the leader nears the dock or the landing platform it stays with that driver: out of one machine, into the
// next and away. The buttons jump to a part of the race.
import { LEG_NAMES } from './route.js';

const SHOTS = ['live', 'chase', 'tv'], CUT = 10, NEAR = 700, AFTER = 8;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const left = (R, c) => { const k = c.swapN || 0; return k < 2 ? R.route.slot(k, c.i) - c.dist : Infinity; };   // metres to this driver's next change
// where each button starts: the grid, just before the dock, just before the landing, the last of the road
const PARTS = [['Water', () => 0], ['Air', (r) => r.slot(0, 0) - 420], ['Car', (r) => r.slot(1, 0) - 700], ['Finish', (r) => r.end - 1800]];
const ALONE = [['Start', () => 0], ['Finish', (r) => r.end - 1800]];      // a race on the water, in the air or on the road alone

export function show({ G, cams, stage, restart, leave }) {
  const parts = G.part === undefined ? PARTS : ALONE, el = Object.assign(document.createElement('div'), { className: 'sky-show' });
  el.innerHTML = `<p aria-live="off"></p><div role="group" aria-label="Jump to a part of the race">${parts.map(([n], k) => `<button type="button" class="chip" data-part="${k}">${n}</button>`).join('')}<button type="button" class="chip" data-part="x">← Start screen</button></div>`;
  stage.append(el);
  const line = el.querySelector('p'), S = { t: 0, shot: 0, hold: 0, said: '' };
  const pick = (id, mode) => { G.sel = id; cams.setMode(mode); S.t = 0; };
  const jump = (k) => {
    const to = parts[k][1](G.race.route);
    if (!k || G.race.order[0].dist > to) restart();
    const R = G.race;
    // the first metres are run too, so the boats are already moving off when the picture comes up
    while (!R.done && (k ? R.order[0].dist < to : (G.part === 1 ? R.t < 2 : R.order[0].dist < 1) && R.t < 40)) R.step();
    S.hold = 0; pick(R.order[0].id, 'live');
  };
  el.onclick = (e) => { const b = e.target.closest('[data-part]'); if (!b) return; if (b.dataset.part === 'x') { S.end(); leave(); } else { line.textContent = 'Skipping there…'; S.said = ''; setTimeout(jump, 40, +b.dataset.part); } };
  S.jump = jump;
  S.end = () => el.remove();
  S.frame = (dt) => {
    const R = G.race, c = R.byId.get(G.sel) || R.order[0], lead = R.order[0], busy = c.swapT > 0;
    S.t += dt;
    if (busy) S.hold = AFTER; else S.hold = Math.max(0, S.hold - dt);
    const stay = !c.dnf && (busy || S.hold > 0 || left(R, c) < NEAR);
    if (!stay && !lead.dnf && lead !== c && left(R, lead) < NEAR) pick(lead.id, 'live');
    else if (!stay && (S.t > CUT || c.dnf)) {
      const front = R.order.slice(0, 5).filter((q) => !q.dnf);
      if (front.length) pick(front[Math.floor(Math.random() * front.length)].id, SHOTS[S.shot = (S.shot + 1) % SHOTS.length]);
    }
    // never leave a trackside shot on a driver who is about to change machines
    if (stay && cams.mode === 'tv') cams.setMode('live');
    const now = R.byId.get(G.sel) || lead, lap = R.route.name(Math.min(R.laps, R.lapN(now.dist) + 1));
    const what = R.done || now.finished ? 'Across the line' : now.swapT > 0 ? ['Out of the boat and into the aircraft', 'Out of the aircraft and into the car'][now.swapK] : `${LEG_NAMES[lap.leg]}, lap ${lap.lap} of ${lap.of}`;
    const text = `<b>${what}</b> · ${esc(now.name)}, P${R.order.indexOf(now) + 1}`;
    if (text !== S.said) line.innerHTML = S.said = text;
  };
  return S;
}
