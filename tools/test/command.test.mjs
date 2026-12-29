// The Command Center's data (server/command.mjs): only signed-in staff get numbers, the owner password opens it once,
// only the owner changes staff, people and agents are counted apart, and the new-player path is a strict funnel.
// Runs on made-up data, so it needs no server and no keys. Run: node tools/test/command.test.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.SESSION_SECRET = 'test-secret';
process.env.COMMAND_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'agp-cmd-'));
process.env.SAVE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'agp-saves-'));
process.env.COMMAND_OWNER_HASH = crypto.createHash('sha256').update('owner-pw').digest('hex');
const { seal, visit, visitDays, saveSummaries, writeSave } = await import('../../server/accounts.mjs');
const C = await import('../../server/command.mjs');

const DAY = 864e5, now = Date.now(), iso = (t) => new Date(t).toISOString().slice(0, 10);
const todayN = Math.floor((Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) - Date.UTC(2026, 9, 23)) / DAY) + 1;
const data = {
  at: now,
  players: [{ id: 'a1', display_name: 'Ada', joined: new Date(now - 20 * DAY).toISOString() }, { id: 'b2', display_name: 'Bo', joined: new Date(now - 2 * DAY).toISOString() }, { id: 'c3', display_name: 'Cy', joined: new Date(now - DAY).toISOString() }],
  passes: [{ id: 'a1', until: now + 30 * DAY, renews: true, paid: 2999 }],
  saves: [
    { id: 'a1', team: 'Ada GP', teamBuilt: true, starts: 9, wins: 2, podiums: 4, dailies: 6, agentDailies: 1, lessons: 5, lessonIds: ['team', 'command', 'circuit', 'strategy', 'first'], whatsapp: true, mode: 'Team Principal', voice: 'michael', trophies: 2, seasonRaces: 3, season: 1 },
    { id: 'b2', team: null, teamBuilt: false, starts: 0, dailies: 2, lessons: 0, lessonIds: [], mode: 'Team Principal', voice: 'off', trophies: 0, seasonRaces: 0, season: 1 },   // a Daily without a team: must not pass "Built a team"
    { id: 'guest1', team: null, teamBuilt: false, starts: 1, dailies: 0, lessons: 0, lessonIds: [], trophies: 0, seasonRaces: 0, season: 1 },
  ],
  days: [{ date: iso(now - DAY), users: { a1: 1, guest1: 0 }, devices: 2 }, { date: iso(now), users: { a1: 1, c3: 1 }, devices: 2 }],
  board: { today: todayN, pot: 10000, shares: [25], weeks: [], days: [{ day: todayN, venue: 'Abuja', flag: '🇳🇬', humans: 1, agents: 1, full: 0, wins: 0, top: [], racers: ['b2', 'a1:a'] }] },
  rooms: { since: now - DAY, every: 300000, seats: 10, next: now + 60000, now: [], past: [{ id: 'r1', startAt: now - 3600e3, venue: 'abuja', teams: 4, auto: 1, calls: 30 }] },
  memory: { on: true, learns: false, players: 2 }, visitors: [{ name: 'Ada GP', screen: 'race', lastSeen: now - 10000 }, { name: 'Old', screen: 'home', lastSeen: now - 600000 }], lobby: { online: 1, racing: 1 },
  health: [{ name: 'Accounts', ok: true, ms: 3, body: {} }], services: Object.fromEntries(C.SERVICES.map((s) => [s, s === 'agp-llm' ? 'inactive' : 'active'])), prizes: null,
};

// ---- what the accounts service hands over ----
writeSave('p1', { team: { name: 'Lagos Lightning', short: 'LAG' }, stats: { starts: 4, wins: 1 }, daily: { streak: 2, days: { 5: { best: 3 }, 6: { best: 1, agent: true } } }, academy: { lessons: { team: { done: true } } }, settings: { auto: true } });
writeSave('p2', { team: { name: '', draft: true }, stats: {} });
fs.writeFileSync(path.join(process.env.SAVE_DIR, 'agent-links.json'), JSON.stringify({ codes: {}, byId: { p1: '1555' } }));
const sv = saveSummaries(), p1 = sv.find((x) => x.id === 'p1');
assert.equal(sv.length, 2, 'only saves, not the agent links file');
assert.deepEqual([p1.team, p1.starts, p1.dailies, p1.agentDailies, p1.lessons, p1.mode, p1.whatsapp, p1.teamBuilt], ['Lagos Lightning', 4, 2, 1, 1, 'Autonomous', true, true]);
assert.equal(sv.find((x) => x.id === 'p2').teamBuilt, false, 'a half-built team is not built');
visit('p1', false, 'devA'); visit('p1', false, 'devA'); visit('g9', true, 'devB');
const vd = visitDays(5).at(-1);
assert.deepEqual([vd.users, vd.devices], [{ p1: 1, g9: 0 }, 2], 'one row per person a day, guests marked, devices counted once');

// ---- numbers ----
const a = C.audience(data, now);
assert.equal(a.dau, 3, 'today: a1 and c3 opened the game, b2 raced the Daily; a1 racing as an agent adds no one');
assert.equal(a.daily.at(-1).accounts, 3);
const by = C.activeByDate(data);
assert.ok(by.get(iso(now)).has('b2'), 'a Daily raced today makes its racer active today');
assert.ok(![...by.values()].some((m) => m.has('a1:a')), 'an agent run never counts as a person');
assert.equal(a.wau, 4, 'a1, b2, c3 and the guest this week');
const path_ = C.newPlayerPath(data).steps.map((s) => s.n);
assert.deepEqual(path_, [3, 1, 1, 1, 1, 1], 'strict funnel: b2 entered a Daily but never built a team, so stops at step 1');
for (let i = 1; i < path_.length; i++) assert.ok(path_[i] <= path_[i - 1], 'a funnel never grows');
const o = C.overview(data, now);
assert.equal(o.kpis.online, 1, 'online means seen in the last 90 seconds');
assert.equal(o.kpis.passes, 1);
assert.equal(o.exceptions.length, 0, 'the optional free model being off is not a problem');
const players = C.view('players', data, C.readStaff(), now).players;
assert.equal(players.length, 3, 'players are accounts only');
assert.equal(players.find((p) => p.id === 'a1').pass, 'Pass');
assert.equal(C.view('nope', data, C.readStaff(), now), undefined);
assert.equal(C.view('live', data, C.readStaff(), now).dayRaces, 1);
assert.equal(C.view('academy', data, C.readStaff(), now).graduates, 1);

// ---- who gets in ----
C._reset();
const srv = C.serve(0, async () => data); await new Promise((r) => srv.once('listening', r));
const base = `http://127.0.0.1:${srv.address().port}/api/command/`;
const jar = (uid, extra = {}) => ({ cookie: 'agp.sid=' + encodeURIComponent(seal({ uid, user: { id: uid, display_name: uid.toUpperCase() }, ...extra })) });
const call = (p, h = {}, body) => fetch(base + p, { method: body ? 'POST' : 'GET', headers: { ...h, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });

assert.equal((await call('overview')).status, 401, 'signed out: nothing');
assert.equal((await call('overview', { cookie: 'agp.sid=' + encodeURIComponent(seal({ guest: 'g', user: { id: 'g1' } })) })).status, 401, 'a guest never gets in');
assert.equal((await call('overview', { cookie: 'agp.sid=forged.sig' })).status, 401, 'a forged cookie is nobody');
assert.equal((await call('overview', jar('a1'))).status, 403, 'signed in but not staff');
assert.equal((await (await call('me', jar('a1'))).json()).claimable, true);
assert.equal((await call('claim', jar('a1'), { code: 'wrong' })).status, 403, 'wrong owner password');
assert.equal((await call('claim', jar('a1'), { code: 'owner-pw' })).status, 200, 'owner password opens it');
assert.equal((await call('claim', jar('b2'), { code: 'owner-pw' })).status, 403, 'only once: there is an owner now');
const ov = await call('overview', jar('a1')); assert.equal(ov.status, 200); assert.equal((await ov.json()).kpis.players, 3);
// a form post (the gate's own form) is sent back to the page
const form = await fetch(base + 'claim', { method: 'POST', headers: { ...jar('c3'), 'content-type': 'application/x-www-form-urlencoded' }, body: 'code=x', redirect: 'manual' });
assert.equal(form.status, 303); assert.match(form.headers.get('location'), /^\/command\/\?code=/);
// staff changes: owner only
assert.equal((await call('staff', jar('a1'), { id: 'b2', role: 'viewer' })).status, 200);
assert.equal((await call('overview', jar('b2'))).status, 200, 'a viewer sees the screens');
assert.equal((await call('staff', jar('b2'), { id: 'c3', role: 'owner' })).status, 403, 'a viewer cannot add staff');
assert.equal((await call('staff', jar('a1'), { id: 'a1', role: 'viewer' })).status, 400, 'the owner cannot demote themself');
assert.equal((await call('staff', jar('a1'), { id: 'b2', role: 'none' })).status, 200);
assert.equal((await call('overview', jar('b2'))).status, 403, 'removed staff are out again');
const log = await (await call('audit', jar('a1'))).json();
assert.ok(log.audit.some((x) => x.what === 'claimed the Command Center'));
assert.ok(log.audit.some((x) => x.what === 'claim refused'));
assert.ok(log.audit.some((x) => x.what === 'removed staff'));
assert.equal((await fetch(base + 'up')).status, 200, 'the deploy check needs no sign-in');
srv.close();
console.log('command: ok');
