// The homepage: scrolling follows one race. The page stays put; each stop swaps in its words and a film of the real game, and only the
// films next to the one on screen are loaded.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
document.documentElement.classList.add('js');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
const tall = matchMedia('(max-width: 800px), (orientation: portrait)');

const CLIPS = ['garage', 'water', 'dock', 'air', 'land', 'roof', 'jump', 'atlas'];
const bar = $('.bar'), race = $('.race'), films = $('.films'), says = $$('.say');
let shots = [], now = -1;

function build() {
  const cut = tall.matches ? 'p' : 'l';
  films.replaceChildren();
  now = -1;
  shots = CLIPS.map((name) => {
    const base = `home/media/${name}-${cut}`, el = document.createElement(still ? 'img' : 'video');
    if (!still) {
      Object.assign(el, { muted: true, playsInline: true, preload: 'none', loop: name !== 'garage' });
      // the car wakes up once, then idles
      if (name === 'garage') el.addEventListener('ended', () => { el.currentTime = 3; el.play().catch(() => {}); });
    }
    films.append(el);
    return { el, base, ready: false };
  });
  follow();
}
function load(shot) {
  if (!shot || shot.ready) return;
  shot.ready = true;
  if (still) { shot.el.alt = ''; shot.el.src = shot.base + '.jpg'; return; }
  shot.el.poster = shot.base + '.jpg';
  shot.el.src = shot.base + '.mp4';
  shot.el.preload = 'auto';
}
function show(i) {
  if (i === now) return;
  now = i;
  [i, i + 1, i - 1].forEach((k) => load(shots[k]));
  says.forEach((el, k) => el.classList.toggle('on', k === i));
  shots.forEach(({ el }, k) => {
    el.classList.toggle('on', k === i);
    if (still) return;
    if (k === i) el.play().catch(() => {});
    else if (!el.paused) setTimeout(() => { if (now !== k) el.pause(); }, 700);
  });
}

// the small map: where the driver is on the three loops
const paths = $$('.course path'), dot = $('.course circle'), names = $$('.course span');
const nearest = (path, x, y) => {
  const len = path.getTotalLength();
  let best = 0, d = Infinity;
  for (let s = 0; s <= len; s += 2) { const p = path.getPointAtLength(s), e = (p.x - x) ** 2 + (p.y - y) ** 2; if (e < d) { d = e; best = s; } }
  return best;
};
const end = (p) => p.getTotalLength();
const [water, air, road] = paths;
// loop and metre at each stop
const MARKS = [[0, 0], [0, nearest(water, 279, 202)], [0, end(water)], [1, nearest(air, 301, 109)], [1, end(air)], [2, nearest(road, 223, 166)], [2, nearest(road, 291, 166)], [2, end(road)]];

function follow() {
  const r = race.getBoundingClientRect(), room = r.height - innerHeight, t = Math.min(.9999, Math.max(0, -r.top / room)) * says.length;
  const i = Math.floor(t), f = t - i;
  show(i);
  bar.classList.toggle('over', r.bottom > 70);
  const [loop, to] = MARKS[i], prev = MARKS[i - 1], from = prev && prev[0] === loop ? prev[1] : 0;
  const p = paths[loop].getPointAtLength(from + (to - from) * f);
  dot.setAttribute('transform', `translate(${p.x} ${p.y})`);
  paths.forEach((el, k) => el.classList.toggle('on', k === loop));
  names.forEach((el, k) => el.classList.toggle('on', k === loop));
}
let due = 0;
addEventListener('scroll', () => { due ||= requestAnimationFrame(() => { due = 0; follow(); }); }, { passive: true });
addEventListener('resize', follow);
tall.addEventListener('change', build);
build();

// films run only while they are on screen
const seen = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
  if (target === films) { const el = shots[now]?.el; if (still || !el) return; if (isIntersecting) el.play().catch(() => {}); else el.pause(); return; }
  if (!isIntersecting) { target.pause(); return; }
  if (!target.src) target.src = target.dataset.src;
  if (still) target.controls = true; else target.play().catch(() => {});
}));
seen.observe(films);
$$('video[data-src]').forEach((v) => seen.observe(v));

// teams drive in and the car at the foot of the page wakes up when they come on screen
const arrive = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
  if (isIntersecting) { target.classList.add('seen'); arrive.unobserve(target); }
}), { threshold: .2 });
$$('.rivals li, .crew, .books, .wake, .giant').forEach((el) => arrive.observe(el));

// a helper for the moving parts below: draw(ms since last) while the element is on screen
export function whileSeen(el, draw) {
  let on = false, last = 0;
  const tick = (t) => { if (!on) return; draw(Math.min(60, t - last) / 1000, t / 1000); last = t; requestAnimationFrame(tick); };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { last = performance.now(); requestAnimationFrame(tick); } }).observe(el);
}

// the night race: your two cars go round while the clock runs from nine to seven
{
  const night = $('.night'), svg = $('svg', night), loop = $('path', svg), len = loop.getTotalLength(), time = $('.clock b'), what = $('.clock span');
  const cars = Array.from({ length: 10 }, (_, i) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'), mine = i === 4 || i === 7;
    c.setAttribute('r', mine ? 7 : 4.5); c.setAttribute('class', mine ? 'mine' : 'them');
    return { c, at: i * -34, v: mine ? 74 : 66 + (i * 7) % 11 };
  });
  cars.sort((a, b) => a.c.getAttribute('r') - b.c.getAttribute('r')).forEach(({ c }) => svg.append(c));
  let t = 0;
  const draw = (dt) => {
    t = (t + dt) % 14;
    // ten hours in eleven seconds, then the morning holds
    const min = Math.min(600, Math.floor(t / 11 * 600 / 5) * 5), h = (21 + Math.floor(min / 60)) % 24;
    time.textContent = `${h % 12 || 12}:${String(min % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
    what.textContent = min < 60 ? 'Your AI takes over' : min < 360 ? 'Your AI is racing' : min < 600 ? 'Your AI writes the report' : 'You wake up';
    for (const k of cars) { k.at += k.v * dt; const p = loop.getPointAtLength(((k.at % len) + len) % len); k.c.setAttribute('cx', p.x); k.c.setAttribute('cy', p.y); }
  };
  draw(0);
  if (!still) whileSeen(night, draw);
}

// on a phone the machines show one at a time
$$('.pick button').forEach((b) => b.addEventListener('click', () => {
  $$('.pick button').forEach((o) => o.setAttribute('aria-pressed', o === b));
  $$('.machines figure').forEach((f) => f.classList.toggle('on', f.dataset.m === b.dataset.m));
}));

// the heavy parts load when you get near them
const near = (sel, file) => new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); import(file).then((m) => m.start(!!still)).catch(() => {}); } }, { rootMargin: '900px' }).observe($(sel));
near('.machines', './machines.js');
near('.cities', './globe.js');

// the radio: a driver says no once, and does it when told again
const list = $('.talk ol'), button = $('.talk button'), voice = new Audio();
const say = (who, text, cls) => {
  const li = document.createElement('li'), b = document.createElement('b');
  b.textContent = who; li.className = cls; li.append(b, text); list.append(li);
};
const speak = (clip) => { voice.src = `home/media/nova-${clip}.mp3`; voice.play().catch(() => {}); };
let step = 0;
button.addEventListener('click', () => {
  if (step === 0) {
    list.replaceChildren();
    say('You', 'Nova, box this lap.', 'you'); say('Nova', 'Tires still feel good. I’d rather stay out.', 'nova');
    speak('no'); button.textContent = 'Box, Nova. This lap.';
  } else if (step === 1) {
    say('You', 'Box, Nova. This lap.', 'you'); say('Nova', 'Okay, your call. Boxing this lap.', 'nova');
    speak('ok'); button.textContent = 'Start again';
  } else { list.replaceChildren(); button.textContent = 'Nova, box this lap'; }
  step = (step + 1) % 3;
});
