// Everything the story shows on the screen: the list of missions, the talk, what
// to do next, and how it went.
import { CHAPTERS, JOBS, STORY, PEOPLE, ENDS, PICKS } from './missions.js';
import { HEISTS, CREW, planOf, prepOf, finaleOf, ready, sums } from './heists.js';
import { WHO } from './life.js';
import { DIFF } from './engine.js';
const $ = (id) => document.getElementById(id), text = (el, v) => { if (el.textContent !== v) el.textContent = v; }, el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const STAR = 'M12 2.2l3 6.5 7 .8-5.200 4.800 1.400 7-6.200-3.500-6.200 3.500 1.400-7L2 9.500l7-.8z', face = (pic) => `story/${pic}.webp`, clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, money = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const stars = (n, of = 3) => { const s = el('span', 'stars'); s.setAttribute('aria-label', `${n} of ${of} stars`); for (let i = 0; i < of; i++) s.innerHTML += `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}"><path d="${STAR}"/></svg>`; return s; };
const level = (n) => { const s = el('span', 'level'); s.setAttribute('aria-label', `Level ${n} of 5`); for (let i = 0; i < 5; i++) s.append(el('i', i < n ? 'on' : '')); return s; };

export class StoryUI {
  constructor(story) {
    this.s = story; this.tab = 'story'; this.sel = null; const seg = $('diff');
    for (const [k, d] of Object.entries(DIFF)) { const b = el('button', '', d.name); b.type = 'button'; b.dataset.k = k; b.onclick = () => { story.setDiff(k); this.#level(); }; seg.append(b); }
    for (const t of ['story', 'jobs', 'heists']) $(`tab${t}`).onclick = () => { this.tab = t; this.sel = null; this.list(); };
    $('storyshut').onclick = () => this.shut(); $('film').addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.target.id !== 'skip') story.tap(); }); $('skip').onclick = () => { story.sound.latch(); story.cut(); }; addEventListener('keydown', (e) => { if (e.code === 'Space' && story.film) story.tap(); }); $('shopshut').onclick = () => this.shut2(); $('mate').onclick = () => story.life.swapOver(); story.life.onChange = () => this.face(); this.face();
  }
  // --- The list
  show(from, tab, id) { this.from = from; this.sel = null; if (tab) { this.tab = tab; this.sel = HEISTS.find((h) => h.id === id) || null; } $('storyscreen').hidden = false; this.s.pause(true); $('panel').hidden = true; this.#level(); this.list(); }
  shut() { $('storyscreen').hidden = true; if (this.from === 'start') return this.from2?.(); this.s.pause(false); }
  // The other one's face, on the button that swaps you
  face() { const o = WHO[this.s.life.other]; $('matepic').src = face(o.pic); $('mate').setAttribute('aria-label', `Switch to ${o.name}`); }
  offer(m) { this.show('world'); this.tab = JOBS.includes(m) ? 'jobs' : 'story'; this.sel = m; this.list(); }
  #level() { for (const b of $('diff').children) b.classList.toggle('on', b.dataset.k === this.s.diff); text($('diffnote'), DIFF[this.s.diff].note); }
  list() {
    const s = this.s, box = $('missions'), job = this.tab === 'jobs'; for (const t of ['story', 'jobs', 'heists']) $(`tab${t}`).classList.toggle('on', this.tab === t); box.replaceChildren(); if (this.tab === 'heists') { this.#heists(box); return; } text($('tally'), job ? `${Object.values(s.jobs).reduce((a, b) => a + b, 0)} of ${JOBS.length * 5} levels done` : `${STORY.filter((m) => s.done[m.id]).length} of ${STORY.length} missions · ${s.stars} of ${STORY.length * 3} stars`);
    this.sel ??= job ? JOBS[0] : s.next || STORY[0]; let ch = 0, here = null;
    for (const m of job ? JOBS : STORY) {
      if (!job && m.ch !== ch) { ch = m.ch; const h = el('h3', '', CHAPTERS[ch - 1].title); box.append(h, el('p', '', CHAPTERS[ch - 1].text)); } const open = job || s.open(m), done = s.done[m.id], b = el('button', `row${m === this.sel ? ' on' : ''}${open ? '' : ' shut'}`); b.type = 'button';
      const pic = el('img'); pic.alt = ''; pic.loading = 'lazy'; pic.src = face(PEOPLE[m.giver]?.pic || Object.values(PEOPLE).find((p) => p.who === m.who && p.pic)?.pic || 'you'); const mid = el('span', 'mid'); mid.append(el('b', '', m.title)); if (job) mid.append(el('small', '', s.jobs[m.id] ? `Level ${s.jobs[m.id]} done` : 'Not tried yet')); else mid.append(level(m.level)); b.append(pic, mid, job ? level(s.jobs[m.id] || 0) : done ? stars(done.stars) : el('small', 'state', open ? (m === s.next ? 'Next' : 'Open') : 'Locked')); b.onclick = () => { this.sel = m; for (const r of box.querySelectorAll('.row')) r.classList.toggle('on', r === b); this.detail(); }; box.append(b); if (m === this.sel) here = b;
    }
    here?.scrollIntoView({ block: 'center' }); this.detail();
  }
  // --- Heists: the plan on the table
  #heists(box) {
    const s = this.s, done = (h) => planOf(s, h.id).done || 0, open = (h) => !h.need || !!s.life.heist[h.need]?.done; text($('tally'), `${HEISTS.filter(done).length} of ${HEISTS.length} heists done`); this.sel = HEISTS.includes(this.sel) ? this.sel : HEISTS.find((h) => open(h) && !done(h)) || HEISTS[0]; box.append(el('p', '', 'Choose a way in, choose who comes, fetch what you need. Then do it.'));
    for (const h of HEISTS) { const b = el('button', `row${h === this.sel ? ' on' : ''}${open(h) ? '' : ' shut'}`), pic = el('img'), mid = el('span', 'mid'); b.type = 'button'; pic.alt = ''; pic.src = face(h.pic); mid.append(el('b', '', h.title), level(h.level)); b.append(pic, mid, el('small', 'state', !open(h) ? 'Locked' : done(h) ? `Best ${money(planOf(s, h.id).best)}` : ready(planOf(s, h.id)) ? 'Ready' : 'Plan')); b.onclick = () => { this.sel = h; this.list(); }; box.append(b); }
    this.#plan(this.sel, open(this.sel));
  }
  #plan(h, open) {
    const s = this.s, box = $('detail'), p = planOf(s, h.id), again = () => { s.life.save(); const y = box.scrollTop; this.#plan(h, open); box.scrollTop = y; }, sum = sums(p, h), all = sum.take * DIFF[s.diff].pay; box.replaceChildren(el('h2', '', h.title), el('p', 'brief', open ? h.brief : 'Finish the heist before this one first.')); if (!open) return;
    const pickRow = (name, list, now, set) => { const r = el('div', 'fact tall'), seg = el('div', 'seg wrap'), c = list.find((q) => q.id === now); for (const q of list) { const b = el('button', q.id === now ? 'on' : '', q.name + (q.cut ? ` ${q.cut}%` : '')); b.type = 'button'; b.disabled = !!q.need && !q.need(s); b.dataset.id = q.id; b.onclick = () => { set(q.id); s.sound.click(); again(); }; seg.append(b); } const shut = list.find((q) => q.need && !q.need(s)), v = el('div', 'opt'); v.append(seg, el('small', '', c.note), ...(shut ? [el('small', 'dim', `${shut.name}: ${shut.why.toLowerCase()}`)] : [])); r.append(el('span', '', name), v); box.append(r); };
    pickRow('Way in', h.ways, p.way, (v) => { p.way = v; }); for (const [k, c] of Object.entries(CREW)) pickRow(c.name, c.list, p[k], (v) => { p[k] = v; });
    const bring = (k, must) => { const q = prepOf(s, h, k), ok = k === 'kit' ? ready(p) : !!p.prep.car, r = el('div', 'fact tall'), v = el('div', 'opt line'), b = el('button', ok ? '' : 'mini', ok ? 'Done' : 'Fetch it'); b.type = 'button'; b.disabled = ok; b.id = `prep${k}`; b.onclick = () => this.#start(q); v.append(el('b', '', q.text), b); r.append(el('span', '', must ? 'You need' : 'It helps'), v); box.append(r); }; bring('kit', true); bring('car', false);
    const f = el('div', 'fact'); f.append(el('span', '', 'Your share'), el('b', '', `${money(all * sum.mine / 100)}, that is ${sum.mine}% of ${money(all)}`)); box.append(f, el('small', 'dim', 'Kavya drives, and takes 25%.')); const row = el('div', 'btns'), go = el('button', 'go', 'Start the heist'); go.type = 'button'; go.id = 'heistgo'; go.disabled = !ready(p); go.onclick = () => this.#start(finaleOf(s, h)); row.append(go); if (!ready(p)) row.append(el('small', 'dim', 'First fetch what you need')); box.append(row);
  }
  #start(def) { $('storyscreen').hidden = true; this.s.begin(def); }
  shared(d, all, cuts, mine, good) { const s = this.s, row = (a, b, on) => { const r = el('div', `tick${on ? ' on' : ''}`); r.append(el('span', '', a), el('b', '', b)); return r; }; this.#card('Heist done', 'won', [el('p', 'sub', `${d.head}, ${d.title.toLowerCase()}${good ? '. At the first attempt' : ''}`), row('In the bags', money(all), true), ...cuts.map(([n, v]) => row(n, `− ${money(v)}`)), el('p', 'pay', `+ ${money(mine)}`)], [['Free roam', () => s.after(false), 'cardfree'], ['Heists', () => { s.after(false); this.show('world', 'heists'); }, 'cardnext']]); }
  card2(title, lines, buttons) { this.#card(title, 'won', lines.map((l) => el('p', 'sub', l)), buttons); }

  // --- Deciding something
  choose(q, then) {
    const box = $('choice'); box.hidden = !q; $('film').classList.toggle('asking', !!q); box.replaceChildren(); if (!q) return; $('skip').hidden = true;
    for (const o of q.options) { const b = el('button'); b.type = 'button'; b.dataset.v = o.v; b.append(el('b', '', o.text), el('small', '', o.note || '')); b.onclick = (e) => { e.stopPropagation(); then(o); }; box.append(b); }
  }

  // --- Garage, wardrobe and front door: what there is and what it costs. The game shows beside it
  shop(make) { const s = this.s, first = !this.make; this.make = make; $('shop').hidden = false; $('hud').classList.add('shopping'); s.pause(true); $('panel').hidden = true; if (first) { this.turn = s.follow.yaw; s.follow.orbit = s.foot.active ? 0 : 2.5; } this.#shop(); }
  #shop() {
    const s = this.s, d = this.make(), box = $('shoprows'), y = box.scrollTop; this.look = d.look; if (d.look === 'person' && s.foot.active) { s.follow.yaw = s.foot.yaw + Math.PI - 0.35; } text($('shoptitle'), d.title); text($('shopsub'), d.sub || ''); text($('shopcash'), money(s.heist.cash)); box.replaceChildren();
    for (const g of d.groups) {
      box.append(el('h3', '', g.name)); if (g.note) box.append(el('p', '', g.note));
      if (g.chips) { const c = el('div', 'chips'); for (const q of g.chips) { const b = el('button', q.on ? 'on' : ''); b.type = 'button'; b.setAttribute('aria-label', q.name); b.style.background = q.col; b.onclick = () => { q.act(); this.#again(); }; c.append(b); } box.append(c); }
      for (const r of g.rows || []) { const e = el('div', `item${r.on ? ' on' : ''}`); if (r.swatch) { const w = el('i', 'swatch'); w.style.background = r.swatch2 ? `linear-gradient(135deg,${r.swatch} 50%,${r.swatch2} 50%)` : r.swatch; e.append(w); } const m = el('span', 'mid'); m.append(el('b', '', r.name)); if (r.note) m.append(el('small', '', r.note)); if (r.level) { const v = el('span', 'level'); for (let i = 0; i < r.level[1]; i++) v.append(el('i', i < r.level[0] ? 'on' : '')); m.append(v); } e.append(m); if (r.extra) { const x = el('button', 'side', r.extra[0]); x.type = 'button'; x.onclick = () => { r.extra[1](); this.#again(); }; e.append(x); } const b = el('button', r.price ? 'buy' : '', r.price && !r.off ? money(r.price) : r.done || (r.on ? 'On' : r.off ? 'Not now' : 'Wear')); b.type = 'button'; b.disabled = !!r.off || (r.price > s.heist.cash); b.onclick = () => { r.act(); this.#again(); }; e.append(b); box.append(e); }
    }
    box.scrollTop = y;
  }
  #again() { if (this.make && !$('shop').hidden) this.#shop(); }
  shut2() { if (!this.make) return; this.make = null; $('shop').hidden = true; $('hud').classList.remove('shopping'); if (this.look === 'person') this.s.follow.yaw = this.turn; this.look = null; this.s.follow.snap = true; this.s.pause(false); }
  detail() {
    if (this.tab === 'heists') return; const s = this.s, m = this.sel, box = $('detail'), job = JOBS.includes(m), open = job || s.open(m); box.replaceChildren(); const lv = job ? (this.lv = Math.min(5, this.lvOf === m ? this.lv : (s.jobs[m.id] || 0) + 1)) : m.level; this.lvOf = m; const most = job ? Math.min(5, (s.jobs[m.id] || 0) + 1) : 0, d = job ? { ...m, ...m.make(lv, s) } : m;
    box.append(el('h2', '', m.title), el('p', 'brief', open ? m.brief : 'Finish the mission before this one to open it.')); if (job) { const seg = el('div', 'seg'); for (let i = 1; i <= 5; i++) { const b = el('button', `${i === lv ? 'on' : ''}`, `${i}`); b.type = 'button'; b.disabled = i > most; b.setAttribute('aria-label', `Level ${i}`); b.onclick = () => { this.lv = i; this.detail(); }; seg.append(b); } const r = el('div', 'fact'); r.append(el('span', '', 'Level'), seg); box.append(r); } else { const r = el('div', 'fact'); r.append(el('span', '', 'Level'), level(m.level)); box.append(r); }
    const fact = (a, b) => { const r = el('div', 'fact'); r.append(el('span', '', a), el('b', '', b)); box.append(r); }; fact('Pays', money(d.pay * DIFF[s.diff].pay)); if (open && d.par) fact('Quick', `under ${clock(d.par * DIFF[s.diff].time)}`); if (open && d.bonus) fact('Bonus star', d.bonus.text); if (s.done[m.id]) fact('Your best', clock(s.done[m.id].best)); const key = open && !job && { c2m5: 'ledger', c3m2: 'anita', c3m5: 'kencha', c4m5: 'vault', c5m3: 'end' }[m.id]; if (key) { const o = s.flags[key] && s.optionOf(key, s.flags[key]); fact('Decision', o ? `${PICKS[key]}: ${o}. Play again to choose differently` : 'Something to decide here'); } if (m.end && s.life.ends.length) fact('Endings', `${s.life.ends.length} of 3 seen: ${s.life.ends.map((e) => ENDS[e][0]).join(', ')}`);
    const go = el('button', 'go', s.done[m.id] ? 'Play again' : 'Start'), pin = el('button', '', 'Show the way'), row = el('div', 'btns'); go.type = pin.type = 'button'; go.id = 'missiongo'; go.disabled = !open; go.onclick = () => { $('storyscreen').hidden = true; this.onGo?.(); s.begin(m, lv); }; row.append(go); const o = s.offers?.find((q) => q.m === m); if (o && !s.run && this.from !== 'start') { pin.onclick = () => { s.nav.set({ x: o.x, z: o.z, title: o.title, r: 4 }); this.shut(); }; row.append(pin); } box.append(row);
  }
  close() { $('storyscreen').hidden = $('card').hidden = true; if (this.make) { this.make = null; this.look = null; $('shop').hidden = true; $('hud').classList.remove('shopping'); } }

  // --- Talk
  line(p, words, more) { $('film').hidden = !p; $('hud').classList.toggle('film', !!p); if (!p) return; $('film').classList.toggle('nopic', !p.pic); if (p.pic) $('filmpic').src = face(p.pic); $('filmname').textContent = p.name; $('filmname').style.color = p.colour || '#fff'; $('filmtext').textContent = words; $('skip').hidden = !more; }
  sub(p, words) { $('sub').hidden = !p; if (!p) return; $('subname').textContent = p.name; $('subname').style.color = p.colour || '#ffe0a0'; $('subtext').textContent = words; $('subpic').hidden = !p.pic; if (p.pic) $('subpic').src = face(p.pic); }
  hud() {
    const s = this.s, h = s.hud(), g = $('goal'), both = !!h?.mate; $('mate').hidden = !!s.film || (!!s.mission && !both) || s.police.level > 0 && !both; $('mate').classList.toggle('call', both && !!s.run.q.sub?.[s.life.who]?.done); g.hidden = !h || !h.text; if (!h) return; text($('goaltext'), h.text); text($('goalcount'), h.count || ''); $('goalcount').hidden = !h.count; const t = $('goaltime'); t.hidden = h.time === null; if (h.time !== null) { text(t, clock(Math.max(0, Math.ceil(h.time)))); t.classList.toggle('hot', h.time < 15); } const b = $('goalbar'); b.hidden = h.bar === undefined; if (h.bar !== undefined) b.firstElementChild.style.width = `${Math.round(h.bar * 100)}%`;
  }

  // --- How it went
  #card(title, kind, parts, buttons) { this.s.pause(true); $('panel').hidden = true; const c = $('cardbox'); c.className = kind; c.replaceChildren(el('h2', '', title), ...parts.filter(Boolean)); const row = el('div', 'btns'); buttons.forEach(([t, fn, id], i) => { const b = el('button', i ? '' : 'go', t); b.type = 'button'; if (id) b.id = id; b.onclick = fn; row.append(b); }); c.append(row); $('card').hidden = false; }
  won(d, o) {
    const s = this.s, row = (on, a, b) => { const r = el('div', `tick${on ? ' on' : ''}`); r.innerHTML = `<svg viewBox="0 0 24 24"><path d="${STAR}"/></svg>`; r.append(el('span', '', a), el('b', '', b || '')); return r; }, next = d.job ? d.level < 5 : s.next && !d.end;
    const end = d.end && ENDS[s.flag('end') || 'law']; this.#card(d.end ? end[0] : 'Mission passed', 'won', [el('p', 'sub', d.job ? `${d.title}, level ${d.level}` : d.title), row(true, 'Finished', clock(o.clock)), d.par ? row(o.fast, `Quick: under ${clock(o.par)}`) : null, d.bonus ? row(o.good, d.bonus.text) : null, el('p', 'pay', `+ ${money(o.pay)}`), d.end ? el('p', 'sub', `${end[1]} Endings seen: ${s.life.ends.length} of 3. You have ${s.stars} of ${STORY.length * 3} stars. Heists, side jobs and the whole town are still yours.`) : null], [...(next ? [[d.job ? `Level ${d.level + 1}` : 'Next mission', () => s.after(true), 'cardnext']] : []), ['Free roam', () => s.after(false), 'cardfree']]);
  }
  lost(d, why, save) { this.#card('Mission failed', 'lost', [el('p', 'sub', why)], [...(save ? [['Try again', () => this.s.retry(), 'cardretry']] : []), ['Leave mission', () => this.s.leave(), 'cardleave']]); }
}
