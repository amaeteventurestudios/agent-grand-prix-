// The Command Center's data: agentgrandprix.com/command, the same Command Center as Periodic Empire's and Palasora's,
// on this game's own records. The page itself is plain files (command/, built with Next.js to static HTML); every
// number it shows comes from here, under /api/command/*. Read only: nothing here changes a race, a save or a pass.
//
// Who gets in: a signed-in Agent Grand Prix account (the same session cookie the game uses, server/accounts.mjs) that is
// on the staff list. The list starts empty; the owner claims it once with the owner password (the OWNER_PASSWORD secret,
// the same one that opens the owner screen; only its SHA-256 reaches this server). After that the owner adds staff.
//
//   GET  /api/command/me          who you are and your staff role (401 signed out)
//   POST /api/command/claim       { code } the owner password, once: your account becomes the owner
//   POST /api/command/staff       { id, role } owner only: add, change (owner, operator, viewer) or remove (role: "none") staff
//   GET  /api/command/<screen>    overview, activity, players, online, path, daily, league, live, academy, teams, agents,
//                                 ai, revenue, health, audit, staff
//
// Where the numbers come from, all on this machine: the accounts service (/agent/players, /agent/passes, /agent/saves,
// /agent/days), the leaderboards (/local/days), live racing (/local/rooms), team memory (/memory/health), SpacetimeDB
// (who is online now) and systemd (which services run). People and agents are always counted apart.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { open as openSession } from './accounts.mjs';

const PORT = +(process.env.COMMAND_PORT || 8151);
const DIR = process.env.COMMAND_DIR || '/var/lib/agp-command';
const OWNER_HASH = String(process.env.COMMAND_OWNER_HASH || '').trim().toLowerCase();
const ACCOUNTS = (process.env.AGP_ACCOUNTS_URL || 'http://127.0.0.1:8141').replace(/\/$/, '');
const BOARD = (process.env.AGP_BOARD_URL || 'http://127.0.0.1:8142').replace(/\/$/, '');
const LIVE = (process.env.AGP_LIVE_URL || 'http://127.0.0.1:8143').replace(/\/$/, '');
const MEMORY = (process.env.AGP_MEMORY_URL || 'http://127.0.0.1:8144').replace(/\/$/, '');
const RADIO = (process.env.AGP_RADIO_URL || 'http://127.0.0.1:8140').replace(/\/$/, '');
const STDB = (process.env.STDB_URL || 'http://127.0.0.1:3010').replace(/\/$/, '');
const STDB_TOKEN = process.env.STDB_TOKEN || '';
const ECONOMY = (process.env.ECONOMY_URL || '').replace(/\/$/, ''), ECON_TOKEN = process.env.EDITORIAL_SERVICE_TOKEN || '';
const EPOCH = Date.UTC(2026, 9, 23);              // Daily Grand Prix #1 (js/game.js)
const DAY = 864e5;
export const SERVICES = ['caddy', 'agp-accounts', 'agp-board', 'agp-live', 'agp-radio', 'agp-memory', 'agp-command', 'agent-grand-prix', 'agp-llm', 'spacetimedb'];
export const ROLES = ['owner', 'operator', 'viewer'];

// ---------- staff and audit (one small file) ----------
const STAFF = () => path.join(DIR, 'staff.json');
export function readStaff() { try { return { staff: {}, audit: [], ...JSON.parse(fs.readFileSync(STAFF(), 'utf8')) }; } catch { return { staff: {}, audit: [] }; } }
function writeStaff(s) { fs.mkdirSync(DIR, { recursive: true }); const f = STAFF(), tmp = f + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(s)); fs.renameSync(tmp, f); }
function audit(s, who, what, detail = '') { s.audit.push({ at: Date.now(), who, what, detail: String(detail).slice(0, 200) }); if (s.audit.length > 2000) s.audit = s.audit.slice(-2000); }
const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// ---------- reading the other services ----------
async function get(url, ms = 8000) { try { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); return r.ok ? await r.json() : null; } catch { return null; } }
const active = (unit) => new Promise((res) => execFile('systemctl', ['is-active', unit], { timeout: 4000 }, (e, out) => res(String(out || '').trim() || 'unknown')));
async function sql(query) {
  if (!STDB_TOKEN) return null;
  try {
    const r = await fetch(`${STDB}/v1/database/agp/sql`, { method: 'POST', headers: { authorization: `Bearer ${STDB_TOKEN}`, 'content-type': 'text/plain' }, body: query, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const out = await r.json(), t = Array.isArray(out) ? out[0] : out, cols = (t?.schema?.elements || []).map((e) => e.name?.some ?? e.name);
    return (t?.rows || []).map((row) => Object.fromEntries(cols.map((c, i) => [c, plain(row[i])])));
  } catch { return null; }
}
function plain(v) {
  if (Array.isArray(v) && v.length === 1) return plain(v[0]);
  if (v && typeof v === 'object') { const k = Object.keys(v)[0]; if (/micros_since_unix_epoch/.test(k || '')) return Number(v[k]) / 1000; if (/identity/.test(k || '')) return String(v[k]); }
  return v;
}
const ms = (t) => { if (!t) return null; if (typeof t === 'number') return t < 1e12 ? t * 1000 : t; const d = Date.parse(t); return isNaN(d) ? null : d; };

// Everything at once, kept 20 seconds: every screen is cut from the same snapshot, so its numbers agree.
let cache = null;
export async function gather(src = sources) {
  if (cache && Date.now() - cache.at < 20000) return cache.data;
  const data = await src(); cache = { at: Date.now(), data }; return data;
}
export const _reset = () => { cache = null; };
async function sources() {
  const [players, passes, saves, days, board, rooms, memory, visitors, lobby, health, prizes] = await Promise.all([
    get(ACCOUNTS + '/agent/players', 15000), get(ACCOUNTS + '/agent/passes'), get(ACCOUNTS + '/agent/saves', 15000), get(ACCOUNTS + '/agent/days?n=400'),
    get(BOARD + '/local/days?n=400', 20000), get(LIVE + '/local/rooms'), get(MEMORY + '/memory/health'),
    sql('SELECT * FROM visitor'), sql('SELECT * FROM lobby'),
    Promise.all([['Accounts', ACCOUNTS + '/api/me/health'], ['Leaderboards', BOARD + '/api/board/health'], ['Live racing', LIVE + '/api/live/health'],
      ['Team radio', RADIO + '/api/radio/health'], ['Team memory', MEMORY + '/memory/health']].map(async ([name, url]) => { const t = Date.now(), j = await get(url, 4000); return { name, ok: !!j, ms: Date.now() - t, body: j }; })),
    ECONOMY && ECON_TOKEN ? fetch(ECONOMY + '/economy/prizes/agp', { headers: { 'x-service-token': ECON_TOKEN }, signal: AbortSignal.timeout(6000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null,
  ]);
  const services = Object.fromEntries(await Promise.all(SERVICES.map(async (s) => [s, await active(s)])));
  return { at: Date.now(), players: players && players.players, passes: passes && passes.passes, saves: saves && saves.saves, days: days && days.days, board, rooms, memory,
    visitors, lobby: lobby && lobby[0], health, services, prizes };
}

// ---------- the numbers ----------
const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const dateOfDaily = (n) => iso(EPOCH + (n - 1) * DAY);
const lastN = (n, now = Date.now()) => Array.from({ length: n }, (_, i) => iso(now - (n - 1 - i) * DAY));
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);

// who was active on each date: opened the game (visit days, since the count began) or ran a Daily (since launch).
// Account ids and guest ids both count; an agent racing for an absent player does not.
export function activeByDate(d) {
  const by = new Map(), add = (date, id, acct) => { if (!id) return; let m = by.get(date); if (!m) by.set(date, (m = new Map())); if (!m.has(id) || acct) m.set(id, acct); };
  for (const x of d.days || []) for (const [id, a] of Object.entries(x.users || {})) add(x.date, id, !!a);
  const accts = new Set((d.players || []).map((p) => String(p.id || p.user_id || '')));
  for (const x of (d.board && d.board.days) || []) for (const r of x.racers || []) { if (r.endsWith(':a')) continue; add(dateOfDaily(x.day), r, accts.has(r)); }
  return by;
}
export function audience(d, now = Date.now()) {
  const by = activeByDate(d), dates = lastN(90, now);
  const union = (list) => { const s = new Set(); for (const x of list) for (const id of (by.get(x) || new Map()).keys()) s.add(id); return s; };
  const daily = dates.map((day) => { const m = by.get(day) || new Map(); let acct = 0; for (const a of m.values()) if (a) acct++; const v = (d.days || []).find((x) => x.date === day);
    return { day, active: m.size, accounts: acct, guests: m.size - acct, devices: v ? v.devices : 0 }; });
  const dau = daily[daily.length - 1].active, wau = union(dates.slice(-7)).size, mau = union(dates.slice(-30)).size;
  // first active date per id, then return rates and weekly cohorts
  const first = new Map(), seen = new Map();
  for (const [day, m] of [...by.entries()].sort((a, b) => a[0].localeCompare(b[0]))) for (const id of m.keys()) { if (!first.has(id)) first.set(id, day); (seen.get(id) || seen.set(id, new Set()).get(id)).add(day); }
  const ret = (n) => { let d0 = 0, k = 0; const cut = iso(now - n * DAY);
    for (const [id, f] of first) { if (f > cut) continue; d0++; const t = Date.parse(f) + n * DAY; if ([...seen.get(id)].some((x) => Date.parse(x) >= t)) k++; }
    return { n: k, of: d0, pct: pct(k, d0) }; };
  const weekStart = (day) => { const t = Date.parse(day), w = new Date(t).getUTCDay(); return iso(t - ((w + 6) % 7) * DAY); };
  const cohorts = new Map();
  for (const [id, f] of first) { const w = weekStart(f); (cohorts.get(w) || cohorts.set(w, []).get(w)).push(id); }
  const periods = ['Week 0', 'Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6', 'Week 7'];
  const thisWeek = weekStart(iso(now));
  const cohortRows = [...cohorts.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 10).map(([w, ids]) => ({ cohort: w, size: ids.length,
    cells: periods.map((_, k) => { const from = Date.parse(w) + k * 7 * DAY; if (iso(from) > thisWeek) return null;
      return { n: ids.filter((id) => [...seen.get(id)].some((x) => { const t = Date.parse(x); return t >= from && t < from + 7 * DAY; })).length, d: ids.length }; }) }));
  const newPerDay = dates.map((day) => ({ day, n: [...first.values()].filter((f) => f === day).length }));
  const countingSince = (d.days || []).length ? d.days[0].date : null;
  return { dau, wau, mau, stickiness: pct(dau, mau), daily, newPerDay, ret: { d1: ret(1), d7: ret(7), d30: ret(30), d90: ret(90) }, cohorts: cohortRows, periods,
    everActive: first.size, countingSince, devicesToday: daily[daily.length - 1].devices };
}

const name = (p) => (p && (p.display_name || p.name)) || null;
export function playerRows(d) {
  const saves = new Map((d.saves || []).map((s) => [s.id, s])), by = activeByDate(d), last = new Map(), daysSeen = new Map();
  for (const [day, m] of by) for (const id of m.keys()) { if (!last.has(id) || last.get(id) < day) last.set(id, day); daysSeen.set(id, (daysSeen.get(id) || 0) + 1); }
  const passes = new Map((d.passes || []).map((p) => [p.id, p]));
  const rows = (d.players || []).map((p) => { const id = String(p.id || p.user_id || ''), s = saves.get(id) || {}, pass = passes.get(id);
    return { id, who: name(p) || 'No name yet', handle: p.handle ? '@' + p.handle : '', email: p.email || '', via: p.via || p.provider || '', joined: ms(p.joined || p.created || p.created_at),
      team: s.team || null, code: s.code || null, starts: s.starts || 0, wins: s.wins || 0, podiums: s.podiums || 0, dailies: s.dailies || 0, streak: s.streak || 0,
      lessons: s.lessons || 0, trophies: s.trophies || 0, mode: s.mode || null, whatsapp: !!s.whatsapp, pass: pass && (pass.active ?? pass.until > Date.now()) ? 'Pass' : '',
      daysSeen: daysSeen.get(id) || 0, lastSeen: Math.max(last.has(id) ? Date.parse(last.get(id)) : 0, s.saved || 0) || null, saved: s.saved || null }; });
  return rows.sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
}

export function newPlayerPath(d) {
  const accts = new Set((d.players || []).map((p) => String(p.id || p.user_id || ''))), saves = (d.saves || []).filter((s) => accts.has(s.id));
  const by = activeByDate(d), days = new Map();
  for (const [day, m] of by) for (const id of m.keys()) (days.get(id) || days.set(id, new Set()).get(id)).add(day);
  // a strict funnel: each step counts accounts that reached it and every step before it
  const save = new Map(saves.map((s) => [s.id, s])), back = (id) => (days.get(id) || new Set()).size > 1;
  const defs = [
    ['Signed up', 'Accounts made from Agent Grand Prix (Google or email code).', () => true],
    ['Built a team', 'Named the team and drivers (the six-screen team builder).', (s) => s && s.teamBuilt],
    ['Ran a first race', 'Any race that counts: quick, Daily or season (or a Daily their agent raced).', (s) => s && (s.starts > 0 || s.dailies > 0)],
    ['Entered a Daily', 'Raced at least one Daily Grand Prix (people or their agent).', (s) => s && s.dailies > 0],
    ['Came back another day', 'Active on two or more different days.', (s, id) => back(id)],
    ['Five Dailies or more', 'A habit: five or more Dailies raced.', (s) => s && s.dailies >= 5],
  ];
  let left = [...accts];
  const steps = defs.map(([label, note, ok]) => { left = left.filter((id) => ok(save.get(id), id)); return { label, n: left.length, note }; });
  const academy = { started: saves.filter((s) => s.lessons > 0).length, graduates: saves.filter((s) => s.lessons >= 5).length };
  const guests = (d.saves || []).filter((s) => !accts.has(s.id));
  return { steps, academy, guests: { saves: guests.length, raced: guests.filter((s) => s.starts > 0).length } };
}

function dailyView(d) {
  const b = d.board || { days: [], weeks: [] }, days = (b.days || []).map((x) => ({ ...x, date: dateOfDaily(x.day), racers: undefined, total: x.humans + x.agents }));
  const last30 = days.slice(-30), today = days.find((x) => x.day === b.today) || null;
  return { today: b.today, todayDate: b.today ? dateOfDaily(b.today) : null, todayBoard: today, days: days.slice().reverse(), chart: last30.map((x) => ({ day: x.date, humans: x.humans, agents: x.agents, full: x.full })),
    totals: { dailies: days.length, people: days.reduce((s, x) => s + x.humans, 0), agents: days.reduce((s, x) => s + x.agents, 0), full: days.reduce((s, x) => s + x.full, 0) },
    venues: Object.values(days.reduce((m, x) => { (m[x.venue] ||= { label: x.venue, value: 0 }).value += x.humans; return m; }, {})).sort((a, c) => c.value - a.value).slice(0, 12),
    on: !!d.board };
}

const count = (rows, key) => Object.values(rows.reduce((m, r) => { const k = r[key] ?? 'Not set'; (m[k] ||= { label: String(k), value: 0 }).value++; return m; }, {})).sort((a, b) => b.value - a.value);
const LESSONS = [['team', 'Meet your team'], ['command', 'Command your drivers'], ['circuit', 'Master the circuit'], ['strategy', 'Strategy'], ['first', 'Your first Grand Prix']];

export function overview(d, now = Date.now()) {
  const a = audience(d, now), dv = dailyView(d), players = d.players || [], passes = d.passes || [];
  const week = now - 7 * DAY, online = (d.visitors || []).filter((v) => now - (ms(v.lastSeen || v.last_seen) || 0) < 90000);
  const activePass = passes.filter((p) => p.active ?? p.until > now);
  // optional services may simply not be set up yet (Teague waits for its WhatsApp key, the free model is optional)
  const OPTIONAL = new Set(['agp-llm', 'agent-grand-prix', 'spacetimedb']);
  const down = Object.entries(d.services).filter(([k, v]) => v !== 'active' && !(OPTIONAL.has(k) && v === 'inactive'));
  const ex = [];
  for (const [k, v] of down) ex.push({ severity: ['agp-accounts', 'caddy', 'agp-board'].includes(k) ? 'critical' : 'warning', title: `${k} is ${v}`, detail: 'A game service is not running on the server.', href: '/health/' });
  for (const h of d.health) if (!h.ok) ex.push({ severity: 'serious', title: `${h.name} isn't answering`, detail: 'Its health check got no answer in 4 seconds.', href: '/health/' });
  if (!d.players) ex.push({ severity: 'serious', title: 'Sign-ups unavailable', detail: 'The accounts service or Novenique Core did not send the player list.', href: '/health/' });
  if (a.ret.d1.of >= 10 && a.ret.d1.pct < 20) ex.push({ severity: 'warning', title: `Only ${a.ret.d1.pct}% come back after day 1`, detail: 'Fewer than one in five players return. The new-player path shows where they stop.', href: '/path/' });
  const todayN = dv.todayBoard ? dv.todayBoard.humans : 0;
  return {
    narrative: `${players.length.toLocaleString('en')} signed-up players, ${a.dau} active today and ${a.mau} this month. ${todayN} people have raced today's Daily${dv.todayBoard ? ' in ' + dv.todayBoard.venue : ''}.`,
    kpis: { players: players.length, newWeek: players.filter((p) => (ms(p.joined || p.created || p.created_at) || 0) >= week).length, dau: a.dau, wau: a.wau, mau: a.mau, stickiness: a.stickiness,
      online: online.length, racing: d.lobby ? d.lobby.racing : null, d1: a.ret.d1, d7: a.ret.d7, todayPeople: todayN, todayAgents: dv.todayBoard ? dv.todayBoard.agents : 0, passes: activePass.length },
    spark: { dau: a.daily.slice(-30).map((x) => x.active), daily: dv.chart.map((x) => x.humans), signups: lastN(30, now).map((day) => players.filter((p) => { const t = ms(p.joined || p.created || p.created_at); return t && iso(t) === day; }).length) },
    chart: a.daily.slice(-30), exceptions: ex, today: dv.todayBoard, todayDate: dv.todayDate, countingSince: a.countingSince };
}

export function view(screen, d, staff, now = Date.now()) {
  switch (screen) {
    case 'overview': return overview(d, now);
    case 'activity': return { ...audience(d, now), on: { visits: !!d.days, board: !!d.board } };
    case 'players': return { players: d.players ? playerRows(d) : null, guests: (d.saves || []).filter((s) => !(d.players || []).some((p) => String(p.id || p.user_id) === s.id)).length };
    case 'online': {
      const v = (d.visitors || []).map((x) => ({ name: x.name || 'Guest', screen: x.screen || 'home', seen: ms(x.lastSeen || x.last_seen) })).sort((a, b) => (b.seen || 0) - (a.seen || 0));
      const on = v.filter((x) => now - (x.seen || 0) < 90000);
      return { on: !!d.visitors, online: on, recent: v.filter((x) => now - (x.seen || 0) >= 90000).slice(0, 50), lobby: d.lobby || null, screens: count(on, 'screen') };
    }
    case 'path': return newPlayerPath(d);
    case 'daily': return dailyView(d);
    case 'league': return { on: !!d.board, pot: d.board ? d.board.pot : 0, shares: d.board ? d.board.shares : [], weeks: d.board ? d.board.weeks : [], prizes: d.prizes };
    case 'live': {
      const r = d.rooms; if (!r) return { on: false };
      const past = r.past || [], day = now - DAY;
      return { on: true, every: r.every, seats: r.seats, next: r.next, now: r.now, past: past.slice().reverse(), since: r.since,
        dayRaces: past.filter((x) => x.startAt >= day).length, dayTeams: past.filter((x) => x.startAt >= day).reduce((s, x) => s + x.teams, 0),
        avgTeams: past.length ? Math.round((past.reduce((s, x) => s + x.teams, 0) / past.length) * 10) / 10 : null };
    }
    case 'academy': {
      const s = d.saves || [];
      return { on: !!d.saves, saves: s.length, lessons: LESSONS.map(([id, label]) => ({ label, value: s.filter((x) => (x.lessonIds || []).includes(id)).length })),
        graduates: s.filter((x) => x.lessons >= 5).length, spread: [0, 1, 2, 3, 4, 5].map((n) => ({ label: String(n), value: s.filter((x) => x.lessons === n).length })),
        seasons: count(s.filter((x) => x.seasonRaces > 0).map((x) => ({ k: `Season ${x.season}` })), 'k'), rounds: s.filter((x) => x.seasonRaces > 0).length,
        trophies: s.reduce((a, x) => a + x.trophies, 0) };
    }
    case 'teams': {
      const s = (d.saves || []).filter((x) => x.starts > 0);
      const bins = [[1, 1], [2, 5], [6, 20], [21, 50], [51, 1e9]].map(([a, b]) => ({ label: b > 1e8 ? `${a}+` : a === b ? String(a) : `${a}–${b}`, value: s.filter((x) => x.starts >= a && x.starts <= b).length }));
      return { on: !!d.saves, racing: s.length, modes: count(s, 'mode'), voices: count(s, 'voice'), assist: s.filter((x) => x.assist).length, starts: bins,
        totals: { starts: s.reduce((a, x) => a + x.starts, 0), wins: s.reduce((a, x) => a + x.wins, 0), podiums: s.reduce((a, x) => a + x.podiums, 0) },
        top: s.slice().sort((a, b) => b.wins - a.wins || b.podiums - a.podiums).slice(0, 25).map((x) => ({ id: x.id, team: x.team || 'Unnamed team', code: x.code, starts: x.starts, wins: x.wins, podiums: x.podiums, streak: x.streak, dailies: x.dailies })) };
    }
    case 'agents': {
      const s = d.saves || [], days = (d.board && d.board.days) || [];
      return { on: !!d.saves, whatsapp: s.filter((x) => x.whatsapp).length, ownAgent: s.filter((x) => x.ownAgent).length, agentDailies: s.reduce((a, x) => a + (x.agentDailies || 0), 0),
        byAgent: s.filter((x) => x.agentDailies > 0).length, teague: d.services['agent-grand-prix'], chart: days.slice(-30).map((x) => ({ day: dateOfDaily(x.day), people: x.humans, agents: x.agents })) };
    }
    case 'ai': return { memory: d.memory, radio: (d.health.find((h) => h.name === 'Team radio') || {}).body || null, llm: d.services['agp-llm'], brain: d.services['agp-radio'] };
    case 'revenue': {
      const p = (d.passes || []).map((x) => ({ ...x, active: x.active ?? x.until > now })), act = p.filter((x) => x.active);
      const names = new Map((d.players || []).map((x) => [String(x.id || x.user_id), name(x) || x.handle || '']));
      return { on: !!d.passes, active: act.length, renewing: act.filter((x) => x.renews).length, ended: p.length - act.length, revenue: p.reduce((a, x) => a + (x.paid || 0), 0),
        conversion: pct(act.length, (d.players || []).length), passes: p.sort((a, b) => (b.until || 0) - (a.until || 0)).map((x) => ({ id: x.id, who: names.get(x.id) || x.id, plan: x.plan || 'year', since: ms(x.since), until: ms(x.until),
          status: x.active ? (x.renews ? 'Active, renews' : 'Active, cancelled') : 'Ended', paid: x.paid || 0 })), prizes: d.prizes };
    }
    case 'health': return { services: d.services, checks: d.health.map((h) => ({ name: h.name, ok: h.ok, ms: h.ms })), sources: { players: !!d.players, passes: !!d.passes, saves: !!d.saves, visits: !!d.days, board: !!d.board, live: !!d.rooms, presence: !!d.visitors, economy: !!d.prizes },
      memory: process.memoryUsage().rss, uptime: process.uptime(), at: d.at };
    case 'audit': return { audit: staff.audit.slice().reverse().slice(0, 500), settings: { ownerPassword: !!OWNER_HASH, presence: !!STDB_TOKEN, economy: !!(ECONOMY && ECON_TOKEN) } };
    case 'staff': {
      const names = new Map((d.players || []).map((x) => [String(x.id || x.user_id), x]));
      return { roles: ROLES, staff: Object.entries(staff.staff).map(([id, x]) => ({ id, role: x.role, name: x.name || name(names.get(id)) || id, since: x.since, by: x.by })) };
    }
    default: return undefined;
  }
}

// ---------- the web side ----------
const send = (res, code, body, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', ...h }); res.end(JSON.stringify(body)); };
const cookies = (req) => Object.fromEntries(String(req.headers.cookie || '').split(';').map((s) => { const i = s.indexOf('='); return i < 0 ? ['', ''] : [s.slice(0, i).trim(), decodeURIComponent(s.slice(i + 1))]; }));
export function who(req) {
  const s = openSession(cookies(req)['agp.sid']); if (!s || !s.uid) return null;          // guests never get in
  const u = s.user || {}; return { id: String(s.uid), name: u.display_name || u.name || null, handle: u.handle || null };
}
const body = (req) => new Promise((ok) => { let b = ''; req.on('data', (d) => { b += d; if (b.length > 4096) req.destroy(); });
  req.on('end', () => { const t = String(req.headers['content-type'] || ''); try { ok(t.includes('json') ? JSON.parse(b || '{}') : Object.fromEntries(new URLSearchParams(b))); } catch { ok({}); } }); });
const tries = new Map();   // claim attempts per account: five an hour

export function serve(port = PORT, src = sources) {
  return http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/api/command/up') return send(res, 200, { command: true, owner: !!OWNER_HASH });   // the deploy's check (no sign-in)
    if (!u.pathname.startsWith('/api/command/')) return send(res, 404, {});
    const me = who(req);
    if (!me) return send(res, 401, { error: 'Sign in with your Agent Grand Prix account first.' });
    const st = readStaff(), role = st.staff[me.id] && st.staff[me.id].role;
    const screen = u.pathname.slice('/api/command/'.length).replace(/\/$/, '');
    try {
      if (screen === 'me') return send(res, 200, { user: me, staff: role ? { role, name: st.staff[me.id].name || me.name } : null, claimable: !!OWNER_HASH && !Object.values(st.staff).some((x) => x.role === 'owner') });
      if (screen === 'claim' && req.method === 'POST') {
        const b = await body(req), form = !String(req.headers['content-type'] || '').includes('json');
        const t = (tries.get(me.id) || []).filter((x) => Date.now() - x < 3600e3);
        const done = (ok, msg) => (form ? (res.writeHead(303, { location: '/command/' + (ok ? '' : '?code=' + msg) }), res.end()) : send(res, ok ? 200 : 403, ok ? { ok: true } : { error: msg }));
        if (t.length >= 5) return done(false, 'wait');
        tries.set(me.id, [...t, Date.now()]);
        if (!OWNER_HASH) return done(false, 'off');
        if (Object.values(st.staff).some((x) => x.role === 'owner')) return done(false, 'taken');
        if (!same(sha(String(b.code || '').trim()), OWNER_HASH)) { audit(st, me.id, 'claim refused', 'wrong owner password'); writeStaff(st); return done(false, 'wrong'); }
        st.staff[me.id] = { role: 'owner', name: me.name || me.handle, since: Date.now(), by: 'owner password' }; audit(st, me.id, 'claimed the Command Center', 'owner'); writeStaff(st);
        return done(true);
      }
      if (!role) return send(res, 403, { error: 'Not on the staff list.' });
      if (screen === 'staff' && req.method === 'POST') {
        if (role !== 'owner') return send(res, 403, { error: 'Only the owner changes staff.' });
        const b = await body(req), id = String(b.id || '').trim(), r = String(b.role || '');
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || (r !== 'none' && !ROLES.includes(r))) return send(res, 400, { error: 'Give an account id and a role.' });
        if (id === me.id) return send(res, 400, { error: 'You can\'t change your own role.' });
        if (r === 'none') delete st.staff[id]; else st.staff[id] = { ...(st.staff[id] || {}), role: r, since: (st.staff[id] && st.staff[id].since) || Date.now(), by: me.id };
        audit(st, me.id, r === 'none' ? 'removed staff' : 'set staff role', `${id} → ${r}`); writeStaff(st);
        return send(res, 200, { ok: true });
      }
      if (req.method !== 'GET') return send(res, 405, {});
      const d = await gather(src), out = view(screen, d, st);
      if (out === undefined) return send(res, 404, { error: 'No such screen.' });
      // the first look each day goes in the audit log, so the owner can see who opened the Command Center
      const today = iso(Date.now());
      if (!st.audit.some((x) => x.who === me.id && x.what === 'opened the Command Center' && iso(x.at) === today)) { audit(st, me.id, 'opened the Command Center', screen); writeStaff(st); }
      return send(res, 200, out);
    } catch (e) { console.error('command', screen, e); return send(res, 500, { error: 'Something went wrong building this screen.' }); }
  }).listen(port, '127.0.0.1');
}

if (import.meta.url === `file://${process.argv[1]}`) { serve(); console.log(`command center data on 127.0.0.1:${PORT}${OWNER_HASH ? '' : ' (no owner password yet: add the OWNER_PASSWORD secret)'}`); }
