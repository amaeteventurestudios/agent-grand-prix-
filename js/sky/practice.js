// The practice page round the 2091 track: a small start screen, and the words that change when a car has
// magnets instead of tires. Only loaded with ?practice (js/main.js).
export { SkyWorld } from './skyworld.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let laps = 4;

export function home({ show, hide, team, venue, start }) {
  const sh = show(`
    <div class="sky-home">
      <p class="sub">Practice build · ${venue.flag} ${esc(venue.city)}, ${esc(venue.country)}</p>
      <h2>${esc(venue.circuit)}</h2>
      <p class="lede">Five miles of raised road. It climbs ${venue.topFeet} feet round a golden tower, rides a wall, turns upside down over the river and jumps a gap. Keep some battery: the wall, the upside-down stretch and the jump all need it.</p>
      <p class="lede">You run two cars, driven by ${esc(team.drivers[0].name)} and ${esc(team.drivers[1].name)}, against 18 others. Talk to them on the radio as usual.</p>
      <div class="seg" role="group" aria-label="Race length">${[3, 4, 8].map((n) => `<button type="button" data-laps="${n}" class="${n === laps ? 'on' : ''}">${n} laps</button>`).join('')}</div>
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

// The rules underneath are the same as every other race; only the names change here. Text is swapped as the
// page writes it.
const WORDS = [
  [/\bTyre wear\b/g, 'Magnet heat'], [/\btyre wear\b/g, 'magnet heat'], [/\bTYRE WEAR\b/g, 'MAGNET HEAT'],
  [/\bTyres\b/g, 'Magnets'], [/\btyres\b/g, 'magnets'], [/\bTYRES\b/g, 'MAGNETS'], [/\bTyre\b/g, 'Magnet'], [/\btyre\b/g, 'magnet'], [/\bTYRE\b/g, 'MAGNET'],
  [/\btires\b/g, 'magnets'], [/\bTires\b/g, 'Magnets'], [/\btire\b/g, 'magnet'],
];
const swap = (t) => WORDS.reduce((s, [a, b]) => s.replace(a, b), t);
export function words() {
  const fix = (n) => {
    if (n.nodeType === 3) { if (/t[yi]re/i.test(n.data) && !/^(TEXTAREA|SCRIPT|STYLE)$/.test(n.parentNode?.nodeName)) { const t = swap(n.data); if (t !== n.data) n.data = t; } return; }
    if (n.nodeType !== 1) return;
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); while (w.nextNode()) fix(w.currentNode);
  };
  fix(document.body);
  new MutationObserver((l) => { for (const m of l) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(fix); } }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
