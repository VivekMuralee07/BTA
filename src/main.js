import * as THREE from 'three';
import { registerSW } from 'virtual:pwa-register';
import { Graphics } from './graphics.js';
import { Input } from './input.js';
import { Car } from './vehicle.js';
import { SPEC } from './world/models.js';
import { Police } from './police.js';
import { Sound } from './audio.js';
import { Atlas, ICON, Minimap } from './minimap.js';
import { MapScreen, far } from './mapscreen.js';
import { Nav } from './nav.js';
import { AREAS } from './areas.js';
import { Contacts } from './contact.js';
import { Traffic } from './traffic.js';
import { Particles } from './damage.js';
import { MOVES } from './fight.js';
import { loadPeople, Crowd } from './world/people.js';
import { Walkers } from './walkers.js';
import { OnFoot } from './onfoot.js';
import { FollowCamera } from './camera.js';
import { createCity, prune } from './world/city.js';
import { planLand } from './world/plan.js';
import { buildLand } from './world/land.js';
import { clearSite } from './world/venues.js';
import { Places } from './places.js';
import { Heist, rupees } from './heist.js';
import { Story } from './story/engine.js';
import { loadTrees } from './world/trees.js';
import { loadTextures, makeMaterials } from './world/materials.js';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
$('build').textContent = __BUILD__;

let playing = false;

// Updates: reload at once on the start screen, otherwise offer a button.
const applyUpdate = registerSW({
  onNeedRefresh() {
    if (!playing) applyUpdate(true);
    else { $('update').hidden = false; $('update').onclick = () => applyUpdate(true); }
  },
});

boot().catch((err) => {
  console.error(err);
  $('msg').textContent = `The game could not start: ${err.message}. Update Chrome, then reload.`;
  $('play').hidden = true;
});

async function boot() {
  const progress = (p) => { $('play').textContent = `Loading ${Math.round(p * 100)}%`; };
  progress(0);
  const [, textures, people, info, map] = await Promise.all([loadTrees(), loadTextures((p) => progress(p * 0.5)), loadPeople(() => {}), fetch('map/names.json').then((r) => r.json()), fetch('map/indiranagar.json').then((r) => { if (!r.ok) throw new Error('the map did not load'); return r.json(); })]);
  const gfx = new Graphics($('view'), textures);
  const mats = makeMaterials(textures);
  const plan = planLand(map); prune(map, plan.clear); clearSite(map); await new Promise((r) => setTimeout(r));
  const world = await createCity(map, mats, (p) => progress(0.5 + p * 0.45)); world.roads = [...map.roads, ...plan.roads]; world.walks = [...map.walks, ...plan.walks]; buildLand(world, plan, map, mats, textures);
  gfx.lamps(map.poles.flatMap(([, ...run]) => run.map(([x, z, yaw]) => [x / 100 + Math.sin(yaw) * 1.95, 6.9, z / 100 + Math.cos(yaw) * 1.95])));
  const input = new Input(), car = new Car(world, mats), follow = new FollowCamera(world), sound = new Sound();
  gfx.scene.add(world.group, car.mesh.root); car.scene = gfx.scene; car.player = true;
  const fx = new Particles(gfx.scene), traffic = new Traffic(world, mats, gfx.scene, fx), crowd = new Crowd(gfx.scene, people), walkers = new Walkers(world, crowd, traffic.signals), foot = new OnFoot(world, crowd);
  const police = new Police(traffic, walkers, world, car, foot), contacts = new Contacts(gfx.scene, mats.contact); walkers.foot = foot;
  const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };
  const say = (text, hot = false) => { const el = $('say'); el.textContent = text; el.classList.add('on'); el.classList.toggle('hot', hot); clearTimeout(say.t); say.t = setTimeout(() => el.classList.remove('on'), hot ? 3800 : 2600); };

  const atlas = new Atlas(map, plan, world, info, AREAS), map2 = new Minimap($('map'), atlas), nav = new Nav(world, traffic, gfx.scene, atlas.names, map.narrow); for (const p of AREAS) p.go ??= nav.nearest(p.x, p.z);

  const places = new Places(world, gfx.scene, foot, walkers, sound, say, mats), heist = places.heist = new Heist(world, gfx.scene, foot, walkers, police, sound, say, store); heist.other = () => places.darts; police.rooms = places.venues; crowd.room = (x, z) => places.venues.room(x, z);

  const setQuality = (q) => {
    gfx.setQuality(q, follow.cam); $('quality').textContent = `Graphics: ${{ low: 'Low', high: 'High', ultra: 'Ultra' }[gfx.quality]}`;
    walkers.target = gfx.preset.people; walkers.range = Math.min(gfx.quality === 'ultra' ? 150 : 120, gfx.preset.near + 10); traffic.target = gfx.preset.traffic; traffic.range = gfx.preset.far * 0.8; store.set('quality', gfx.quality); places.low = gfx.quality === 'low'; if (gfx.rich) crowd.sharpen();
  };
  setQuality(store.get('quality') || 'high');
  const fullscreen = async () => {
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { /* not supported here; the rotate message covers it */ }
  };

  // --- Getting in and out, and taking what is not yours ---------------------------
  let leaving = false, over = 0; const IDLE = { steer: 0, gas: 0, brake: 0, hand: 1 }, STOP = { steer: 0, gas: 0, brake: 1, hand: 1 };
  const mode = () => { input.walking = foot.active; input.left.end(); input.right.end(); $('hud').classList.toggle('walking', foot.active); };
  const outside = () => { // driver's side first: on the right in India
    const s = Math.sin(car.yaw), c = Math.cos(car.yaw), w = car.spec.hw + 0.5, l = car.spec.hl + 0.6, spots = [[-c * w, s * w], [c * w, -s * w], [-s * l, -c * l], [s * l, c * l]].map(([x, z]) => [car.x + x, car.z + z]);
    return spots.find(([x, z]) => { let ok = true; world.collision.circle(x, z, 0.3, () => { ok = false; }); return ok && !traffic.moving.some((v) => Math.hypot(v.x - x, v.z - z) < v.spec.hw + 0.7); }) || spots[0];
  };
  const getOut = () => { leaving = false; const [x, z] = outside(), from = new THREE.Vector3(car.x, 0, car.z); car.vx = car.vz = car.yawRate = 0; foot.start(x, z, car.yaw); follow.glide(from, new THREE.Vector3(x, 0, z)); sound.door(); mode(); };
  const NAME = { car: 'car', sedan: 'car', suv: 'SUV', auto: 'auto', bike: 'scooter', moto: 'bike', bus: 'bus', police: 'police car' };
  const reach = (b) => { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = foot.x - b.x, dz = foot.z - b.z, f = Math.max(0, Math.abs(dx * s + dz * c) - b.spec.hl * 0.7), l = Math.max(0, Math.abs(dx * c - dz * s) - b.spec.hw); return Math.hypot(f, l); };
  const option = () => { // what the door button would do now
    if (!foot.active || foot.rag || foot.busy) return null; let best = reach(car) < 1.5 ? { b: car, d: reach(car) - 0.4, own: true } : null;
    for (const b of traffic.parkedNear(foot.x, foot.z)) { if (!NAME[b.kind] || b.dmg >= 85 || b.foe) continue; const d = reach(b) - (b.driven ? 0.3 : 0); if (d < 1.5 && d < (best?.d ?? 9)) best = { b, d, own: b.driven }; }
    for (const b of traffic.moving) { if (!NAME[b.kind] || b.plan || b.fall || b.dmg >= 85 || Math.hypot(b.vx, b.vz) > (b.mode === 'hunt' ? 1.5 : 5) || Math.hypot(b.x - foot.x, b.z - foot.z) > 8) continue; const d = reach(b); if (d < 1.6 && d < (best?.d ?? 9)) best = { b, d, own: false, driver: !(b.mode === 'hunt' && b.officer) }; } return best;
  };
  let story = null; const sitIn = () => { const from = new THREE.Vector3(foot.x, 0, foot.z); foot.stop(); car.fallen = 0; follow.glide(from, new THREE.Vector3(car.x, 0, car.z)); sound.door(); mode(); };
  const swap = (b) => { const old = car.leave(); traffic.take(b); car.takeOver(b); traffic.adopt(old); sitIn(); };
  const locked = (b) => story?.life.who !== 'kavya' && b.kind !== 'bike' && !b.open && Math.abs(Math.floor(b.x * 7 + b.z * 13)) % 8 === 0;
  // Somebody is at the wheel: hold on to the vehicle, pull them out, take their place
  const hijack = (b, driver) => {
    const two = b.spec.two || b.kind === 'auto', end = two ? 0.8 : b.kind === 'bus' ? 2 : 1.35, s = Math.sin(b.yaw), c = Math.cos(b.yaw); foot.act = null; b.grab = 3; sound.door();
    foot.busy = { t: 0, end, yaw: Math.atan2(b.x - foot.x, b.z - foot.z), hold: b, then: () => {
      if (!traffic.moving.includes(b) || reach(b) > 2.6) { say('It got away'); return; } const side = (dx, back) => [b.x - c * (b.spec.hw + 0.45) * dx - s * back, b.z + s * (b.spec.hw + 0.45) * dx - c * back], right = Math.sign(-(foot.x - b.x) * c + (foot.z - b.z) * s) || 1, r = b.rider;
      if (driver) { const [x, z] = side(right, -0.4), police_ = b.kind === 'police'; walkers.eject(b, x, z, [-c * right * 1.7, 0.6, s * right * 1.7], Math.random() < 0.55, police_ ? 5 : r?.[0], r?.[2]); if (r?.[1] || (!b.spec.two && Math.random() < 0.3)) { const [u, v] = side(-right, 0.5); walkers.eject(b, u, v, null, false, r?.[1] || undefined); } if (b.kind === 'bus') for (let i = 0; i < 4; i++) { const [u, v] = side(1, -1 + i * 1.1); walkers.eject(b, u, v, null, false); } }
      sound.blow(0.6); swap(b); police.crime(b.kind === 'police' ? 'patrol' : 'theft', car.x, car.z); if (police.owner) police.owner = 6; say(`You took the ${NAME[b.kind]}`);
    } };
  };
  const door = () => {
    if (!playing || over || story?.locked) return; if (!foot.active) { if (Math.abs(car.speed) < 1) getOut(); else leaving = !leaving; return; }
    const o = option(), u = places.option(); if (u && (!o || foot.doing || u.d < o.d)) return places.use(u, aim() ?? foot.yaw); if (!o) { if (!foot.rag) say('Stand next to a vehicle to get in'); return; }
    if (o.b === car) return sitIn(); if (o.own) return swap(o.b); if (traffic.moving.includes(o.b)) return hijack(o.b, o.driver); if (o.b.open) { swap(o.b); police.crime(o.b.kind === 'police' ? 'patrol' : 'theft', car.x, car.z); return; } if (locked(o.b)) { say('This one is locked tight. Try another'); sound.door(); return; }
    const { b } = o, two = b.spec.two || b.kind === 'auto'; foot.act = null; sound.door(); if (!two) { setTimeout(() => foot.busy && sound.glass(), 700); }
    foot.busy = { t: 0, end: (two ? 1.2 : 1.9) * (story?.life.me.quick ?? 1), yaw: Math.atan2(b.x - foot.x, b.z - foot.z), then: () => { if (b.mode !== 'parked' && b.mode !== 'rest') return; if (!two) sound.alarm(); swap(b); police.crime('theft', car.x, car.z); say(`You took the ${NAME[b.kind]}`); } };
  };
  $('door').onclick = door; const aim = () => (Math.hypot(input.moveX, input.moveY) > 0.3 ? follow.yaw + Math.atan2(-input.moveX, -input.moveY) : undefined), close = () => walkers.list.filter((w) => !w.safe && Math.abs(w.x - foot.x) < 4 && Math.abs(w.z - foot.z) < 4);
  const hit = (heavy = false) => { if (playing && foot.active && !over && !story?.locked) foot.attack(close(), aim(), heavy === true, solids()); };
  // Tap to punch, hold for a heavy blow. Block: hold; with the stick pushed it is a quick step aside.
  let held = 0; const press = (e) => { try { $('hit').setPointerCapture(e.pointerId); } catch { /* made by a test */ } clearTimeout(held); held = setTimeout(() => { held = 0; hit(true); buzz(12); }, 230); }, lift = () => { if (held) { clearTimeout(held); held = 0; hit(); } };
  $('hit').addEventListener('pointerdown', press); $('hit').addEventListener('pointerup', lift); $('hit').addEventListener('pointercancel', () => { clearTimeout(held); held = 0; });
  const block = (on) => { if (!foot.active) return; if (on && aim() !== undefined && Math.hypot(input.moveX, input.moveY) > 0.6) foot.dodge(aim()); foot.block(on); $('block').classList.toggle('on', on); };
  $('block').addEventListener('pointerdown', (e) => { try { $('block').setPointerCapture(e.pointerId); } catch { /* made by a test */ } block(true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('block').addEventListener(t, () => block(false));
  addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'KeyE') door(); if (e.code === 'KeyF') hit(); if (e.code === 'KeyG') hit(true); if (e.code === 'KeyQ') block(true); }); addEventListener('keyup', (e) => { if (e.code === 'KeyQ') block(false); });

  // --- What happens when things collide -------------------------------------------
  car.onCrash = (x, z, dv) => {
    fx.crash(x, 0.6 + car.y, z, dv); sound.crash(dv); follow.shake = Math.min(0.5, dv * 0.035); buzz(Math.min(220, dv * 18));
    if (car.spec.two && dv > 5 && !foot.active) { const v = [car.vx * 0.4 + Math.sin(car.yaw) * dv * 0.7, 2 + dv * 0.12, car.vz * 0.4 + Math.cos(car.yaw) * dv * 0.7]; leaving = false; car.fallen = 1; foot.start(car.x, car.z, car.yaw); foot.clip = 'ride'; foot.hp -= dv * 3; foot.calm = 0; foot.hurl(v, 0.5); follow.glide(new THREE.Vector3(), new THREE.Vector3()); mode(); say('You came off'); }
  };
  const crash = fx.crash.bind(fx); fx.crash = (x, y, z, dv) => { crash(x, y, z, dv); const p = foot.active ? foot : car, d = Math.hypot(x - p.x, z - p.z); if (d > 3 && d < 60) sound.crash(dv / (1 + d / 12)); };
  car.onDust = (kind, v, dt) => { if (Math.random() < dt * (6 + v)) fx.dust(car.x - Math.sin(car.yaw) * car.drive.base * 0.6 + (Math.random() - 0.5) * 1.6, car.y, car.z - Math.cos(car.yaw) * car.drive.base * 0.6 + (Math.random() - 0.5) * 1.6, v, kind === 1); };
  car.onSplash = (deep, dt) => { const v = Math.abs(car.speed); if (Math.random() < dt * 25) fx.splash(car.x + Math.sin(car.yaw) * car.spec.hl, world.sea + 0.1, car.z + Math.cos(car.yaw) * car.spec.hl, v, 5); };
  car.onLand = (v) => { if (v > 2.5) { sound.crash(v * 0.35); follow.shake = Math.min(0.3, v * 0.03); buzz(Math.min(120, v * 10)); } };
  foot.onSwing = () => sound.swing();
  foot.onLand = (w, dmg, dx, dz, push, name) => { const cop = w.cop, was = w.hp, how = walkers.hurt(w, dmg, dx, dz, push, name, foot), big = MOVES[name].heavy; if (how === 'block') sound.guard(); else sound.blow(big ? 1 : 0.8); still = how === 'block' ? 0.02 : big || how === 'fall' ? 0.075 : 0.04; follow.shake = big ? 0.12 : 0.05; buzz(big ? 45 : 22); if (was > 0 && w.hp <= 0) { sound.fall(); say(cop ? 'Officer down' : 'Knocked out'); } if (!w.foe) police.crime(cop ? 'officer' : 'fight', foot.x, foot.z); };
  // Fists on metal: it dents, and whoever is inside has something to say about it
  foot.onBang = ({ b, x, z, nx, nz }, name) => {
    const heavy = !!MOVES[name].heavy; sound.guard(); sound.crash(heavy ? 3.2 : 1.8); follow.shake = heavy ? 0.12 : 0.05; buzz(heavy ? 45 : 22); still = 0.03; if (b === car) { car.onHit(x, z, nx, nz, heavy ? 2.2 : 1.4); return; }
    const moving = b.mode === 'drive', off = traffic.punch(b, x, z, nx, nz, heavy); if (off) { police.crime('fight', foot.x, foot.z); return; } police.crime(b.kind === 'police' ? 'officer' : 'bang', foot.x, foot.z); if (!moving) { if (b.mode === 'parked' && !b.spec.two && Math.random() < 0.3) sound.alarm(5); return; }
    b.banged = (b.banged || 0) + (heavy ? 2 : 1); b.temper = Math.min(1.7, (b.temper || 1) * 1.15); sound.horn?.(b.kind, 0.12, 0); if (b.banged < 3 || b.kind === 'bus' || b.kind === 'police') return;
    const r = b.rider, s = Math.sin(b.yaw), c = Math.cos(b.yaw), brave = Math.random() < 0.65; traffic.abandon(b); walkers.eject(b, b.x - c * (b.spec.hw + 0.5) + s * 0.3, b.z + s * (b.spec.hw + 0.5) + c * 0.3, null, brave, r?.[0], r?.[2]); sound.door(); say(brave ? 'The driver gets out, and is not happy' : 'The driver runs off and leaves it open');
  };
  foot.onHurt = (dmg) => { sound.blow(0.9); follow.shake = 0.14; buzz(70); $('hud').animate?.([{ boxShadow: 'inset 0 0 90px #ff2a18c0' }, { boxShadow: 'inset 0 0 90px #ff2a1800' }], 380); };
  foot.onHit = (v, b) => { follow.shake = 0.3; sound.blow(1); sound.fall(); buzz(120); say(b ? 'You were hit by a vehicle' : 'That was a long way down'); };
  foot.onGuard = (sharp) => { sound.guard(sharp); follow.shake = 0.05; buzz(sharp ? 40 : 15); if (sharp) say('Well blocked. Hit back now'); }; foot.onTired = () => say('Out of breath');
  walkers.onKnock = (w, v, s) => { if (Math.hypot(w.x - car.x, w.z - car.z) < 60) sound.fall(); if (v === car && !foot.active) { say(w.animal ? 'You hit an animal' : 'You hit someone'); if (!w.animal && s > 3) !w.foe && police.crime('run', w.x, w.z); } };
  traffic.onSpill = (b) => { const [who, , tint] = b.rider || [1, 0, undefined]; walkers.spill(who, b, tint); };
  police.say = (t, hot) => { say(t, hot); if (hot) sound.bell(); }; police.onEscape = () => sound.bell();

  // Out cold, or caught: the screen goes dark and the day starts again nearby
  const end = (text) => {
    if (over) return; story?.dropEvent(); if (story?.run) { story.fail(text.replace(' The police let you off with a warning.', '')); return; } over = 1; $('fade').firstElementChild.textContent = text; $('fade').classList.add('on'); input.release();
    const gone = heist.lose(); if (gone) $('fade').firstElementChild.textContent += ` You lost the ${rupees(gone)} you were carrying.`;
    setTimeout(() => { restart(); story?.life.wake(); $('fade').classList.remove('on'); over = 0; }, 3000);
  };
  const restart = () => {
    police.clear(); const parked = traffic.own.find((b) => b.mine === car.first); if (parked) traffic.take(parked); if (car.mesh !== car.first) gfx.scene.remove(car.mesh.root);
    leaving = false; foot.stop(); foot.hp = 100; foot.calm = 9; car.fallen = 0; car.reset(); story?.life.mount(); follow.shift.set(0, 0, 0); follow.snap = true; mode();
    for (const v of [...traffic.moving]) if (Math.hypot(v.x - car.x, v.z - car.z) < 9) traffic.drop(v); walkers.list = walkers.list.filter((w) => { if (w.mode === 'fight' || w.mode === 'flee') { w.rag?.end(); return false; } return true; });
  };
  police.onBusted = () => end('You were arrested. The police let you off with a warning.');

  walkers.populate(car); traffic.populate(car);
  const pause = (on) => { $('panel').hidden = !on; $('tales').hidden = !!story?.mission; $('giveup').hidden = $('again').hidden = !story?.mission; $('reset').hidden = !!story?.mission; playing = !on; input.release(); sound.pause(on); };
  // --- The story ------------------------------------------------------------------
  const fadeTo = (title, sub, then, quick = false) => { over = 1; story.busy = true; const f = $('fade'); f.firstElementChild.textContent = title; f.lastElementChild.textContent = sub; f.classList.add('on'); input.release(); setTimeout(() => { try { then(); } finally { setTimeout(() => { f.classList.remove('on'); over = 0; story.busy = false; f.lastElementChild.textContent = ''; }, quick ? 650 : 1300); } }, quick ? 420 : 750); };
  const here = () => (foot.active ? { x: foot.x, z: foot.z, yaw: foot.yaw, v: foot.v, foot: true } : { x: car.x, z: car.z, yaw: car.yaw, v: car.speed, foot: false });
  story = new Story({ fx, crowd, world, gfx, car, foot, traffic, walkers, police, heist, places, nav, atlas, sound, follow, input, store, say, buzz, here, mode, restart, outside, getOut, swap, sit: sitIn, fade: fadeTo, pause: (on) => pause(on) });
  const ready = () => { playing = true; $('start').hidden = true; $('hud').hidden = false; fullscreen(); sound.start(); };
  $('tostory').hidden = false; $('tostory').onclick = () => { ready(); story.life.wake(); story.ui.show('world'); }; $('tales').onclick = () => { if (!story.mission) story.ui.show('world'); }; $('giveup').onclick = () => story.leave(); $('again').onclick = () => story.retry();
  $('play').textContent = 'Free roam'; $('play').disabled = false;
  $('play').onclick = () => { ready(); story.life.wake(); };
  $('menu').onclick = () => pause(true); $('resume').onclick = () => pause(false);
  $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : fullscreen());
  $('quality').onclick = () => setQuality({ low: 'high', high: 'ultra', ultra: 'low' }[gfx.quality]);
  const W = gfx.weather, HOURS = ['auto', 'day', 'evening', 'night'], SKIES = ['auto', 'clear', 'rain'], NAMES = { auto: 'changes by itself', day: 'day', evening: 'evening', night: 'night', clear: 'clear', rain: 'rain' }, after = (l, x) => l[(l.indexOf(x) + 1) % l.length];
  const hours = (h, sky, sharp) => { W.set(h, sky, sharp); $('hour').textContent = `Time: ${NAMES[W.time]}`; $('sky').textContent = `Weather: ${NAMES[W.sky]}`; store.set('hour', W.time); store.set('sky', W.sky); };
  hours(HOURS.includes(store.get('hour')) ? store.get('hour') : 'auto', SKIES.includes(store.get('sky')) ? store.get('sky') : 'auto', true);
  $('hour').onclick = () => hours(after(HOURS, W.time), null, true); $('sky').onclick = () => hours(null, after(SKIES, W.sky), true); W.onThunder = (late) => setTimeout(() => sound.thunder(), late * 1000);
  // The map: tap the small one to open it. Nothing moves while it is open
  const big = new MapScreen(atlas, nav, here, { deep: (x, z) => world.waterAt(x, z) > 0.6, marks: () => [...(foot.active ? [[car.x, car.z, '#22a35a']] : []), ...(story.run ? story.dots() : [])], open: (on) => { if (on) { $('panel').hidden = true; playing = false; input.release(); sound.pause(true); } else pause(false); }, start: () => buzz(15), change: () => {} });
  $('mapopen').onclick = $('chart').onclick = () => { if (!over) big.show(true); }; addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && $('start').hidden) big.show(!big.open); }); nav.onArrive = (p) => { if (p.quiet) return; say(`You have arrived: ${p.title}`); sound.bell(); buzz(60); };
  const travel = (p) => { restart(); foot.start(...p.go, Math.atan2(p.at[0] - p.go[0], p.at[1] - p.go[1])); follow.snap = true; mode(); say(p.title); };
  $('sound').onclick = () => { $('sound').textContent = sound.toggle() ? 'Sound on' : 'Sound off'; };
  $('reset').onclick = () => { story.dropEvent(); restart(); story.life.wake(); pause(false); };
  addEventListener('resize', () => { gfx.resize(follow.cam); if (big.open) { big.resize(); big.draw(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) input.release(); if (playing) sound.pause(document.hidden); });
  $('view').addEventListener('webglcontextlost', () => location.reload());

  const STEP = 1 / 120, focus = new THREE.Vector3(), eye = new THREE.Vector3(), speedEl = $('speed').querySelector('b'), gearEl = $('speed').querySelector('em');
  let last = performance.now(), acc = 0, still = 0, frames = 0, since = last, hud = 0, slow = 0;
  const solids = () => [car, ...traffic.moving, ...traffic.parkedNear(foot.x, foot.z)], text = (el, v) => { if (el.textContent !== v) el.textContent = v; }, bar = (el, v) => { const w = `${Math.max(0, Math.ceil(v))}%`; if (el.style.width !== w) { el.style.width = w; el.style.background = v > 60 ? '' : v > 30 ? 'var(--sun)' : 'var(--bad)'; } };

  const simulate = (dt) => {
    if (still > 0) { still -= dt; dt *= 0.12; } // the instant a blow lands
    input.update(dt); const people = foot.active ? close() : [], bodies = { at: foot.active ? foot : car, list: [car, ...(foot.active && !foot.rag ? [foot] : []), ...walkers.list.filter((w) => !w.rag && Math.abs(w.x - places.ball.x) + Math.abs(w.z - places.ball.z) < 5)] };
    for (acc += dt; acc >= STEP; acc -= STEP) {
      if (leaving && Math.abs(car.speed) < 0.6) getOut(); if (!foot.active && !over && car.depth > 0.9 && car.wet > 0.4) { getOut(); foot.y = Math.max(foot.y, world.sea - 1.2); say('The engine is flooded. Get back to the beach'); }
      const lock = over || story.locked; car.step(foot.active ? IDLE : leaving || lock ? STOP : input, STEP); traffic.foot = foot.active ? foot : null; traffic.walkers = walkers.onRoad; traffic.step(car, STEP, foot.active ? foot : car);
      places.step(STEP, bodies); if (foot.active) foot.step(lock ? 0 : input.moveX, lock ? 0 : input.moveY, input.run, follow.yaw, solids(), STEP, people);
    }
    const p = foot.active ? foot : car, view = foot.active ? follow.yaw : car.yaw; walkers.step(dt, { x: p.x, z: p.z, yaw: view }, [car, ...traffic.moving]); if (!over && !story.film) police.step(dt, view); if (!over) story.update(dt); if (!over) nav.update(dt, here(), foot.active);
    if (foot.busy?.hold) foot.busy.hold.grab = 0.6;
    if (foot.active && foot.hp <= 0 && !over && (slow += dt) > 1.6) { slow = 0; end('You were knocked out and taken to hospital.'); }
  };

  // With the garage or the wardrobe open, the picture moves over to make room, and leaves in front of the car are cut away
  let moved = false; const aside = (on) => { const c = follow.cam; c.near = on === 'car' ? Math.max(0.3, follow.dist - 2.7) : 0.3; if (on) c.setViewOffset(innerWidth, innerHeight, innerWidth * 0.27, 0, innerWidth, innerHeight); else if (moved) c.clearViewOffset(); moved = on; };
  // Lamps of every vehicle: two in front, two behind, and the pool of light ahead of it
  const LAMP = { auto: [0.42, 0.72, 1.25, 1.25, 1], bike: [0, 0.85, 0.75, 0.85, 1], moto: [0, 0.9, 0.9, 0.95, 1], car: [0.62, 0.66, 1.85, 1.85], sedan: [0.66, 0.68, 2.1, 2.15], suv: [0.7, 0.85, 2.1, 2.1], police: [0.7, 0.85, 2.1, 2.1], bus: [0.95, 0.95, 4.6, 4.7] };
  const lights = (shut) => {
    const G = gfx.glows, k = shut ? 0 : W.lamp || 0, cam = follow.cam; mats.night(k); G.begin(k); if (k > 0.02) {
      const one = (kind, x, y, z, yaw, mine, brake, dead) => { const [w, h, f, r] = LAMP[kind] || LAMP.car, hl = SPEC[kind]?.hl ?? 2, s = Math.sin(yaw), c = Math.cos(yaw), F = Math.min(f, hl) + 0.06, R = Math.min(r, hl) + 0.06, facing = (cam.position.x - x) * s + (cam.position.z - z) * c, near = Math.hypot(cam.position.x - x, cam.position.z - z);
        for (const q of w ? [-w, w] : [0]) { if (facing > 0 && !dead) G.put(x + s * F + c * q, y + h, z + c * F - s * q, 3, 2.7, 2.2, w ? 1.1 : 0.9); if (facing < 0) G.put(x - s * R + c * q, y + h + 0.12, z - c * R - s * q, brake ? 2.4 : 0.8, 0.05, 0.03, brake ? 0.7 : 0.42); }
        if (!mine && !dead && near < 130) G.beam(x + s * hl, y, z + c * hl, yaw, w ? 4.6 : 3, w ? 14 : 10); };
      for (const v of traffic.moving) if (!v.fall && v.rx !== undefined && v.mode !== 'rest' && v.dmg < 95) one(v.kind, v.rx, v.y || 0, v.rz, v.ryaw ?? v.yaw, false, v.brake);
      if (!car.fallen) { const m = car.mesh.root; one(car.kind, m.position.x, m.position.y, m.position.z, m.rotation.y, true, car.braking, car.mesh.lamps.lampHead.value === 0); }
      for (const h of traffic.signals.glow()) G.put(...h);
    }
    G.end(gfx.renderer.domElement.height, cam.fov, gfx.scene.fog.far, W.wetness);
    const r = car.mesh.root, y = r.rotation.y, on = k > 0.02 && !foot.active && car.mesh.lamps.lampHead.value !== 0; mats.beam(r.position.x + Math.sin(y) * car.spec.hl, r.position.y + 0.75, r.position.z + Math.cos(y) * car.spec.hl, Math.sin(y), Math.cos(y), on ? 4.6 * k : 0); if (car.mesh.lamps.lampHead.value) car.mesh.lamps.lampHead.value = 0.35 + 1.1 * (foot.active ? 0 : k);
    const hall = places.inside; mats.room(hall?.at, hall ? W.lamp : 0, hall?.head ? Math.max(hall.head.info.w * 2, hall.head.info.d) + 1 : 10);
  };
  const frame = (now) => {
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; if (big.open) { big.step(dt); return; } if (playing && innerWidth > innerHeight) simulate(dt);
    const a = acc / STEP; car.render(a); focus.copy(car.mesh.root.position); const smoke = [focus.x + Math.sin(car.yaw) * 1.4, focus.z + Math.cos(car.yaw) * 1.4];
    crowd.begin(dt);
    if (foot.active) { foot.render(a, dt); focus.set(foot.rx, foot.y, foot.rz); eye.set(foot.rx, foot.y, foot.rz); const foe = foot.rag ? null : walkers.list.reduce((p, w) => { const d = Math.hypot(w.x - foot.x, w.z - foot.z); return !w.rag && (w.mode === 'fight' || w.angry > 0) && d < (p?.d ?? 4) ? { d, x: w.x, z: w.z } : p; }, null); if (!story.shoot(follow.cam, dt)) follow.walk(eye, foot.yaw, foot.v, input.lookX, dt, foot.act || foot.rag || foot.clip === 'guard', foe, foot.lv || 0); }
    else { eye.copy(focus); eye.y += car.heave; if (story.ui.look === 'car') { follow.idle = 0; follow.orbit += dt * 0.32; } follow.update(eye, car.mesh.root.rotation.y, car.speed, input.lookX, dt, car.kind === 'bus' ? 1 : 0); if (car.spec.two || car.kind === 'auto') { const [clip, up, back] = car.kind === 'auto' ? ['drive', 0.2, 0.3] : car.kind === 'moto' ? ['ride', 0.24, -0.18] : ['ride', 0.2, -0.24], y = car.mesh.root.rotation.y, lean = car.mesh.body.rotation.z; crowd.draw(foot.who, clip, 0, focus.x + Math.sin(y) * back - Math.cos(y) * lean * 0.35 * -1, up + focus.y + car.heave, focus.z + Math.cos(y) * back - Math.sin(y) * lean * 0.35, y, 0, 0.97, undefined, null, lean); } }
    places.update(dt, focus, playing); heist.update(dt, playing); input.lookX = 0; traffic.render(a, dt); walkers.render(focus, traffic.moving); crowd.end(); police.render(); story.marks.render(story.film ? [] : story.spots, focus);
    contacts.begin(); if (!car.fallen) { const m = car.mesh.root; if (car.air < 0.05) contacts.put(m.position.x, m.position.y + Math.max(0, ...car.wheelY), m.position.z, m.rotation.y, car.spec.hw * 2.7, car.spec.hl * 2.35, m.rotation.x, m.rotation.z); }
    for (const v of traffic.moving) if ((v.far ?? 0) < 110 && !v.fall) contacts.put(v.rx, v.y || 0, v.rz, v.ryaw, v.spec.hw * 2.7, v.spec.hl * 2.35, v.lie?.pitch, v.lie?.roll); for (const b of traffic.own) if (b.mode === 'rest' && !b.fall) contacts.put(b.x, world.heightAt(b.x, b.z), b.z, b.yaw, b.spec.hw * 2.7, b.spec.hl * 2.35);
    for (const w of walkers.list) if (!w.rag) contacts.put(w.x, w.y, w.z, w.yaw, w.animal ? 0.8 : 0.75, w.animal ? 1.5 : 0.75); if (foot.active && !foot.rag) contacts.put(foot.rx, foot.y, foot.rz, 0, 0.8, 0.8); contacts.end();
    if (car.health < 45 && Math.random() < dt * (car.health > 0 ? 9 : 16)) fx.smoke(smoke[0], 1 + focus.y, smoke[1], car.health < 20);
    fx.mat.uniforms.scale.value = gfx.renderer.domElement.height / (2 * Math.tan(follow.cam.fov * Math.PI / 360)); fx.update(dt);
    const shut = places.inside; world.cull(focus.x, focus.z, shut ? 75 : gfx.preset.far, shut ? 45 : gfx.preset.near, focus.y); gfx.air(world.open(focus.x, focus.z), focus.y); mats.time.value = (now / 1000) % 3600; lights(!!shut); if (playing) W.step(dt); world.slick = W.wetness; aside(story.ui.look); gfx.render(follow.cam, focus, !!shut);
    if (playing) sound.update(dt, { x: focus.x, z: focus.z, yaw: follow.yaw, car: foot.active ? null : car, foot: foot.active ? foot : null, gas: foot.active ? 0 : input.gas, rain: W.rain * (places.inside ? 0.25 : 1), night: W.now.night, town: (places.inside ? 0.25 : 1) * (1 - 0.8 * world.open(focus.x, focus.z)), hall: places.inside?.name === 'mall', shore: Math.min(1, Math.max(0, (focus.z - 1250) / 170)) }, traffic.moving);

    frames++; if (now - since >= 500) { const fps = Math.round((frames * 1000) / (now - since)); text($('fps'), `${fps}`); if (playing) gfx.adapt(fps, follow.cam); text($('draws'), `${gfx.renderer.info.render.calls} draws`); frames = 0; since = now; }
    if ((hud -= dt) < 0 && playing) { // the panels are redrawn fifteen times a second
      hud = 0.066; text(speedEl, `${Math.round(Math.abs(car.speed) * 3.6)}`); text(gearEl, car.speed < -0.3 ? 'R' : car.speed > 0.3 ? 'D' : 'N'); bar($('hp'), car.health); bar($('me'), foot.hp); bar($('st'), foot.st); text($('cash'), rupees(heist.cash)); text($('loot'), heist.loot ? `+ ${rupees(heist.loot)}` : '');
      const who = foot.active && !foot.rag && walkers.list.some((w) => !w.animal && !w.safe && Math.abs((w.y || 0) - foot.y) < 1.4 && Math.hypot(w.x - foot.x, w.z - foot.z) < (w.mode === 'fight' || w.cop ? 7 : 3.6)), by = foot.active && !who && [...traffic.moving, ...traffic.parkedNear(foot.x, foot.z)].some((b) => Math.abs(b.x - foot.x) < 8 && Math.abs(b.z - foot.z) < 8 && reach(b) < 1.9); $('hud').classList.toggle('person', who || foot.fighting); $('hud').classList.toggle('vehicle', by); // fists only where there is something to hit
       $('wreck').hidden = car.health > 0 || foot.active;
      $('hud').classList.toggle('doing', !!foot.doing && foot.active); const o = option(), u = places.option(), U = u && (!o || foot.doing || u.d < o.d); $('door').classList.toggle('ready', foot.active ? !!o || U || !!foot.busy : leaving); text($('door'), !foot.active ? 'Get out' : foot.busy ? (foot.busy.hold ? 'Pulling them out' : 'Breaking in') : U ? u.label : o && !o.own ? `Take ${NAME[o.b.kind]}` : 'Get in');
      const L = police.level; $('alert').hidden = !L; if (L) { $('alert').classList.toggle('hidden', !police.seen); [...$('pips').children].forEach((i, k) => i.classList.toggle('on', k < L)); text($('alerttext'), police.arrest > 0.05 ? 'You are being arrested!' : police.seen ? 'Police can see you' : 'Hidden. Stay out of sight'); $('hold').firstElementChild.style.width = `${police.arrest * 100}%`; }
      const view = follow.yaw + (foot.active ? 0 : follow.orbit), marks = traffic.moving.filter((v) => v.kind === 'police').map((v) => [v.x, v.z, v.mode === 'hunt' ? (Math.floor(now / 250) % 2 ? '#ff3b2a' : '#3f7bff') : '#7fa8ff', v.mode === 'hunt' ? 8 : 6, v.mode === 'hunt']); for (const w of walkers.list) if (w.cop) marks.push([w.x, w.z, '#ff8a3c', 5, false]); else if (w.mode === 'fight') marks.push([w.x, w.z, '#ff5a45', 5, false]); if (foot.active) marks.push([car.x, car.z, '#22a35a', 7, true]); marks.push(...story.dots()); story.ui.hud();
      map2.draw(focus.x, focus.z, view, foot.active ? foot.yaw : car.yaw, marks, foot.active ? 1.5 : Math.abs(car.speed) > 12 ? 0.85 : 1.15, nav.pin && nav.line ? { pts: nav.line.pts, k: nav.k, pin: nav.pin } : null);
      const n = nav.next(); $('guide').hidden = !n; $('hud').classList.toggle('nav', !!n); if (n) { text($('gdist'), far(n.d)); text($('gtext'), n.text); text($('gleft'), n.t === null ? '' : `${far(nav.left)} to go`); $('garrow').style.transform = n.t === null ? 'none' : `rotate(${-n.t}rad)`; $('garrow').firstElementChild.setAttribute('d', n.t === null ? ICON.pin : Math.abs(n.t) > 2.4 ? 'M6 21V10a6 6 0 0 1 12 0v3h4l-6 7-6-7h4v-3a2 2 0 0 0-4 0v11z' : 'M12 2l8 9h-5v11H9V11H4z'); if (n.t !== null && Math.abs(n.t) > 2.4) $('garrow').style.transform = 'none'; }
    }
  };
  gfx.renderer.setAnimationLoop(() => frame(performance.now()));

  window.__game = { heist, car, gfx, follow, world, input, traffic, fx, spec: SPEC, walkers, foot, crowd, door, hit, police, sound, simulate, frame, option, restart, swap, mats, places, travel, nav, big, atlas, story }; // used by automated checks
}
