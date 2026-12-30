// Things that happen in the street while you are doing nothing in particular.
// They start near you, cost nothing to ignore, and pay if you help.
import { PEOPLE } from './missions.js';
import { GARAGE } from './life.js';
const R = Math.random, pick = (a) => a[Math.floor(R() * a.length)], hyp = Math.hypot;
Object.assign(PEOPLE, { lady: { name: 'Passer-by', who: 7, colour: '#efd58c' }, thief: { name: 'Bag snatcher', who: 5, colour: '#d47a6a' }, driver: { name: 'Driver', who: 3, colour: '#c9d3a0' }, racer: { name: 'Pinky', who: 10, colour: '#ffb3d1' }, lift: { name: 'Passenger', who: 6, colour: '#f2a0a0' }, picked: { name: 'Student', who: 2, colour: '#e9e3d2' }, owner: { name: 'Auto driver', who: 1, colour: '#f2b84b' } });

export const KINDS = {
  // Somebody has a bag that is not theirs
  snatch: (S, p) => ({ title: 'Bag snatcher', pay: 1500, leash: 170, steps: () => [
    { do: 'call', cast: [['lady', [p.x, p.z], { clip: 'hands' }], ['thief', [p.x + 3, p.z + 2]]], lines: [['lady', 'My bag! Stop them, somebody stop them!']] }, { do: 'thief', who: 'thief', text: 'Stop the bag snatcher' }, { do: 'pick', items: [{ at: 'last', label: 'Take bag', t: 0.7, say: 'You have the bag' }], text: 'Pick up the bag' },
    { do: 'go', to: [p.x, p.z], by: 'foot', r: 3.4, text: 'Give the bag back', title: 'The owner' }, { do: 'call', lines: [['lady', pick(['My whole salary was in there. Here, take this, do not argue.', 'You ran after them! Nobody runs any more. Please, for the trouble.'])]] }] }),
  // A car that has had enough
  broken: (S, p) => { const s = S.traffic.slot(p.x, p.z, 45, [S.car, S.foot]), h = [s.x + Math.sin(s.yaw) * 2.7, s.z + Math.cos(s.yaw) * 2.7], kavya = S.life.who === 'kavya'; if (hyp(s.x - p.x, s.z - p.z) > 45) return null; return { title: 'Breakdown', pay: kavya ? 1600 : 900, leash: 150, smoke: h, x: s.x, z: s.z, steps: () => [
    { do: 'call', rides: [{ tag: 'broke', kind: pick(['car', 'sedan', 'auto']), color: pick(['#f1f1ee', '#1d5fa8', '#a9b0b6']), ...s }], cast: [['driver', [s.x - Math.cos(s.yaw) * 2, s.z + Math.sin(s.yaw) * 2]]], lines: [['driver', pick(['Hello! Do you know anything about engines? It was singing and now it is only smoking.', 'Boss, one minute! It just died. I have a wedding at six.'])]] }, { do: 'pick', items: [{ at: h, label: 'Repair', t: kavya ? 2.2 : 4.5, say: 'It runs again' }], text: 'Help with the broken-down car', title: 'Breakdown' },
    { do: 'call', lines: [['driver', kavya ? 'Two minutes! The last mechanic took two days. Keep the change.' : 'You hit it and it started. That is engineering. Take this.']] }] }; },
  // A stranger with a yellow car and a high opinion of it
  race: (S, p) => { const s = S.traffic.slot(p.x, p.z, 45, [S.car, S.foot]); if (hyp(s.x - p.x, s.z - p.z) > 45) return null; const a = S.far(s, 230, 420), b = S.far(a, 230, 420), bet = Math.min(2500, S.heist.cash); if (bet < 500) return null; return { title: 'Street race', pay: bet, lose: bet, leash: 160, x: s.x, z: s.z, calm: true, steps: () => [
    { do: 'call', rides: [{ tag: 'racer', kind: 'sedan', color: '#e7b416', ...s }], cast: [['racer', [s.x - Math.cos(s.yaw) * 2, s.z + Math.sin(s.yaw) * 2]]], lines: [['racer', `You there! ₹${bet.toLocaleString('en-IN')} says you cannot keep up with me.`]] }, { do: 'meet', tag: 'racer', text: 'Want a race? Stop beside the yellow car' },
    { do: 'race', gone: ['racer'], vanish: true, from: [s.x, s.z], gates: [[a.x, a.z], [b.x, b.z]], with: [{ name: 'Pinky', kind: 'sedan', color: '#e7b416', speed: 10.8 }], text: 'Beat Pinky' }, { do: 'call', lines: [['racer', 'The lights were against me. All of them. Here is your money.']] }] }; },
  // Two against one
  bully: (S, p) => ({ title: 'Two against one', pay: 1200, leash: 120, steps: () => [
    { do: 'call', cast: [['picked', [p.x, p.z], { clip: 'hands' }]], lines: [['picked', 'I told you, I do not have any more! Leave me alone!']] }, { do: 'fight', at: [p.x, p.z], foes: [{ n: 2, hp: 58, power: 0.7 }], exact: true, wake: 7, text: 'Two men are robbing somebody', shout: [['thief', 'Keep walking, this is nothing to do with you.']] },
    { do: 'go', to: [p.x, p.z], by: 'foot', r: 5, text: 'See if they are all right', title: 'The student' }, { do: 'call', lines: [['picked', 'You just walked in! Two of them! Please, take this. And teach me the second one.']] }] }),
  // Late for something
  lift: (S, p) => { const to = S.far(p, 320, 700); return { title: 'A lift', pay: Math.round((900 + to.L * 1.6) / 50) * 50, leash: 150, calm: true, steps: () => [
    { do: 'board', who: 'lift', cast: [['lift', [p.x, p.z]]], text: 'Somebody needs a lift. Stop beside them' }, { do: 'call', lines: [['lift', pick(['My interview is in five minutes and my bus is in Mysuru. Go, go!', 'Thank you! My sister is having her baby and she has the house keys.'])]], far: true }, { do: 'go', to: [to.x, to.z], by: 'drive', off: true, r: 14, time: to.L / 8.5 + 20, late: 'Too late. They walked the rest', text: 'Get your passenger there in time', title: 'Destination' }] }; },
  // Somebody has driven off in it
  stolen: (S, p) => { const a = S.far(p, 200, 420), b = S.far(a, 200, 420); return { title: 'Stolen auto', pay: 2200, leash: 260, steps: () => [
    { do: 'call', cast: [['owner', [p.x, p.z], { clip: 'hands' }]], lines: [['owner', 'My auto! They took my auto! It has my lunch in it!']] }, { do: 'chase', from: [p.x, p.z], to: [[a.x, a.z], [b.x, b.z], [p.x, p.z]], kind: 'auto', color: '#ffffff', speed: 9, dmg: 30, text: 'Ram the stolen auto until it stops', title: 'The stolen auto' }, { do: 'fight', at: 'last', foes: [{ n: 1, hp: 55, power: 0.7 }], exact: true, wake: 30, text: 'Deal with the thief' }, { do: 'call', lines: [['owner', 'You stopped it! There are dents, but they are my dents now. Thank you!']] }] }; },
};

export class Events {
  constructor(S) { this.S = S; this.t = 55; this.last = null; this.n = 0; }
  update(dt) {
    const S = this.S; if (S.police.level || S.police.pending || S.locked || S.places.inside || S.heist.loot || S.foot.rag || S.foot.doing) return; if ((this.t -= dt) > 0) return; this.t = 5; const m = S.me; if (Math.abs(m.x) > 700 || m.z > 1180 || m.z < -1500 || hyp(m.x - GARAGE[0], m.z - GARAGE[1]) < 60) return;
    const L = Object.keys(KINDS).filter((k) => k !== this.last && (k !== 'stolen' || !S.foot.active) && (k !== 'race' || !S.foot.active)); this.start(pick(L));
  }
  // Somewhere ahead by the roadside, not on top of the player
  spot() {
    const S = this.S, m = S.me, view = S.foot.active ? S.follow.yaw : m.yaw, far = S.foot.active ? [22, 42] : [45, 85]; for (let i = 0; i < 24; i++) { const a = view + (R() - 0.5) * (1 + i * 0.12), d = far[0] + R() * (far[1] - far[0]), [x, z] = S.nav.nearest(m.x + Math.sin(a) * d, m.z + Math.cos(a) * d), e = hyp(x - m.x, z - m.z); if (e < far[0] * 0.75 || e > far[1] * 1.3) continue; const p = S.stand(x + 1, z + 1, [S.foot], 12); if (!S.world.onRoad(p.x, p.z) && hyp(p.x - x, p.z - z) < 13) return p; } return null;
  }
  start(kind) {
    const S = this.S, p = this.spot(); if (!p) return false; const d = KINDS[kind](S, p); if (!d) return false; this.last = kind; this.n++; const pin = S.nav.pin && !S.nav.pin.quiet ? S.nav.pin : null, steps = d.steps;
    const def = { id: `ev-${kind}`, ev: true, might: 0.5, ...d, steps: () => steps().map((q) => ({ ...q, law: true })) };
    S.run = { def, ev: true, i: -1, clock: 0, diff: S.diff, hurt: 0, low: 100, wanted: 0, rides: new Map(), limit: null, rider: null, hunt: null, save: null, tries: 0, picked: {}, gain: 0, pin, at: { x: d.x ?? p.x, z: d.z ?? p.z }, away: 0 }; S.sound.bell(); S.step(); return true;
  }
  // Left behind: it was not your business
  gone(r, dt) {
    const S = this.S, d = r.def, m = S.me; if (d.smoke && r.i < 2 && R() < dt * 14) S.fx?.smoke(d.smoke[0], S.world.baseAt(...d.smoke) + 1, d.smoke[1], false); const q = r.q, busy = ['race', 'chase'].includes(q?.do) || (q?.do === 'go' && r.rider); if (busy) { r.away = 0; return false; }
    const near = hyp(r.at.x - m.x, r.at.z - m.z) < d.leash; r.away = near ? 0 : r.away + dt; if (r.away > 4) { this.end(); return true; } return false;
  }
  won(d) { const S = this.S, n = Math.round(d.pay * S.D.pay / 50) * 50; S.heist.cash += n; S.heist.save(); S.sound.till(); S.say(`${d.title}: + ₹${n.toLocaleString('en-IN')}`); this.end(); }
  lost(d, why) { const S = this.S; if (d.lose && S.run?.q?.do === 'race') { S.heist.cash = Math.max(0, S.heist.cash - d.lose); S.heist.save(); why += `. You owe ₹${d.lose.toLocaleString('en-IN')}`; } if (why) S.say(why); this.end(); }
  // Everybody goes about their day again
  end() {
    const S = this.S, r = S.run; if (!r?.ev) return; S.run = null; S.count = 0; for (const w of S.actors.values()) { w.clip = 'idle'; w.foe = false; S.walkers.release(w); } S.actors.clear(); for (const w of S.foes) { w.foe = false; w.actor = false; if (!w.rag && !w.beaten) S.walkers.scatter(w, 8); } S.foes = [];
    for (const b of new Set([...S.traffic.moving, ...S.traffic.own])) if (b.tag) { b.tag = undefined; if (S.traffic.moving.includes(b)) { if (hyp(b.x - S.me.x, b.z - S.me.z) > 70) S.traffic.drop(b); else { S.traffic.abandon(b); b.driven = false; } } else b.driven = false; } if (S.car.tag) S.car.tag = undefined;
    S.spots = []; S.goal = null; S.police.patience = 1; S.nav.set(r.pin); this.t = 80 + R() * 80;
  }
}
