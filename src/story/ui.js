// Everything the story shows on the screen: the list of missions, the talk, what
// to do next, and how it went.
import { CHAPTERS, JOBS, STORY, PEOPLE } from './missions.js';
import { DIFF } from './engine.js';
const $ = (id) => document.getElementById(id), text = (el, v) => { if (el.textContent !== v) el.textContent = v; }, el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const STAR = 'M12 2.2l3 6.5 7 .8-5.200 4.800 1.400 7-6.200-3.500-6.200 3.500 1.400-7L2 9.500l7-.8z', face = (pic) => `story/${pic}.webp`, clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, money = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const stars = (n, of = 3) => { const s = el('span', 'stars'); s.setAttribute('aria-label', `${n} of ${of} stars`); for (let i = 0; i < of; i++) s.innerHTML += `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}"><path d="${STAR}"/></svg>`; return s; };
const level = (n) => { const s = el('span', 'level'); s.setAttribute('aria-label', `Level ${n} of 5`); for (let i = 0; i < 5; i++) s.append(el('i', i < n ? 'on' : '')); return s; };

export class StoryUI {
  constructor(story) {
    this.s = story; this.tab = 'story'; this.sel = null; const seg = $('diff');
    for (const [k, d] of Object.entries(DIFF)) { const b = el('button', '', d.name); b.type = 'button'; b.dataset.k = k; b.onclick = () => { story.setDiff(k); this.#level(); }; seg.append(b); }
    for (const t of ['story', 'jobs']) $(`tab${t}`).onclick = () => { this.tab = t; this.sel = null; this.list(); };
    $('storyshut').onclick = () => this.shut(); $('film').addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.target.id !== 'skip') story.tap(); }); $('skip').onclick = () => { story.sound.latch(); story.cut(); }; addEventListener('keydown', (e) => { if (e.code === 'Space' && story.film) story.tap(); });
  }
  // --- The list
  show(from) { this.from = from; this.sel = null; $('storyscreen').hidden = false; this.s.pause(true); $('panel').hidden = true; this.#level(); this.list(); }
  shut() { $('storyscreen').hidden = true; if (this.from === 'start') return this.from2?.(); this.s.pause(false); }
  offer(m) { this.show('world'); this.tab = JOBS.includes(m) ? 'jobs' : 'story'; this.sel = m; this.list(); }
  #level() { for (const b of $('diff').children) b.classList.toggle('on', b.dataset.k === this.s.diff); text($('diffnote'), DIFF[this.s.diff].note); }
  list() {
    const s = this.s, box = $('missions'), job = this.tab === 'jobs'; $('tabstory').classList.toggle('on', !job); $('tabjobs').classList.toggle('on', job); box.replaceChildren(); text($('tally'), job ? `${Object.values(s.jobs).reduce((a, b) => a + b, 0)} of ${JOBS.length * 5} levels done` : `${STORY.filter((m) => s.done[m.id]).length} of ${STORY.length} missions · ${s.stars} of ${STORY.length * 3} stars`);
    this.sel ??= job ? JOBS[0] : s.next || STORY[0]; let ch = 0, here = null;
    for (const m of job ? JOBS : STORY) {
      if (!job && m.ch !== ch) { ch = m.ch; const h = el('h3', '', CHAPTERS[ch - 1].title); box.append(h, el('p', '', CHAPTERS[ch - 1].text)); } const open = job || s.open(m), done = s.done[m.id], b = el('button', `row${m === this.sel ? ' on' : ''}${open ? '' : ' shut'}`); b.type = 'button';
      const pic = el('img'); pic.alt = ''; pic.loading = 'lazy'; pic.src = face(PEOPLE[m.giver]?.pic || Object.values(PEOPLE).find((p) => p.who === m.who && p.pic)?.pic || 'you'); const mid = el('span', 'mid'); mid.append(el('b', '', m.title)); if (job) mid.append(el('small', '', s.jobs[m.id] ? `Level ${s.jobs[m.id]} done` : 'Not tried yet')); else mid.append(level(m.level)); b.append(pic, mid, job ? level(s.jobs[m.id] || 0) : done ? stars(done.stars) : el('small', 'state', open ? (m === s.next ? 'Next' : 'Open') : 'Locked')); b.onclick = () => { this.sel = m; for (const r of box.querySelectorAll('.row')) r.classList.toggle('on', r === b); this.detail(); }; box.append(b); if (m === this.sel) here = b;
    }
    here?.scrollIntoView({ block: 'center' }); this.detail();
  }
  detail() {
    const s = this.s, m = this.sel, box = $('detail'), job = JOBS.includes(m), open = job || s.open(m); box.replaceChildren(); const lv = job ? (this.lv = Math.min(5, this.lvOf === m ? this.lv : (s.jobs[m.id] || 0) + 1)) : m.level; this.lvOf = m; const most = job ? Math.min(5, (s.jobs[m.id] || 0) + 1) : 0, d = job ? { ...m, ...m.make(lv, s) } : m;
    box.append(el('h2', '', m.title), el('p', 'brief', open ? m.brief : 'Finish the mission before this one to open it.')); if (job) { const seg = el('div', 'seg'); for (let i = 1; i <= 5; i++) { const b = el('button', `${i === lv ? 'on' : ''}`, `${i}`); b.type = 'button'; b.disabled = i > most; b.setAttribute('aria-label', `Level ${i}`); b.onclick = () => { this.lv = i; this.detail(); }; seg.append(b); } const r = el('div', 'fact'); r.append(el('span', '', 'Level'), seg); box.append(r); } else { const r = el('div', 'fact'); r.append(el('span', '', 'Level'), level(m.level)); box.append(r); }
    const fact = (a, b) => { const r = el('div', 'fact'); r.append(el('span', '', a), el('b', '', b)); box.append(r); }; fact('Pays', money(d.pay * DIFF[s.diff].pay)); if (open && d.par) fact('Quick', `under ${clock(d.par * DIFF[s.diff].time)}`); if (open && d.bonus) fact('Bonus star', d.bonus.text); if (s.done[m.id]) fact('Your best', clock(s.done[m.id].best));
    const go = el('button', 'go', s.done[m.id] ? 'Play again' : 'Start'), pin = el('button', '', 'Show the way'), row = el('div', 'btns'); go.type = pin.type = 'button'; go.id = 'missiongo'; go.disabled = !open; go.onclick = () => { $('storyscreen').hidden = true; this.onGo?.(); s.begin(m, lv); }; row.append(go); const o = s.offers?.find((q) => q.m === m); if (o && !s.run && this.from !== 'start') { pin.onclick = () => { s.nav.set({ x: o.x, z: o.z, title: o.title, r: 4 }); this.shut(); }; row.append(pin); } box.append(row);
  }
  close() { $('storyscreen').hidden = $('card').hidden = true; }

  // --- Talk
  line(p, words, more) { $('film').hidden = !p; $('hud').classList.toggle('film', !!p); if (!p) return; $('film').classList.toggle('nopic', !p.pic); if (p.pic) $('filmpic').src = face(p.pic); $('filmname').textContent = p.name; $('filmname').style.color = p.colour || '#fff'; $('filmtext').textContent = words; $('skip').hidden = !more; }
  sub(p, words) { $('sub').hidden = !p; if (!p) return; $('subname').textContent = p.name; $('subname').style.color = p.colour || '#ffe0a0'; $('subtext').textContent = words; $('subpic').hidden = !p.pic; if (p.pic) $('subpic').src = face(p.pic); }
  hud() {
    const h = this.s.hud(), g = $('goal'); g.hidden = !h; if (!h) return; text($('goaltext'), h.text); text($('goalcount'), h.count || ''); $('goalcount').hidden = !h.count; const t = $('goaltime'); t.hidden = h.time === null; if (h.time !== null) { text(t, clock(Math.max(0, Math.ceil(h.time)))); t.classList.toggle('hot', h.time < 15); } const b = $('goalbar'); b.hidden = h.bar === undefined; if (h.bar !== undefined) b.firstElementChild.style.width = `${Math.round(h.bar * 100)}%`;
  }

  // --- How it went
  #card(title, kind, parts, buttons) { this.s.pause(true); $('panel').hidden = true; const c = $('cardbox'); c.className = kind; c.replaceChildren(el('h2', '', title), ...parts.filter(Boolean)); const row = el('div', 'btns'); buttons.forEach(([t, fn, id], i) => { const b = el('button', i ? '' : 'go', t); b.type = 'button'; if (id) b.id = id; b.onclick = fn; row.append(b); }); c.append(row); $('card').hidden = false; }
  won(d, o) {
    const s = this.s, row = (on, a, b) => { const r = el('div', `tick${on ? ' on' : ''}`); r.innerHTML = `<svg viewBox="0 0 24 24"><path d="${STAR}"/></svg>`; r.append(el('span', '', a), el('b', '', b || '')); return r; }, next = d.job ? d.level < 5 : s.next && !d.end;
    this.#card(d.end ? 'The end' : 'Mission passed', 'won', [el('p', 'sub', d.job ? `${d.title}, level ${d.level}` : d.title), row(true, 'Finished', clock(o.clock)), d.par ? row(o.fast, `Quick: under ${clock(o.par)}`) : null, d.bonus ? row(o.good, d.bonus.text) : null, el('p', 'pay', `+ ${money(o.pay)}`), d.end ? el('p', 'sub', `Banyan Lane is safe. You have ${s.stars} of ${STORY.length * 3} stars. The side jobs and the whole town are still yours.`) : null], [...(next ? [[d.job ? `Level ${d.level + 1}` : 'Next mission', () => s.after(true), 'cardnext']] : []), ['Free roam', () => s.after(false), 'cardfree']]);
  }
  lost(d, why, save) { this.#card('Mission failed', 'lost', [el('p', 'sub', why)], [...(save ? [['Try again', () => this.s.retry(), 'cardretry']] : []), ['Leave mission', () => this.s.leave(), 'cardleave']]); }
}
