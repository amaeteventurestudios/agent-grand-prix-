// The practice page round the raised tracks: a small start screen (which city, what kind of race, how long) and your
// team's colours. Only loaded with ?practice (js/main.js).
import { SkyWorld } from './skyworld.js';
import { LagosWorld } from './lagosworld.js';
import { LAGOS } from './lagos.js';
export { show } from './watch.js';
import { DEFAULT_TEAM, trackFor } from '../game.js';
import { BOATS, SKY } from './venue.js';
import { route, SHARE, SETS } from './route.js';

// which place to open on: ?practice is Detroit, ?practice=lagos is Lagos
export const CITIES = [SKY, LAGOS];
export const site = (name) => (name === 'lagos' ? LAGOS : SKY);
export const worldOf = (venue) => (venue === LAGOS ? LagosWorld : SkyWorld);

// your team here: the burgundy car with its black blades
export const TEAM = { ...DEFAULT_TEAM, c1: '#7a1420', c2: '#17181b', glow: '#fff4e0', finish: 'satin' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// the kinds of race. part is what js/sky/route.js calls it; one part alone is over sooner, so its short race has more laps
const KINDS = [
  { name: 'Grand Prix', sub: 'water, air, road', sets: SETS,
    text: (v) => `One driver does it all: laps on the ${v.water}, laps in the air round the tower, ${v.topFeet} feet up, then the car to the flag, upside down and over the jump. Every machine starts with a full battery, so use it up before you change. In the car, save some for the upside-down stretch and the jump.` },
  { name: 'Boats', sub: 'water only', part: 0, sets: [2, 5, 10], text: (v) => `Twenty boats on the ${v.water}, from the start line to the flag. No pit stops: it comes down to the battery.` },
  { name: 'Aircraft', sub: 'air only', part: 1, sets: [2, 5, 10], text: (v) => `All twenty lift off from the pier and race through the rings, round the tower and over the city, ${v.topFeet} feet up. No pit stops.` },
  { name: 'Cars', sub: 'road only', part: 2, sets: SETS, text: () => 'A road race from the grid to the flag, upside down and over the jump every lap. Tyres and pit stops count here.' },
];
const LONG = ['Short', 'Half', 'Full race'];
let kind = 0, long = 0;

export function home({ show, team, venue, start, watch, city }) {
  const k = KINDS[kind], n = k.sets[long], T = trackFor(venue);
  const time = (n) => { const m = Math.round(route(T, n * 7, k.part).time / 60); return m < 60 ? `about ${m} min` : `about ${Math.floor(m / 60)} h ${String(Math.round(m % 60 / 5) * 5).padStart(2, '0')}`; };
  const laps = (n) => (k.part === undefined ? SHARE.map((q) => q * n).join(' · ') : SHARE[k.part] * n);
  const row = (key, label, list) => `<div class="sky-row"><h3>${label}</h3><div class="seg" role="group" aria-label="${label}">${list.map(([a, b, on], i) => `<button type="button" data-${key}="${i}" class="${on ? 'on' : ''}" aria-pressed="${!!on}">${a}<br><small>${b}</small></button>`).join('')}</div></div>`;
  const draw = () => home({ show, team, venue, start, watch, city });
  const sh = show(`
    <div class="sky-home">
      <h2>${esc(venue.circuit)}</h2>
      ${row('city', 'City', CITIES.map((v) => [`${v.flag} ${esc(v.city)}`, esc(v.country), v === venue]))}
      ${row('kind', 'Race', KINDS.map((q, i) => [q.name, q.sub, i === kind]))}
      ${row('long', 'Length', k.sets.map((q, i) => [LONG[i], `${laps(q)} laps, ${time(q)}`, i === long]))}
      <p class="lede">${k.text(venue)}</p>
      <p class="lede">You run ${esc(team.drivers[0].name)} and ${esc(team.drivers[1].name)} against 18 others${k.part ? '' : `, in the boats <em>${BOATS.you[0]}</em> and <em>${BOATS.you[1]}</em>`}.</p>
      <div class="actions"><button class="btn" data-sky="go" type="button">Start the race</button><button class="btn ghost" data-sky="watch" type="button">Just watch</button></div>
      ${window.AGP_PRACTICE ? '' : '<p class="lede sky-more"><a href="play">All races and your team</a><a href="./">About the game</a></p>'}
    </div>`, 'sky');
  sh.onclick = (e) => {
    const b = e.target.closest('button'), d = b?.dataset; if (!d) return;
    if (d.city && CITIES[d.city] !== venue) { b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); setTimeout(city, 40, CITIES[d.city]); }
    if (d.kind) { kind = +d.kind; draw(); }
    if (d.long) { long = +d.long; draw(); }
    if (d.sky === 'go') start(n * 7, k.part ?? null);
    if (d.sky === 'watch') watch(n * 7, k.part ?? null);
  };
}
