// The practice page round the 2091 track: a small start screen and your team's colours. Only loaded with
// ?practice (js/main.js).
export { SkyWorld } from './skyworld.js';
import { DEFAULT_TEAM } from '../game.js';

// your team here: the burgundy car with its black blades
export const TEAM = { ...DEFAULT_TEAM, c1: '#7a1420', c2: '#17181b', glow: '#fff4e0', finish: 'satin' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let laps = 4;

export function home({ show, hide, team, venue, start }) {
  const sh = show(`
    <div class="sky-home">
      <p class="sub">Practice build · ${venue.flag} ${esc(venue.city)}, ${esc(venue.country)}</p>
      <h2>${esc(venue.circuit)}</h2>
      <p class="lede">One lap is a relay over water, road and air. The car runs down a pier and hands its power pack to a boat. The boat hands it back to a car, which climbs ${venue.topFeet} feet, rides a wall and turns upside down. In the middle of the jump an aircraft takes the pack, flies it home between the towers and drops it to the next car.</p>
      <p class="lede">Keep some battery: the wall, the upside-down stretch and the midair handover all need it.</p>
      <p class="lede">You run two entries, raced by ${esc(team.drivers[0].name)} and ${esc(team.drivers[1].name)}, against 18 others. Talk to them on the radio as usual.</p>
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
