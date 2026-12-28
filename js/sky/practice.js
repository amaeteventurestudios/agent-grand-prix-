// The practice page round the Detroit skyway track: a small start screen and your team's colours. Only loaded with
// ?practice (js/main.js).
import { SkyWorld } from './skyworld.js';
import { LagosWorld } from './lagosworld.js';
import { LAGOS } from './lagos.js';
export { show } from './watch.js';
import { DEFAULT_TEAM } from '../game.js';
import { BOATS, SKY } from './venue.js';
import { route, SHARE, SETS } from './route.js';
import { skyTrack } from './skytrack.js';

// which place: ?practice is Detroit, ?practice=lagos is Lagos
export const site = (name) => (name === 'lagos' ? LAGOS : SKY);
export const worldOf = (venue) => (venue === LAGOS ? LagosWorld : SkyWorld);

// your team here: the burgundy car with its black blades
export const TEAM = { ...DEFAULT_TEAM, c1: '#7a1420', c2: '#17181b', glow: '#fff4e0', finish: 'satin' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let set = 1;

export function home({ show, team, venue, start, watch }) {
  const time = (n) => { const m = Math.round(route(skyTrack(venue), n * 7).time / 60); return m < 60 ? `about ${m} min` : `about ${Math.floor(m / 60)} h ${String(Math.round(m % 60 / 5) * 5).padStart(2, '0')}`; };
  const names = { 1: 'Short', 5: 'Half', 10: 'Full race' };
  const sh = show(`
    <div class="sky-home">
      <p class="sub">${venue.flag} ${esc(venue.city)}, ${esc(venue.country)}</p>
      <h2>${esc(venue.circuit)}</h2>
      <p class="lede">Water, then air, then the road, and one driver does all of it. All twenty boats start together and run their laps on the ${venue.water}. At the dock the driver climbs out, walks up the ramp and takes off for laps round the tower, ${venue.topFeet} feet up, and down over the city. Then they land, get into the car and race it to the flag: through downtown, upside down, over the jump and home.</p>
      <p class="lede">Water and air keep everybody close. The car decides it. Keep some battery there: the upside-down stretch and the jump both need it.</p>
      <p class="lede">You run two drivers against 18 others: ${esc(team.drivers[0].name)}, whose boat is the <em>${BOATS.you[0]}</em>, and ${esc(team.drivers[1].name)}, with the <em>${BOATS.you[1]}</em>. Talk to them on the radio as usual.</p>
      <div class="seg" role="group" aria-label="Race length">${SETS.map((n) => `<button type="button" data-set="${n}" class="${n === set ? 'on' : ''}">${names[n]}<br><small>${SHARE.map((k) => k * n).join(' · ')} laps, ${time(n)}</small></button>`).join('')}</div>
      <div class="actions"><button class="btn" data-sky="go" type="button">Start the race</button><button class="btn ghost" data-sky="watch" type="button">Just watch</button></div>
      ${window.AGP_PRACTICE ? '' : '<p class="lede sky-more"><a href="play">All races and your team</a><a href="./">About the game</a></p>'}
    </div>`, 'sky');
  sh.onclick = (e) => {
    const l = e.target.closest('[data-set]'), b = e.target.closest('[data-sky]');
    if (l) { set = +l.dataset.set; sh.querySelectorAll('[data-set]').forEach((x) => x.classList.toggle('on', x === l)); }
    if (b?.dataset.sky === 'go') start(set * 7);
    if (b?.dataset.sky === 'watch') watch();
  };
}
