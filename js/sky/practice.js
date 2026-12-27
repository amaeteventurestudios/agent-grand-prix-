// The practice page round the 2091 track: a small start screen and your team's colours. Only loaded with
// ?practice (js/main.js).
export { SkyWorld } from './skyworld.js';
import { DEFAULT_TEAM } from '../game.js';
import { BOATS } from './venue.js';

// your team here: the burgundy car with its black blades
export const TEAM = { ...DEFAULT_TEAM, c1: '#7a1420', c2: '#17181b', glow: '#fff4e0', finish: 'satin' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let laps = 4;

export function home({ show, hide, team, venue, start }) {
  const sh = show(`
    <div class="sky-home">
      <p class="sub">Practice build · ${venue.flag} ${esc(venue.city)}, ${esc(venue.country)}</p>
      <h2>${esc(venue.circuit)}</h2>
      <p class="lede">One big lap over road, water and air, and one driver does all of it. They park the car on the pier, walk down the ramp to the floating dock and take the boat. Then it's back up to the pads, up round the tower to ${venue.topFeet} feet in an eVTOL, down onto the landing platform, and into a second car: upside down, over the jump and home between the towers.</p>
      <p class="lede">Keep some battery: the upside-down stretch and the jump both need it.</p>
      <p class="lede">You run two drivers against 18 others: ${esc(team.drivers[0].name)}, whose boat is the <em>${BOATS.you[0]}</em>, and ${esc(team.drivers[1].name)}, with the <em>${BOATS.you[1]}</em>. Talk to them on the radio as usual.</p>
      <div class="seg" role="group" aria-label="Race length">${[2, 4, 8].map((n) => `<button type="button" data-laps="${n}" class="${n === laps ? 'on' : ''}">${n} laps</button>`).join('')}</div>
      <div class="actions"><button class="btn" data-sky="go" type="button">Start the race</button><button class="btn ghost" data-sky="watch" type="button">Just watch</button></div>
    </div>`, 'sky');
  sh.onclick = (e) => {
    const l = e.target.closest('[data-laps]'), b = e.target.closest('[data-sky]');
    if (l) { laps = +l.dataset.laps; sh.querySelectorAll('[data-laps]').forEach((x) => x.classList.toggle('on', x === l)); }
    if (b?.dataset.sky === 'go') start(laps);
    if (b?.dataset.sky === 'watch') {
      hide();
      const back = Object.assign(document.createElement('button'), { className: 'chip sky-back', type: 'button', textContent: '← Start screen' });
      back.onclick = () => { back.remove(); home({ show, hide, team, venue, start }); };
      document.querySelector('#stage').append(back);
    }
  };
}
