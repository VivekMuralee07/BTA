// Runs a mission: a list of steps, each with something to do, a way to fail and
// a checkpoint. The words and places are in missions.js, the screens in ui.js.
import * as THREE from 'three';
import { CAST } from '../world/people.js';
import { PEOPLE, CHAPTERS, JOBS, STORY } from './missions.js';
import { StoryUI } from './ui.js';
import { Marks } from './marks.js';

const R = Math.random, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick = (a) => a[Math.floor(R() * a.length)], hyp = Math.hypot;
export const DIFF = {
  easy: { name: 'Easy', time: 1.4, hp: 0.7, power: 6, crowd: -1, rival: 0.8, hide: 0.65, pay: 0.8, need: 0.7, note: 'More time, softer fists, lazy police' },
  normal: { name: 'Normal', time: 1, hp: 1, power: 9, crowd: 0, rival: 1, hide: 1, pay: 1, need: 1, note: 'As it was meant to be' },
  hard: { name: 'Hard', time: 0.82, hp: 1.3, power: 12.5, crowd: 1, rival: 1.17, hide: 1.25, pay: 1.5, need: 1.25, note: 'Less time, more of them, half as much money again' },
};
const DARK = new THREE.Color('#8d8a90'), THUGS = [5, 4, 1, 5, 3], CROWN = '#17181b';

export class Story {
  constructor(env) {
    Object.assign(this, env); this.env = env; this.run = null; this.film = null; this.count = 0; this.busy = false; this.subs = []; this.actors = new Map(); this.givers = new Map(); this.foes = []; this.late = []; this.spots = []; this.marks = new Marks(env.gfx.scene, env.world); this.claims = new Set();
    let s = {}; try { s = JSON.parse(env.store.get('story')) || {}; } catch { /* a damaged save starts afresh */ } this.diff = DIFF[s.diff] ? s.diff : 'normal'; this.done = s.done || {}; this.jobs = s.jobs || {}; this.ui = new StoryUI(this);
    env.places.extra = () => this.option(); env.places.claims = this.claims; this.roam();
  }
  save() { this.store.set('story', JSON.stringify({ v: 1, diff: this.diff, done: this.done, jobs: this.jobs })); }
  setDiff(d) { this.diff = d; this.save(); }
  get D() { return DIFF[this.run?.diff || this.diff]; }
  get locked() { return !!this.film || this.count > 0 || this.busy; }
  get might() { const d = this.run.def; return d.job ? 1 : 0.42 + (d.ch - 1) * 0.06; }
  get next() { return STORY.find((m) => !this.done[m.id]) || null; }
  open(m) { const i = STORY.indexOf(m); return i <= 0 || !!this.done[m.id] || !!this.done[STORY[i - 1].id]; }
  get stars() { return STORY.reduce((n, m) => n + (this.done[m.id]?.stars || 0), 0); }

  // --- Places -----------------------------------------------------------------------
  // [x, z] | { room: [kind, x, z], in: [x, z, storey] } | { venue: name, in: [...] }: where that is in the world
  venue(p) { if (p.venue) return this.places.venues.list.find((v) => v.name === p.venue); const [kind, x, z] = p.room; return this.places.rooms.sites.filter((s) => s.name === kind).reduce((a, s) => { const d = hyp(s.at[0] - x, s.at[1] - z); return d < a[1] ? [s, d] : a; }, [null, 1e9])[0]; }
  at(p, busy = []) {
    if (p === 'last') return this.run.last2;
    if (Array.isArray(p)) return this.stand(p[0], p[1], busy); if (p.x !== undefined) return p; const v = this.venue(p), W = this.world;
    if (!p.in) { const [x, z] = v.toWorld(p.out?.[0] ?? v.door ?? 0, p.out?.[1] ?? 2.2), q = v.go && !p.out ? v.go : [x, z]; return { ...this.stand(q[0], q[1], busy, 5), v: null, yaw: v.yaw + Math.PI }; }
    const [lx, lz, lv = 0] = p.in, up = p.up ?? 3.2, C = W.collision; let best = v.toWorld(lx, lz); C.floor = lv; out: for (let r = 0; r < 2.4; r += 0.3) for (let a = 0; a < 6.2; a += r ? 0.7 : 7) { const [x, z] = v.toWorld(lx + Math.cos(a) * r, lz + Math.sin(a) * r); let ok = !busy.some((b) => hyp(b.x - x, b.z - z) < 0.9); C.circle(x, z, 0.32, () => { ok = false; }, 0.1); if (ok) { best = [x, z]; break out; } } C.floor = 0;
    return { x: best[0], z: best[1], y: v.head?.info.open || v.y === undefined ? undefined : v.y + (lv ? up : 0), lv, v, door: this.at(p.venue ? { venue: p.venue } : { room: p.room }), yaw: v.yaw + (p.yaw || 0), open: ['shack', 'stall'].includes(v.name) };
  }
  // The same, and again once the room is really there with its furniture
  fix(p, busy, apply) { const a = this.at(p, busy), v = a?.v; if (v && !v.solid) this.late.push({ v, go: () => apply(this.at(p, busy)) }); return a; }
  settle() { this.late = this.late.filter((l) => { if (!l.v.solid) return true; l.go(); return false; }); }
  // A clear spot to stand near (x, z): off the road, reachable from it
  stand(x, z, busy = [], reach = 16) {
    const W = this.world, C = W.collision, [ax, az] = this.nav.nearest(x, z), clear = (u, v, strict) => { if ((strict && W.onRoad(u, v)) || W.waterAt(u, v) > 0.25 || busy.some((b) => hyp(b.x - u, b.z - v) < 1.1)) return false; let ok = true; C.circle(u, v, 0.45, () => { ok = false; }, 0.1); if (!ok || (strict && C.trunks(u, v, u + 0.01, v, strict))) return false; for (const b of this.traffic.parkedNear(u, v)) if (hyp(b.x - u, b.z - v) < b.spec.hl + 0.5) return false; return !strict || C.clearFraction(ax, az, u, v, 0.5) >= 1 || (hyp(u - x, v - z) < 0.1 && hyp(ax - x, az - z) > 14); };
    for (const strict of [3.4, 1.4, 0]) for (let r = 0; r < (strict > 2 ? Math.min(9, reach) : reach); r += 0.8) for (let a = 0; a < 6.28; a += r ? Math.min(1, 0.9 / r) : 7) { const u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; if (clear(u, v, strict)) return { x: u, z: v, yaw: Math.atan2(ax - u, az - v) }; }
    return { x: ax, z: az, yaw: 0 };
  }
  // A place on the road at roughly this distance by road from somewhere
  far(from, least, most, cls = 1) { const L = this.traffic.good; for (let n = 0; n < 160; n++) { const l = pick(L); if (l.cls < cls) continue; const p = pick(l.line), d = hyp(p[0] - from.x, p[1] - from.z); if (d < least * 0.6 || d > most || Math.abs(p[0]) > 1200) continue; const w = this.nav.route(from, { x: p[0], z: p[1] }, false); if (w && w.L > least && w.L < most * 1.3) return { x: p[0], z: p[1], L: w.L }; } const p = this.nav.nearest(from.x + least * 0.7, from.z); return { x: p[0], z: p[1], L: least }; }
  get me() { return this.foot.active ? this.foot : this.car; }
  road(to) { const w = this.nav.route(this.here(), to, this.foot.active); return w ? w.L + w.end : hyp(to.x - this.me.x, to.z - this.me.z) * 1.4; }

  // --- Starting, failing, trying again ----------------------------------------------
  begin(def, level = 1) {
    if (this.busy) return; if (def.make) def = { ...def, ...def.make(level, this), level, job: true }; this.heist.keep(); this.ui.close(); this.pause(false);
    this.fade(def.job ? `${def.title}` : `${CHAPTERS[def.ch - 1].title}`, def.job ? `Level ${level} of 5` : def.title, () => {
      this.run = { def, i: -1, clock: 0, diff: this.diff, hurt: 0, low: 100, wanted: 0, rides: new Map(), limit: null, rider: null, hunt: null, save: null, tries: 0 }; this.wipe(); this.restart(); this.heist.reset(); this.places.leave?.();
      const p = this.at(def.at); this.put(p); this.home(p); this.step();
    });
  }
  // The player's own red car waits nearby
  home(p) { const s = this.traffic.slot(p.x, p.z, 80, [p]); if (hyp(s.x - p.x, s.z - p.z) < 90) { Object.assign(this.car, { x: s.x, z: s.z, yaw: s.yaw }); this.clearRoad(s); this.car.settle(); this.car.savePrev(); } }
  clearRoad(s) { for (const o of [...this.traffic.moving]) if (!o.plan && hyp(o.x - s.x, o.z - s.z) < 8) this.traffic.drop(o); for (const o of this.traffic.parkedNear(s.x, s.z)) if (!o.tag && !o.mine && hyp(o.x - s.x, o.z - s.z) < o.spec.hl + 2.4) this.traffic.slotless(o); }
  put(p) { this.foot.start(p.x, p.z, p.yaw || 0); if (p.y !== undefined) this.foot.y = p.y; this.follow.snap = true; this.mode(); }
  wipe() { // everybody and everything a mission brought along
    for (const w of this.walkers.list) if (w.actor || w.foe) { w.rag?.end(); w.body?.end(); w.rag = w.body = null; w.gone = true; } this.walkers.list = this.walkers.list.filter((w) => !w.gone); this.actors.clear(); this.givers.clear(); this.foes = []; this.late = []; this.film = null; this.count = 0; this.subs = []; this.spots = []; this.claims.clear(); this.ui.line(null); this.ui.sub(null);
    for (const b of new Set([...this.traffic.moving, ...this.traffic.own])) if (b.tag) this.traffic.drop(b); this.nav.set(null); this.police.clear(); this.police.deaf = false; this.police.cap = 3; this.police.patience = 1; this.heist.lose(); this.goal = null;
  }
  mark() { // a checkpoint: where everything was
    const r = this.run, c = this.car, on = !this.foot.active, rides = [...r.rides].map(([tag, d]) => { const b = this.find(tag); return { tag, ...d, ...(b ? { x: b.x, z: b.z, yaw: b.yaw, dmg: Math.min(45, b.dmg || (b === c ? 100 - c.health : 0)) } : {}) }; });
    r.save = { i: r.i, x: this.me.x, z: this.me.z, y: on ? undefined : this.foot.y, yaw: this.me.yaw, on, tag: c.tag, kind: c.kind, color: c.color, first: c.mesh === c.first, red: c.mesh === c.first ? { x: c.x, z: c.z, yaw: c.yaw } : null, rides, clock: r.clock, rider: r.rider, limit: r.limit && { ...r.limit }, hunt: r.hunt && { n: r.hunt.n }, hurt: r.hurt, got: r.got };
  }
  retry() {
    const r = this.run, s = r?.save; if (!r || this.busy) return; this.ui.close(); this.pause(false); this.fade(r.def.title, 'Back to the checkpoint', () => {
      this.wipe(); this.restart(); this.heist.reset(); r.over = false; r.tries++; r.rides = new Map(); Object.assign(r, { clock: s.clock, rider: s.rider, limit: s.limit, hurt: s.hurt, got: s.got, hunt: null, wanted: 0 }); if (s.hunt) this.hunters(s.hunt.n);
      for (const { tag, ...d } of s.rides) this.bring(tag, d); if (s.red) { Object.assign(this.car, s.red); this.clearRoad(s.red); this.car.settle(); this.car.savePrev(); }
      for (let i = 0; i < s.i; i++) this.people(r.steps[i], true); if (s.on) { if (s.tag && this.find(s.tag)) this.swap(this.find(s.tag)); else if (s.first) this.sit(); else this.swap(this.traffic.stand({ kind: s.kind, color: s.color, x: s.x, z: s.z, yaw: s.yaw })); } else this.put(s); this.follow.snap = true; r.i = s.i - 1; this.step();
    });
  }
  leave() { if (this.busy) return; this.ui.close(); this.pause(false); this.fade('Free roam', '', () => { this.stop(); this.restart(); }); }
  stop() { this.run = null; this.wipe(); this.roam(); }
  fail(why) { const r = this.run; if (!r || r.over) return; r.over = true; this.sound.fall(); this.buzz(120); this.film = null; this.ui.line(null); this.ui.lost(r.def, why, r.save); }
  win() {
    const r = this.run, d = r.def, D = this.D, fast = !d.par || r.clock <= d.par * D.time, good = this.bonus(d.bonus), stars = 1 + (fast ? 1 : 0) + (good ? 1 : 0), pay = Math.round(d.pay * D.pay / 50) * 50, first = d.job ? !(this.jobs[d.id] >= d.level) : !this.done[d.id]; r.over = true;
    if (d.job) this.jobs[d.id] = Math.max(this.jobs[d.id] || 0, d.level); else { const o = this.done[d.id]; this.done[d.id] = { stars: Math.max(stars, o?.stars || 0), best: Math.min(r.clock, o?.best ?? 1e9), diff: r.diff }; }
    this.heist.cash += first || d.job ? pay : Math.round(pay / 4); this.heist.save(); this.save(); this.heist.keep(); this.sound.bell(); this.sound.till(); this.buzz(80); this.nav.set(null); this.ui.won(d, { stars, fast, good, clock: r.clock, pay: first || d.job ? pay : Math.round(pay / 4), par: d.par && d.par * D.time });
  }
  bonus(b) { const r = this.run; return !b || (b.k === 'clean' ? r.hurt < 20 : b.k === 'health' ? r.low >= 50 : b.k === 'quiet' ? !r.wanted : b.k === 'once' ? !r.tries : true); }
  after(next) { // from the result card
    const at = this.run?.def; this.run = null; this.ui.close(); const m = next && (at.job ? null : this.next); if (m) { this.begin(m); return; } if (next && at.job) { const j = JOBS.find((q) => q.id === at.id); this.begin(j, Math.min(5, at.level + 1)); return; } this.wipe(); this.pause(false); this.foot.hp = 100; if (this.car.tag) this.car.tag = undefined; this.roam();
  }

  // --- Moving along -------------------------------------------------------------------
  people(q, quick) { // who comes and goes at the start of a step
    const r = this.run; if (q.private) for (const p of [].concat(q.private)) { const v = this.venue(p); this.claims.add(v); for (const w of this.walkers.list) if (w.post?.v === v) w.over = true; }
    for (const id of q.gone || []) { const w = this.actors.get(id); if (w) { this.actors.delete(id); if (quick || q.vanish) w.over = true; else this.walkers.release(w); } }
    for (const [id, p, more = {}] of q.cast || []) { const old = this.actors.get(id); if (old) old.over = true; const busy = [...this.actors.values(), this.foot], a = this.fix(p === 'here' ? [this.me.x + 1.5, this.me.z + 1] : p, busy, (b) => { const w = this.actors.get(id); if (w) this.move(w, b); }); this.actors.set(id, this.walkers.guest({ who: PEOPLE[id].who, x: a.x, z: a.z, y: a.y, lv: a.lv || 0, yaw: (a.yaw || 0) + (a.v ? 0 : 0), safe: true, id, ...more })); }
    if (!quick) for (const d of q.rides || []) if (!this.find(d.tag)) this.bring(d.tag, d);
  }
  move(w, a) { w.x = w.sx = a.x; w.z = w.sz = a.z; w.y = a.y ?? this.world.footAt(a.x, a.z); if (w.post) Object.assign(w.post, { x: a.x, z: a.z, y: w.y }); }
  bring(tag, d) { const s = d.x === undefined ? this.traffic.slot(...(Array.isArray(d.at) ? d.at : (() => { const a = this.at(d.at); return [a.x, a.z]; })()), 60, [this.car, this.foot], d.kind) : d; this.run.rides.set(tag, { kind: d.kind, color: d.color }); return this.traffic.stand({ kind: d.kind, color: d.color, x: s.x, z: s.z, yaw: s.yaw, tag, dmg: d.dmg || 0 }); }
  find(tag) { return this.car.tag === tag ? this.car : this.traffic.own.find((b) => b.tag === tag) || this.traffic.moving.find((b) => b.tag === tag); }
  step() {
    const r = this.run; r.steps ??= r.def.steps(this, r); for (;;) {
      this.goal = null; this.spots = []; this.foes = []; if (++r.i >= r.steps.length) { this.nav.set(null); this.win(); return; }
      let q = r.steps[r.i]; if (typeof q === 'function') q = r.steps[r.i] = q(this, r); this.people(q); if (q.hunters !== undefined) this.hunters(q.hunters); this.police.deaf = !q.law; this.police.patience = this.D.hide; r.q = { ...q }; const act = DO[q.do];
      if (q.time) { const L = q.time === true ? this.road(this.at(q.to)) / (q.pace || 9) + 14 : q.time; r.limit = { left: L * this.D.time, all: L * this.D.time, late: q.late }; } else if (!q.hold) r.limit = null;
      this.nav.set(null); if (!act.free) this.mark(); act.start?.(this, r, r.q); if (!act.now) return;
    }
  }
  guide(x, z, title, r = 6) { const p = this.nav.pin; if (this.goal && this.goal.x === x && this.goal.z === z && (p || hyp(x - this.me.x, z - this.me.z) < 22)) return; this.goal = { x, z }; if (hyp(x - this.me.x, z - this.me.z) > 14) this.nav.set({ x, z, title, r, quiet: true }); }
  update(dt) {
    this.marks.time += dt; const r = this.run; if (this.late.length) this.settle(); this.talkOver(dt); if (this.count > 0) { const n = Math.ceil(this.count); this.count -= dt; if (Math.ceil(this.count) !== n) { this.count > 0 ? this.sound.click() : this.sound.bell(); this.say(this.count > 0 ? `${Math.ceil(this.count)}` : 'Go!', true); } }
    if (!r) { this.near(dt); return; } if (r.over || this.busy) return; if (this.film) return; if (this.count <= 0) r.clock += dt; const f = this.foot, c = this.car; r.low = Math.min(r.low, f.hp); r.wanted = Math.max(r.wanted, this.police.level);
    if (!f.active) { if (r.mesh === c.mesh && c.health < r.last) r.hurt += r.last - c.health; r.mesh = c.mesh; r.last = c.health; } else r.mesh = null;
    if (r.limit && this.count <= 0) { r.limit.left -= dt; if (r.limit.left <= 0) return this.fail(r.limit.late || 'You ran out of time'); if (r.limit.left < 10 && Math.ceil(r.limit.left) !== r.tock) { r.tock = Math.ceil(r.limit.left); this.sound.click(); } }
    const q = r.q; if (q.mine) { const b = this.find(q.mine); if (!b || (b === c ? c.health <= 0 : b.dmg >= 95)) return this.fail(q.broke || 'The vehicle is wrecked'); }
    if (r.hunt) this.pursue(dt); const out = DO[q.do].tick(this, r, q, dt); if (out?.fail) this.fail(out.fail); else if (out) this.step();
  }

  // --- Words ------------------------------------------------------------------------
  talkOver(dt) { const s = this.subs[0]; if (!s) return; if (s.t === undefined) { s.t = 2 + s[1].length * 0.052; this.ui.sub(PEOPLE[s[0]], s[1]); this.sound.latch(); } if ((s.t -= dt) <= 0) { this.subs.shift(); if (!this.subs.length) this.ui.sub(null); } }
  roll(lines, apart = false) { // a scene: the camera moves to whoever speaks
    if (!this.foot.active && lines.some(([id]) => this.actors.has(id))) this.getOut(); const other = lines.map(([id]) => this.actors.get(id)).find(Boolean) || null; this.input.release(); this.subs = []; this.ui.sub(null);
    if (other && !apart) {
      const f = this.foot, d = hyp(other.x - f.x, other.z - f.z), C = this.world.collision; C.floor = other.lv; if (d > 2.3 || d < 1.1 || Math.abs((other.y || 0) - f.y) > 1 || C.clearFraction(f.x, f.z, other.x, other.z, 0.6) < 1) { const to = d < 12 ? Math.atan2(f.x - other.x, f.z - other.z) : other.yaw; let best = null; for (let i = 0; i < 18 && !best; i++) { const a = to + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.35, x = other.x + Math.sin(a) * 1.6, z = other.z + Math.cos(a) * 1.6; let ok = C.clearFraction(other.x, other.z, x, z, 0.5) >= 1; C.circle(x, z, 0.3, () => { ok = false; }, 0.1); if (ok) best = [x, z]; } if (best) { const y = other.y; f.start(best[0], best[1], 0); f.y = y; } } C.floor = 0;
      f.yaw = Math.atan2(other.x - f.x, other.z - f.z); other.yaw = f.yaw + Math.PI; if (other.post) other.post.yaw = other.yaw; f.v = f.vx = f.vz = 0; f.doing = null; f.act = null; f.clip = 'idle';
    }
    this.film = { lines, k: 0, other, t: 0, apart }; this.ui.line(PEOPLE[lines[0][0]], lines[0][1], lines.length > 1);
  }
  tap() { const s = this.film; if (!s || s.t < 0.25) return; this.sound.latch(); s.t = 0; if (++s.k >= s.lines.length) { this.cut(); return; } this.ui.line(PEOPLE[s.lines[s.k][0]], s.lines[s.k][1], s.k < s.lines.length - 1); }
  cut() { if (!this.film) return; this.film = null; this.ui.line(null); this.follow.yaw = this.foot.yaw; this.follow.snap = true; if (this.run && !this.run.over) this.step(); }
  // Where the camera stands during a scene. False: leave it where it is
  shoot(cam, dt) {
    const s = this.film; if (!s) return false; s.t += dt; const f = this.foot; if (!f.active) return false; const id = s.lines[s.k][0], w = this.actors.get(id), a = id === 'you' || !w ? f : w, b = s.apart && a !== f ? [...this.actors.values()].find((o) => o !== a && s.lines.some(([k]) => k === o.id)) || f : a === f ? s.other || { x: f.x + Math.sin(f.yaw) * 1.7, z: f.z + Math.cos(f.yaw) * 1.7, y: f.y } : f, dx = a.x - b.x, dz = a.z - b.z, L = hyp(dx, dz) || 1, ux = dx / L, uz = dz / L, C = this.world.collision; C.floor = f.lv || 0;
    let best = null; for (const e of [1, -1]) for (const back of [0.75, 0.3, -0.2, -0.6]) { const x = b.x - ux * back + uz * 0.62 * e, z = b.z - uz * back - ux * 0.62 * e, k = C.clearFraction(a.x, a.z, x, z, 1.5) - Math.min(0.6, (C.trunks(a.x, a.z, x, z, 0.25) * 0.3 + C.trunks(a.x, a.z, x, z, 1.6) * 0.12)); if (!best || k > best[2] + 0.02) best = [x, z, k]; } C.floor = 0; const k = Math.min(1, Math.max(0.35, best[2] - 0.08)), x = a.x + (best[0] - a.x) * k, z = a.z + (best[1] - a.z) * k, drift = Math.min(1, s.t / 9) * 0.12;
    cam.position.set(x + ux * drift, (a.y || 0) + 1.62, z + uz * drift); cam.lookAt(a.x, (a.y || 0) + 1.5, a.z); if (Math.abs(cam.fov - 36) > 0.1) { cam.fov = 36; cam.updateProjectionMatrix(); } return true;
  }

  // --- Between missions: people standing about with something for you ------------------
  roam() { const m = this.next; this.offers = [...(m ? [{ m, at: m.at, who: m.giver || 'basha', title: m.title, icon: 'story', colour: '#e0a100' }] : []), ...JOBS.map((j) => ({ m: j, at: j.at, who: null, title: j.title, icon: 'job', colour: '#1c8f7a' }))].map((o) => { const p = this.at(o.at); return { ...o, x: p.x, z: p.z, p, go: [p.x, p.z], r: 5 }; }); this.atlas.extra = this.offers; this.goal = null; }
  near(dt) {
    if ((this.wait = (this.wait || 0) - dt) > 0) return; this.wait = 0.25; const p = this.me; this.spots = [];
    for (const o of this.offers) { const d = hyp(o.x - p.x, o.z - p.z); if (d < 90) { this.spots.push({ x: o.x, z: o.z, kind: o.icon }); if (!this.givers.has(o)) { const [x, z] = [o.x + Math.sin(o.p.yaw + 2.4) * 0.9, o.z + Math.cos(o.p.yaw + 2.4) * 0.9]; this.givers.set(o, this.walkers.guest({ who: o.who ? PEOPLE[o.who].who : o.m.who, x, z, yaw: o.p.yaw, safe: true, clip: 'idle' })); } } else if (d > 110 && this.givers.has(o)) { this.givers.get(o).over = true; this.givers.delete(o); } }
  }
  option() {
    const f = this.foot; if (this.locked) return null; if (!this.run) { const o = this.offers.find((q) => hyp(q.x - f.x, q.z - f.z) < 2.6); return o ? { label: o.icon === 'story' ? 'Story' : 'Side job', kind: 'story', d: 0, run: () => { if (this.police.level) { this.say('Lose the police first'); return; } this.ui.offer(o.m); } } : null; }
    let best = null, bd = 1.7; for (const s of this.spots) if (s.use && !s.got && Math.abs((s.y ?? f.y) - f.y) < 1.4) { const d = hyp(s.x - f.x, s.z - f.z); if (d < bd) { bd = d; best = { label: s.label, kind: 'story', d: d * 0.3, run: () => s.use(s) }; } } return best;
  }
  dots() { const o = []; for (const s of this.spots) o.push([s.x, s.z, s.kind === 'foe' ? '#ff5a45' : '#ffc93c', 7, !!this.run]); if (this.run) for (const w of this.actors.values()) o.push([w.x, w.z, '#5fc8ff', 6, false]); return o; }
  hud() { const r = this.run; if (!r || r.over || this.film || !r.q) return null; const h = DO[r.q.do].hud?.(this, r, r.q) || {}; return { text: h.text || r.q.text || '', count: h.count, bar: h.bar, bad: h.bad, time: r.limit && this.count <= 0 ? r.limit.left : null }; }

  // --- Black cars that come after you ---------------------------------------------------
  hunters(n) { if (this.run.hunt) for (const v of this.run.hunt.list) this.traffic.moving.includes(v) && (v.plan.halt = true); this.run.hunt = n ? { n: Math.max(1, n + this.D.crowd), list: [], t: 2, way: null, clock: 0, spare: n * 2 + 1 } : null; }
  pursue(dt) {
    const h = this.run.hunt, p = this.me, T = this.traffic; if ((h.clock -= dt) <= 0) { h.clock = 1.5; h.way = T.reachTo(p.x + (p.vx || 0) * 0.8, p.z + (p.vz || 0) * 0.8); for (const v of h.list) T.aim(v, h.way); }
    if ((h.t -= dt) <= 0 && h.list.length < h.n && h.spare > 0) { h.t = 4; for (let k = 0; k < 60; k++) { const l = pick(T.good), q = pick(l.line), d = hyp(q[0] - p.x, q[1] - p.z), view = this.foot.active ? this.follow.yaw : this.car.yaw; if (d < 45 || d > 120 || (d < 100 && ((q[0] - p.x) * Math.sin(view) + (q[1] - p.z) * Math.cos(view)) / d > 0.1)) continue; h.list.push(T.send({ kind: 'suv', color: CROWN, x: q[0], z: q[1], tag: 'hunter' }, { way: h.way, speed: 12, bold: true, ram: true })); h.spare--; break; } }
    for (const v of [...h.list]) { const d = hyp(v.x - p.x, v.z - p.z), top = 14.5 * this.D.rival; v.plan.speed = d > 60 ? top + 4 : Math.max(top, Math.abs(this.foot.active ? 0 : this.car.speed) + 1.5 * this.D.rival); v.plan.halt = v.dmg >= 55 || (this.foot.active && d < 9); if (v.dmg >= 55 || !T.moving.includes(v) && !T.own.includes(v)) { h.list.splice(h.list.indexOf(v), 1); h.t = 5; } else if (d > 260) { h.list.splice(h.list.indexOf(v), 1); T.drop(v); h.spare++; } }
  }
  foe(p, k = {}) { const D = this.D, hp = Math.round((k.hp || 80) * D.hp); return this.walkers.guest({ who: k.id ? PEOPLE[k.id].who : k.who ?? pick(THUGS), x: p.x, z: p.z, y: p.y, lv: p.lv || 0, yaw: p.yaw ?? R() * 6, tint: k.id ? undefined : DARK, foe: true, hp, full: hp, power: D.power * (k.power || 1) * this.might, skill: k.skill ?? 0.2 + D.power * 0.025 * this.might, size: k.size || 0.97, id: k.id, ...(k.id ? { tint: new THREE.Color(1, 1, 1) } : {}) }); }
}

// --- What a step can ask for ---------------------------------------------------------------
// now: takes no time. free: no checkpoint here
const inKind = (S, by) => !S.foot.active && (by === 'drive' || [].concat(by).includes(S.car.kind));
const back = (S, q) => { const b = S.find(q.mine); S.guide(b.x, b.z, 'Your vehicle'); S.spots = [{ x: b.x, z: b.z, kind: 'goal', up: 2.2 }]; q.lostIt = true; };
const NAMES = { auto: 'auto', bus: 'bus', suv: 'SUV', car: 'car', sedan: 'car', moto: 'motorbike', bike: 'scooter', police: 'police car' };
// Whatever keeps a car with somewhere to be standing still turns off into a side street
const clearWay = (S, v, dt, after) => {
  v.stuck = hyp(v.vx, v.vz) < 0.8 ? (v.stuck || 0) + dt : 0; if (v.stuck < after) return; v.stuck = after - 1; const s = Math.sin(v.yaw), c = Math.cos(v.yaw); let best = null, bd = 16;
  for (const o of S.traffic.moving) { if (o === v || o.plan || o.tag || o.driven || o === S.car) continue; const dx = o.x - v.x, dz = o.z - v.z, d = hyp(dx, dz); if (d < bd && dx * s + dz * c > -1) { bd = d; best = o; } } if (best) S.traffic.drop(best);
};
// A car with somewhere to be that has stood still for too long stops obeying the lamps for a while
const unstick = (S, v, dt) => { v.stood = hyp(v.vx, v.vz) < 0.4 ? (v.stood || 0) + dt : Math.max(0, (v.stood || 0) - dt * 3); if (v.stood > 9) { v.plan.bold = true; v.loose = 9; } else if (v.loose > 0 && (v.loose -= dt) <= 0) v.plan.bold = false; };
// Nobody drives off before the player is at the wheel
const wheels = (S, q, r, act) => { if (q.v) return true; if (S.foot.active) { const c = q.mine ? S.find(q.mine) || S.car : S.car; S.guide(c.x, c.z, 'Your car'); S.spots = [{ x: c.x, z: c.z, kind: 'goal', up: 2.2 }]; return false; } if (act) { S.goal = null; S.nav.set(null); act.set(S, r, q); } return false; };
const DO = {
  talk: { free: true, start(S, r, q) { S.roll(q.lines, q.overhear); }, tick() {} },
  call: { free: true, now: true, start(S, r, q) { S.subs.push(...q.lines.map((l) => [...l])); } },
  wait: { free: true, tick(S, r, q, dt) { return (q.t -= dt) <= 0; } },
  // Be somewhere: on foot, in any vehicle, or in a certain one
  go: {
    start(S, r, q) { q.p = S.fix(q.to, [], (a) => { q.p = a; }); q.r ??= q.by || q.mine ? 9 : q.to.in ? 1.8 : 3; if (q.by === 'any') q.by = undefined; },
    tick(S, r, q) {
      const { p } = q, m = S.me; if (q.mine && S.car.tag !== q.mine || q.mine && S.foot.active) { back(S, q); return; } if (q.by && q.by !== 'foot' && !inKind(S, q.by)) { q.need = true; S.spots = []; if (S.goal) { S.goal = null; S.nav.set(null); } return; } q.need = q.lostIt = false;
      const inside = p.v && !p.open && S.places.venues.within(m.x, m.z) !== p.v, t = inside ? p.door : p; S.guide(t.x, t.z, q.title || 'Destination', 5); S.spots = [{ x: t.x, z: t.z, y: inside ? undefined : p.y, kind: 'goal', wide: S.foot.active ? 1 : 2.4 }]; if (inside) return;
      const d = hyp(p.x - m.x, p.z - m.z); if (d > (S.foot.active ? Math.min(q.r, 6) : q.r + 3) || (S.foot.active && Math.abs((p.y ?? m.y) - m.y) > 1.5)) return; if (S.foot.active ? false : q.by === 'foot') { q.out = true; return; } if (!S.foot.active && !q.thru && Math.abs(S.car.speed) > 3) { q.fast = true; return; }
      if (q.off && r.rider) { const f = S.outside(); S.walkers.release(S.walkers.guest({ who: r.rider, x: f[0], z: f[1], safe: true })); r.rider = null; S.sound.door(); } return true;
    },
    hud: (S, r, q) => (q.lostIt ? { text: `Get back in the ${NAMES[r.rides.get(q.mine)?.kind] || 'vehicle'}` } : q.need ? { text: q.by === 'drive' ? 'Find a vehicle' : `You need ${[].concat(q.by).map((k) => NAMES[k]).join(' or ')}` } : q.out && !S.foot.active ? { text: 'Get out and go on foot' } : q.fast ? { text: 'Stop here' } : null),
  },
  ride: { tick(S, r, q) { const b = q.tag ? S.find(q.tag) : S.car; if (!b) return { fail: 'The vehicle is gone' }; S.guide(b.x, b.z, 'Vehicle'); S.spots = [{ x: b.x, z: b.z, kind: 'goal', up: 2.2 }]; return !S.foot.active && (!q.tag || S.car.tag === q.tag); } },
  take: { start(S, r, q) { q.law ??= true; S.police.deaf = false; }, tick(S, r, q) { if (S.foot.active || !q.kinds.includes(S.car.kind) || S.car.tag || S.car.mesh === S.car.first) return; S.car.tag = q.tag; r.rides.set(q.tag, { kind: S.car.kind, color: S.car.color }); return true; } },
  board: {
    start(S, r, q) { q.w = S.actors.get(q.who); },
    tick(S, r, q) { const w = q.w; S.guide(w.x, w.z, PEOPLE[q.who]?.name || 'Passenger'); S.spots = [{ x: w.x, z: w.z, kind: 'goal', up: 2.1 }]; if (q.mine && (S.foot.active || S.car.tag !== q.mine)) { back(S, q); return; } q.lostIt = false; if (S.foot.active || hyp(w.x - S.car.x, w.z - S.car.z) > 9 || Math.abs(S.car.speed) > 1.5) return; w.over = true; S.actors.delete(q.who); r.rider = w.who; S.sound.door(); return true; },
    hud: (S, r, q) => (q.lostIt ? { text: 'Get back in your vehicle' } : S.foot.active ? { text: `Bring a vehicle for ${PEOPLE[q.who]?.name || 'the passenger'}` } : null),
  },
  // Beat everybody. They stand about until you come close
  fight: {
    start(S, r, q) { S.foot.hp = Math.min(100, S.foot.hp + 30); const n = Math.max(1, q.foes.reduce((a, f) => a + (f.n || 1), 0) + (q.exact ? 0 : S.D.crowd)), list = []; let k = 0; for (const f of q.foes) for (let i = 0; i < (f.n || 1); i++) if (k++ < n) list.push(f); while (list.length < n) list.push(q.foes.findLast((f) => !f.id) || q.foes[0]); const put = []; list.forEach((f, i) => { const at = f.at || q.at, a = i % Math.max(1, list.length) * 2.4, spec = Array.isArray(at) ? [at[0] + Math.cos(a) * 2.2, at[1] + Math.sin(a) * 2.2] : at.in ? { ...at, in: [at.in[0] + (f.n === 1 && f.at ? 0 : Math.cos(a) * 1.1), at.in[1] + (f.n === 1 && f.at ? 0 : Math.sin(a) * 1.1), at.in[2] || 0] } : at; let w; const p = S.fix(spec, [...put], (b) => S.move(w, b)); put.push(p); w = S.foe(p, f); S.foes.push(w); }); q.all = S.foes.length; q.p = S.at(q.at); },
    tick(S, r, q, dt) {
      const f = S.foot; let near = null, nd = 1e9;
      for (const w of S.foes) { if (w.hp <= 0 && !w.beaten) w.beaten = true; if (w.beaten) { if (!w.rag && w.mode === 'fight') S.walkers.scatter(w, 9); if (!w.paid) { w.paid = true; S.foot.hp = Math.min(100, S.foot.hp + 14); w.post = null; w.actor = false; w.wait = Math.max(w.wait || 0, 25); } continue; } const d = hyp(w.x - f.x, w.z - f.z) + Math.abs((w.y || 0) - f.y) * 3; if (d < nd) { nd = d; near = w; } if (d < (q.wake || 9) || w.hp < w.full) q.on = true; if (q.on && f.active && !w.rag && w.mode !== 'fight' && d < 24) S.walkers.provoke(w); if (q.on && d > 30 && (w.away = (w.away || 0) + dt) > 12) { w.away = 0; if (!w.rag) { w.x = w.sx = w.post.x; w.z = w.sz = w.post.z; w.y = w.post.y; } } }
      const left = S.foes.filter((w) => !w.beaten); if (q.on && !q.said) { q.said = true; if (q.shout) S.subs.push(...q.shout.map((l) => [...l])); } S.spots = left.map((w) => ({ x: w.x, z: w.z, y: w.y, kind: 'foe', up: 2.05, low: true })); if (!left.length) return true; const t = nd > 16 && q.p.v && !q.p.open && S.places.venues.within(f.x, f.z) !== q.p.v ? q.p.door : near; if (nd > 16) S.guide(Math.round(t.x), Math.round(t.z), 'Trouble');
    },
    hud: (S, r, q) => { const n = S.foes.filter((w) => w.beaten).length, boss = S.foes.find((w) => w.id && !w.beaten); return { count: q.all > 1 ? `${n}/${q.all}` : null, bar: boss && q.on ? Math.max(0, boss.hp / boss.full) : undefined, bad: true, text: S.foot.active || !q.on ? q.text : 'Get out and fight' }; },
  },
  // Find things: walk up and use the round button
  pick: {
    start(S, r, q) { const busy = []; q.list = q.items.map((it) => { let o; const p = S.fix(it.at, [...busy], (b) => { Object.assign(o, { p: b, x: b.x, z: b.z, y: b.y }); }); busy.push(p); return o = { ...it, p, x: p.x, z: p.z, y: p.y, label: it.label || 'Take', kind: 'goal', use: (s) => { const f = S.foot; f.vx = f.vz = f.v = 0; f.act = null; f.doing = { clip: 'force', end: it.t || 1.8, yaw: Math.atan2(s.x - f.x, s.z - f.z), after: () => { s.got = it.got = true; S.sound.bell(); if (it.say) S.say(it.say); } }; } }; }); },
    tick(S, r, q) { S.spots = q.list.filter((s) => !s.got); const n = S.spots[0]; if (!n) return true; const m = S.me, near = S.spots.reduce((a, s) => (hyp(s.x - m.x, s.z - m.z) < hyp(a.x - m.x, a.z - m.z) ? s : a), n), v = near.p.v, t = v && !near.p.open && S.places.venues.within(m.x, m.z) !== v ? near.p.door : near; if (t !== near) S.spots.push({ x: t.x, z: t.z, kind: 'goal' }); S.guide(t.x, t.z, q.title || 'Search here', 4); },
    hud: (S, r, q) => (q.list.length > 1 ? { count: `${q.list.filter((s) => s.got).length}/${q.list.length}` } : null),
  },
  // Lose the police
  lose: { start(S, r, q) { if (q.if && !S.police.level) return; S.police.cap = clamp(q.level + (S.diff === 'hard' ? 1 : 0), 1, 3); if (S.police.level < q.level) S.police.hunt(q.level, q.cry || 'The police are after you'); }, tick: (S, r, q) => S.police.level === 0 && (q.t = (q.t || 0) + 1) > 2, hud: (S) => ({ text: S.police.seen ? 'Lose the police' : 'Stay out of sight' }) },
  // First through every gate
  race: {
    start(S, r, q) {
      q.via = q.gates.map((g) => { return S.traffic.reachTo(g[0], g[1]); }); const w = S.nav.route({ x: q.from[0], z: q.from[1] }, q.via[0], false), a = w.pts[2], b = w.pts[5], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); for (const v of [...S.traffic.moving]) if (!v.plan && hyp(v.x - a[0], v.z - a[1]) < 45) S.traffic.drop(v);
      if (q.ride) { const old = S.find('race'); if (old && old !== S.car) S.traffic.drop(old); r.rides.delete('race'); S.swap(S.traffic.stand({ ...q.ride, x: a[0], z: a[1], yaw, tag: 'race' })); } else { Object.assign(S.car, { x: a[0], z: a[1], yaw }); S.car.settle(); S.car.savePrev(); if (S.foot.active) S.sit(); } S.follow.snap = true;
      q.rivals = q.with.map((o, i) => { const s = w.pts[Math.min(w.pts.length - 1, 7 + i * 5)], v = S.traffic.send({ kind: o.kind, color: o.color, x: s[0], z: s[1], yaw, tag: 'rival' }, { way: q.via[0], speed: 0.1, bold: true }); return { v, k: 0, name: o.name, top: o.speed * S.D.rival }; }); q.k = 0; S.count = 3.4;
    },
    tick(S, r, q, dt) {
      const G = q.via, c = S.car, L = (o, k) => (k >= G.length ? 0 : hyp(G[k].x - o.x, G[k].z - o.z)); if (S.foot.active) { q.out = (q.out || 0) + dt; if (q.out > 15) return { fail: 'You left the race' }; } else q.out = 0; if (c.health <= 0) return { fail: 'Your vehicle is wrecked' };
      for (const o of q.rivals) { if (S.count > 0) { o.v.plan.speed = 0.1; continue; } if (o.k < G.length && L(o.v, o.k) < 17) { o.k++; if (o.k < G.length) S.traffic.aim(o.v, G[o.k]); else { o.v.plan.speed = 5; if (q.k < G.length) q.beat = (q.beat || 0) + 1; } } if (o.k < G.length) { clearWay(S, o.v, dt, 2.5); const gap = (o.k - q.k) * 200 - (L(o.v, o.k) - L(c, q.k)); o.v.plan.speed = o.top * (gap > 120 ? 0.8 : gap > 60 ? 0.9 : gap < -90 ? 1.12 : 1); } }
      if (q.k < G.length && L(c, q.k) < 16 && S.count <= 0) { q.k++; S.sound.bell(); S.buzz(30); } if (q.beat >= (q.place || 1)) return { fail: `${q.rivals.find((o) => o.k >= G.length).name} got there first` }; if (q.k >= G.length) { for (const o of q.rivals) o.v.plan.halt = true; return true; } S.guide(G[q.k].x, G[q.k].z, q.k === G.length - 1 ? 'Finish' : `Gate ${q.k + 1}`, 5); S.spots = [{ x: G[q.k].x, z: G[q.k].z, kind: 'gate', wide: 5 }];
      q.pos = 1 + q.rivals.filter((o) => o.k > q.k || (o.k === q.k && L(o.v, o.k) < L(c, q.k))).length;
    },
    hud: (S, r, q) => ({ text: S.foot.active ? 'Get back in!' : q.text || 'Win the race', count: `${q.pos || 1}${['st', 'nd', 'rd', 'th'][Math.min(3, (q.pos || 1) - 1)]} · gate ${Math.min(q.k + 1, q.via.length)}/${q.via.length}` }),
  },
  // Stay behind somebody without being noticed; or simply keep up (loud)
  tail: {
    start(S, r, q) { wheels(S, q); },
    set(S, r, q) { q.way = (Array.isArray(q.to[0]) ? q.to : [q.to]).map((t) => S.traffic.reachTo(t[0], t[1])); q.k = 0; q.end = q.way.at(-1); const m = S.me, f = q.from || [m.x + Math.sin(m.yaw) * 38, m.z + Math.cos(m.yaw) * 38]; q.v = S.traffic.send({ kind: q.kind, color: q.color || CROWN, x: f[0], z: f[1], yaw: q.from ? undefined : m.yaw, tag: 'mark' }, { way: q.way[0], speed: (q.speed || 8.5) * (q.loud ? S.D.rival : 1), bold: !!q.loud }); q.heat = q.gone = 0; },
    tick(S, r, q, dt) {
      if (!wheels(S, q, r, this)) return; const v = q.v, d = hyp(v.x - S.me.x, v.z - S.me.z), most = q.loud ? 190 : 125; q.d = d; S.spots = [{ x: v.x, z: v.z, kind: 'foe', up: 2.4 }]; if (d > 60 && (q.gt = (q.gt || 0) - dt) < 0) { q.gt = 2.5; S.goal = null; S.guide(v.x, v.z, 'The car', 5); } else if (d < 45 && S.nav.pin) { S.nav.set(null); S.goal = null; }
      const w = q.way[q.k]; if (q.k < q.way.length - 1 && hyp(v.x - w.x, v.z - w.z) < 24) S.traffic.aim(v, q.way[++q.k]); unstick(S, v, dt);
      if (q.k === q.way.length - 1 && hyp(v.x - q.end.x, v.z - q.end.z) < 20) { v.plan.halt = true; return true; } if (d > most) { if ((q.gone += dt) > 7 / S.D.need) return { fail: 'You lost them' }; } else q.gone = 0; if (q.loud) return;
      if (v.dmg > (q.dm || 0)) { q.dm = v.dmg; if (d < 7) return { fail: 'You hit the car. Now they know you' }; } const behind = (S.me.x - v.x) * Math.sin(v.yaw) + (S.me.z - v.z) * Math.cos(v.yaw) < 0; q.free = q.free === undefined ? 14 : d > 24 && behind ? 0 : behind ? q.free - dt : q.free; const close = q.free <= 0 && d < 12 && !S.foot.active && S.car.speed > 1.5 && behind; q.heat = clamp(q.heat + (close ? dt / (5 / S.D.need) : -dt / 9), 0, 1); if (q.heat >= 1) return { fail: 'They noticed you' };
    },
    hud: (S, r, q) => (!q.v ? { text: 'Get in a vehicle' } : { text: q.gone > 0 ? 'Too far! Catch up' : q.heat > 0.45 ? 'Too close! Drop back' : q.text, count: `${Math.round(q.d || 0)} m`, bar: q.loud ? undefined : q.heat, bad: true }),
  },
  // Ram a car until it can go no further
  chase: {
    start(S, r, q) { wheels(S, q); },
    set(S, r, q) { const f = q.from, w = q.to.map((t) => S.traffic.reachTo(t[0], t[1])); q.w = w; q.k = 0; q.v = S.traffic.send({ kind: q.kind, color: q.color || CROWN, x: f[0], z: f[1], tag: 'mark' }, { way: w[0], speed: q.speed * S.D.rival, bold: true }); q.need = (q.dmg || 60) * S.D.need; q.gone = 0; },
    tick(S, r, q, dt) {
      if (!wheels(S, q, r, this)) return; const v = q.v, d = hyp(v.x - S.me.x, v.z - S.me.z); q.d = d; S.spots = [{ x: v.x, z: v.z, kind: 'foe', up: 2.4 }]; if (hyp(v.x - q.w[q.k].x, v.z - q.w[q.k].z) < 22) { q.k = (q.k + 1) % q.w.length; S.traffic.aim(v, q.w[q.k]); } if (!v.plan.halt) clearWay(S, v, dt, 3); v.plan.speed = q.speed * S.D.rival * (d > 110 ? 0.62 : d > 60 ? 0.85 : 1);
      if (d > 70 && (q.gt = (q.gt || 0) - dt) < 0) { q.gt = 2.5; S.goal = null; S.guide(v.x, v.z, 'The runaway', 5); } else if (d < 45 && S.nav.pin) { S.nav.set(null); S.goal = null; }
      if (v.dmg >= q.need) { v.plan.halt = true; if (hyp(v.vx, v.vz) < 1.5) { const s = Math.sin(v.yaw), c = Math.cos(v.yaw); S.traffic.abandon(v); v.driven = true; v.foe = true; r.last2 = { x: v.x - c * 1.9 + s * 0.3, z: v.z + s * 1.9 + c * 0.3 }; return true; } } if (d > 230) { if ((q.gone += dt) > 9) return { fail: 'They got away' }; } else q.gone = 0;
    },
    hud: (S, r, q) => (!q.v ? { text: 'Get in a vehicle' } : { text: q.gone > 0 ? 'They are getting away!' : q.text, count: `${Math.round(q.d || 0)} m`, bar: Math.max(0, 1 - q.v.dmg / q.need), bad: true }),
  },
  // Turn parked cars into scrap
  wreck: {
    start(S, r, q) { const busy = []; q.list = q.cars.map((a) => { const s = S.traffic.slot(a[0], a[1], 90, busy); busy.push(s); const b = S.traffic.stand({ kind: q.kind || 'suv', color: CROWN, ...s, tag: 'crown' }); b.foe = true; return b; }); q.need = 40 * S.D.need; },
    tick(S, r, q) { const left = q.list.filter((b) => b.dmg < q.need && !b.fall); S.spots = left.map((b) => ({ x: b.x, z: b.z, kind: 'foe', up: 2.3 })); if (!left.length) return true; const n = left.reduce((a, b) => (hyp(b.x - S.me.x, b.z - S.me.z) < hyp(a.x - S.me.x, a.z - S.me.z) ? b : a)); q.n = n; S.guide(n.x, n.z, 'Black SUV', 5); },
    hud: (S, r, q) => ({ count: `${q.list.filter((b) => b.dmg >= q.need || b.fall).length}/${q.list.length}`, bar: q.n ? Math.max(0, 1 - q.n.dmg / q.need) : undefined, bad: true }),
  },
  // The bank, from the counter to the strong room
  bank: {
    start(S, r, q) { q.p = S.at({ room: ['bank', 13, -169] }); q.box = S.at({ room: ['bank', 13, -169], in: [5.5, -11.6] }); S.police.deaf = false; S.police.cap = 3; if (q.card) S.heist.gift = true; },
    tick(S, r, q) { const h = S.heist, st = h.stage, k = st === 'calm' ? 'rob' : !h.key ? 'key' : 'vault', v = q.p && S.venue({ room: ['bank', 13, -169] }), s = st !== 'open' && v.spots?.find((o) => o.kind === k); if (st === 'alarm' && h.gift) { h.key = true; h.gift = false; } q.st = st; q.key = h.key;
      if (st === 'open') { if (!q.item) q.item = { ...q.box, kind: 'goal', label: q.label, use: (o) => { const f = S.foot; f.doing = { clip: 'force', end: 2.4, yaw: v.yaw + Math.PI, after: () => { o.got = true; S.sound.bell(); } }; } }; if (q.item.got) return true; S.spots = [q.item]; } else S.spots = S.places.venues.within(S.me.x, S.me.z) === v && s ? [{ x: s.x, z: s.z, y: s.y, kind: 'goal' }] : [{ x: q.p.x, z: q.p.z, kind: 'goal' }]; if (S.places.venues.within(S.me.x, S.me.z) !== v) S.guide(q.p.x, q.p.z, 'Namma Ooru Bank', 4); },
    hud: (S, r, q) => ({ text: q.st === 'calm' ? 'Walk up to the free window' : q.st === 'open' ? q.text : q.key ? 'Open the vault' : 'Get the key card: manager’s cabin or the guard' }),
  },
};
