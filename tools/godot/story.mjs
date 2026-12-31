// The story as plain data for the app: every mission's steps, written out once for each way earlier choices can
// change them. node tools/godot/story.mjs  ->  godot/data/story.json
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { EXTRA, PEOPLE2, JOBS2, CHAPTERS2, PICKS2, FLAGS2 } from './extra.mjs'; import { HEISTS2 } from './heists2.mjs'; import { CITY, PEOPLE3, JOBS3, CHAPTERS3, PICKS3, FLAGS3 } from './city.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), tmp = fs.mkdtempSync(path.join(root, 'node_modules/.story-'));
// three.js is only asked for by name in life.js; the missions themselves need nothing from it
for (const f of ['missions.js', 'heists.js', 'life.js']) fs.writeFileSync(path.join(tmp, f.replace('.js', '.mjs')), fs.readFileSync(path.join(root, 'src/story', f), 'utf8').replace(/from '\.\/(\w+)\.js'/g, "from './$1.mjs'"));
const M = await import(path.join(tmp, 'missions.mjs')), H = await import(path.join(tmp, 'heists.mjs')); fs.rmSync(tmp, { recursive: true });
const FLAGS = { ledger: ['press', 'sell'], anita: ['lane', 'bus'], kencha: ['deal', 'war'], vault: ['deed', 'all'], end: ['law', 'sign', 'money'], ...FLAGS2, ...FLAGS3 };
// One person at a time instead of two at once: the first does their part, then the other
const flat = (steps) => steps.flatMap((s) => { if (s.do !== 'both') return [s]; const a = s.first, b = a === 'you' ? 'kavya' : 'you', ride = s.in?.[b], at = s.at?.[b], at0 = s.at?.[a]; return [...(at0 ? [{ do: 'as', who: a, at: at0 }] : []), { ...s[a], law: s.law ?? s[a].law }, { do: 'as', who: b, ...(ride ? { ride } : at ? { at } : {}), note: b === 'kavya' ? 'You are Kavya' : 'You are Arjun' }, { ...s[b], law: s.law ?? s[b].law }]; });
const run = (make, S) => flat(make(S).map((s) => typeof s === 'function' ? s() : s));
function variants(make) {
  const used = new Set(), out = []; let all = [{}];
  for (let round = 0; round < 6; round++) { const before = used.size; all = [{}]; for (const k of used) all = all.flatMap((w) => FLAGS[k].map((v) => ({ ...w, [k]: v }))); for (const w of all) run(make, { flag: (k) => (used.add(k), w[k] ?? FLAGS[k][0]) }); if (used.size === before) break; }
  for (const when of all) { const steps = run(make, { flag: (k) => when[k] ?? FLAGS[k][0] }); out.push({ when, steps }); }
  // a choice that changes nothing here is left out
  for (const k of used) { const g = new Map(); for (const v of out) { const { [k]: _, ...rest } = v.when, id = JSON.stringify(rest); (g.get(id) ?? g.set(id, []).get(id)).push(JSON.stringify(v.steps)); } if ([...g.values()].every((l) => new Set(l).size === 1)) { for (const v of out) delete v.when[k]; } }
  const seen = new Set(); return out.filter((v) => { const id = JSON.stringify(v.when); return seen.has(id) ? false : seen.add(id); });
}
const story = []; for (const m of M.STORY) { story.push(m); for (const e of EXTRA) if (e.after === m.id) story.push(e); } story.push(...CITY.map((m) => ({ ...m, line: 'city' })));
const missions = story.map(({ steps, after, ...m }) => ({ ...m, ways: variants(steps) }));
const jobs = [...M.JOBS, ...JOBS2, ...JOBS3].map((j) => ({ id: j.id, title: j.title, who: j.who, at: j.at, brief: j.brief, gun: j.needGun ? 1 : 0, levels: [1, 2, 3, 4, 5].map((l) => { const d = j.make(l), { steps, ...rest } = d; return { ...rest, ...(j.id === 'fares' || j.id === 'parcels' ? {} : { steps: flat(steps({})) }) }; }) }));
const heists = H.HEISTS.map((h) => {
  const life = { heist: {} }, S = { life, flags: { kencha: 'deal' }, done: { c5m3: 1 }, flag: (k) => ({ kencha: 'deal', anita: 'lane' })[k] }, P = (o) => { life.heist[h.id] = { ...o, prep: { kit: o.way, car: !!o.car } }; }, prep = {};
  for (const way of ['quiet', 'loud']) { P({ way }); const { steps, ...r } = H.prepOf(S, h, 'kit'); prep[way] = { ...r, steps: flat(steps()) }; } P({ way: 'quiet' }); { const { steps, ...r } = H.prepOf(S, h, 'extra'); prep.extra = { ...r, steps: flat(steps()) }; }
  const plans = []; for (const way of ['quiet', 'loud']) for (const eyes of ['none', 'manja', 'zoya']) for (const muscle of ['none', 'basha', 'kencha']) for (const car of [0, 1]) { P({ way, eyes, muscle, inside: 'none', car }); if (h.id === 'h3') life.heist[h.id].prep.car = !!car; const f = H.finaleOf(S, h); plans.push({ when: { way, eyes, muscle, car: String(car) }, at: f.at, might: f.might, hide: f.hide, title: f.title, steps: flat(f.steps()) }); }
  return { ...h, prep, plans };
}).concat(HEISTS2);
const crew = Object.fromEntries(Object.entries(H.CREW).map(([k, c]) => [k, { name: c.name, list: c.list.map(({ need, ...q }) => q) }]));
const people = { ...M.PEOPLE, ...PEOPLE2, ...PEOPLE3 }, data = { people, chapters: [...M.CHAPTERS, ...CHAPTERS2, ...CHAPTERS3], ends: M.ENDS, picks: { ...M.PICKS, ...PICKS2, ...PICKS3 }, missions, jobs, heists, crew }; const text = JSON.stringify(data); fs.writeFileSync(path.join(root, 'godot/data/story.json'), text);
const kinds = {}, keys = {}; const count = (l) => { for (const s of l) { kinds[s.do] = (kinds[s.do] || 0) + 1; for (const k in s) (keys[s.do] ??= new Set()).add(k); } }; for (const m of missions) m.ways.forEach((w) => count(w.steps)); for (const j of jobs) j.levels.forEach((l) => l.steps && count(l.steps)); for (const h of heists) { h.plans.forEach((p) => count(p.steps)); Object.values(h.prep).forEach((p) => count(p.steps)); }
console.log(`${missions.length} missions (${missions.map((m) => m.ways.length).join(' ')}), ${jobs.length} side jobs, ${heists.length} heists, ${(text.length / 1024).toFixed(0)} kB`); if (process.argv[2]) for (const k in keys) console.log(k, kinds[k], [...keys[k]].join(' '));
