import * as THREE from 'three';
import { registerSW } from 'virtual:pwa-register';
import { Graphics } from './graphics.js';
import { Input } from './input.js';
import { Car } from './vehicle.js';
import { SPEC } from './world/models.js';
import { Traffic } from './traffic.js';
import { Particles } from './damage.js';
import { loadPeople, Crowd } from './world/people.js';
import { Walkers, OnFoot } from './walkers.js';
import { FollowCamera } from './camera.js';
import { createCity } from './world/city.js';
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
  const [textures, people, map] = await Promise.all([loadTextures((p) => progress(p * 0.5)), loadPeople(() => {}), fetch('map/indiranagar.json').then((r) => { if (!r.ok) throw new Error('the map did not load'); return r.json(); })]);
  const gfx = new Graphics($('view'), textures);
  const mats = makeMaterials(textures);
  const world = await createCity(map, mats, (p) => progress(0.5 + p * 0.5));
  const input = new Input();
  const car = new Car(world, mats);
  const follow = new FollowCamera(world);
  gfx.scene.add(world.group, car.mesh.root);
  const fx = new Particles(gfx.scene), traffic = new Traffic(world, mats, gfx.scene, fx), crowd = new Crowd(gfx.scene, people), walkers = new Walkers(world, crowd, traffic.signals), foot = new OnFoot(world, crowd);
  car.player = true;
  car.onCrash = (x, z, dv) => { fx.crash(x, 0.6, z, dv); follow.shake = Math.min(0.5, dv * 0.035); try { navigator.vibrate?.(Math.min(220, dv * 18)); } catch { /* not allowed */ } };

  const setQuality = (q) => {
    gfx.setQuality(q, follow.cam);
    car.mesh.blob.visible = !gfx.preset.shadows;
    $('quality').textContent = gfx.quality === 'high' ? 'High' : 'Low';
    walkers.target = gfx.preset.people; walkers.range = Math.min(120, gfx.preset.near + 10); traffic.target = gfx.preset.traffic; traffic.range = gfx.preset.far * 0.8;
    store.set('quality', gfx.quality);
  };
  setQuality(store.get('quality') || 'high');

  const fullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch { /* not supported here; the rotate message covers it */ }
  };
  // Getting out and in. Pressed while rolling, the car first brakes by itself.
  let leaving = false; const IDLE = { steer: 0, gas: 0, brake: 0, hand: 1 }, STOP = { steer: 0, gas: 0, brake: 1, hand: 1 };
  const say = (text) => { const el = $('say'); el.textContent = text; el.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => el.classList.remove('on'), 2600); };
  const mode = () => { const on = foot.active; input.walking = on; $('hud').classList.toggle('walking', on); $('gas').textContent = on ? 'Run' : 'Go'; $('door').textContent = on ? 'Get in' : 'Get out'; };
  const getOut = () => {
    leaving = false; const s = Math.sin(car.yaw), c = Math.cos(car.yaw), spots = [[-c * 1.35, s * 1.35], [c * 1.35, -s * 1.35], [-s * 2.6, -c * 2.6], [s * 2.6, c * 2.6]].map(([x, z]) => [car.x + x, car.z + z]); // driver's side first: on the right in India
    const [x, z] = spots.find(([x, z]) => { let ok = true; world.collision.circle(x, z, 0.3, () => { ok = false; }); return ok && !traffic.moving.some((v) => Math.hypot(v.x - x, v.z - z) < 1.6); }) || spots[0], from = new THREE.Vector3(car.x, 0, car.z);
    car.vx = car.vz = car.yawRate = 0; foot.start(x, z, car.yaw); follow.glide(from, new THREE.Vector3(x, 0, z)); mode();
  };
  const near = () => Math.hypot(car.x - foot.x, car.z - foot.z) < 3.4;
  const door = () => {
    if (!playing) return; if (!foot.active) { if (Math.abs(car.speed) < 1) getOut(); else leaving = !leaving; return; }
    if (foot.down > 0) return; if (!near()) { say(`Your car is ${Math.round(Math.hypot(car.x - foot.x, car.z - foot.z))} m away`); return; }
    foot.active = false; follow.glide(new THREE.Vector3(foot.x, 0, foot.z), new THREE.Vector3(car.x, 0, car.z)); mode();
  };
  $('door').onclick = door; addEventListener('keydown', (e) => { if (e.code === 'KeyE' && !e.repeat) door(); });
  foot.onHit = (v) => { follow.shake = 0.3; say('You were knocked down. Watch the traffic!'); try { navigator.vibrate?.(120); } catch { /* not allowed */ } };
  walkers.onKnock = (w, v) => { if (v === car) say(w.animal ? 'You hit an animal. Slow down!' : 'You knocked someone over. Slow down!'); };
  traffic.onSpill = (b) => { const [who, , tint] = b.rider || [1, 0, undefined]; walkers.spill(who, b, tint); };

  walkers.populate(car); traffic.populate(car);
  $('play').textContent = 'Drive'; $('play').disabled = false;
  $('play').onclick = () => { playing = true; $('start').hidden = true; $('hud').hidden = false; fullscreen(); };
  $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : fullscreen());
  $('quality').onclick = () => setQuality(gfx.quality === 'high' ? 'low' : 'high');
  $('reset').onclick = () => { car.reset(); leaving = false; foot.active = false; mode(); follow.shift.set(0, 0, 0); follow.snap = true; };
  addEventListener('resize', () => gfx.resize(follow.cam));
  document.addEventListener('visibilitychange', () => { if (document.hidden) input.release(); });
  $('view').addEventListener('webglcontextlost', () => location.reload());

  const STEP = 1 / 120;
  const focus = new THREE.Vector3(), eye = new THREE.Vector3();
  let last = performance.now(), acc = 0, frames = 0, since = last, shown = -1;
  const speedEl = $('speed').querySelector('b'), gearEl = $('speed').querySelector('em');

  const solids = () => [car, ...traffic.moving, ...traffic.parkedNear(foot.x, foot.z)];
  gfx.renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (playing && innerWidth > innerHeight) {
      input.update();
      for (acc += dt; acc >= STEP; acc -= STEP) {
        if (leaving && Math.abs(car.speed) < 0.6) getOut();
        car.step(foot.active ? IDLE : leaving ? STOP : input, STEP); traffic.foot = foot.active ? foot : null; traffic.walkers = walkers.onRoad; traffic.step(car, STEP, foot.active ? foot : car);
        if (foot.active) foot.step(input.moveX, input.moveY, input.run, follow.yaw, solids(), STEP);
      }
      const eye = foot.active ? foot : car; walkers.step(dt, { x: eye.x, z: eye.z, yaw: foot.active ? follow.yaw : car.yaw }, [car, ...traffic.moving]);
    }
    car.render(acc / STEP);
    focus.copy(car.mesh.root.position);
    const smoke = [focus.x + Math.sin(car.yaw) * 1.4, focus.z + Math.cos(car.yaw) * 1.4];
    crowd.begin();
    if (foot.active) { foot.render(acc / STEP); focus.set(foot.rx, 0, foot.rz); eye.set(foot.rx, foot.y, foot.rz); follow.walk(eye, foot.yaw, foot.v, input.lookX, dt); }
    else { eye.copy(focus); eye.y = car.heave; follow.update(eye, car.mesh.root.rotation.y, car.speed, input.lookX, dt); }
    input.lookX = 0;
    traffic.render(acc / STEP, dt); walkers.render(focus, traffic.moving); crowd.end();
    if (car.health < 45 && Math.random() < dt * (car.health > 0 ? 9 : 16)) fx.smoke(smoke[0], 1, smoke[1], car.health < 20);
    fx.mat.uniforms.scale.value = gfx.renderer.domElement.height / (2 * Math.tan(follow.cam.fov * Math.PI / 360)); fx.update(dt);
    world.cull(focus.x, focus.z, gfx.preset.far, gfx.preset.near);
    gfx.render(follow.cam, focus);

    frames++;
    if (now - since >= 500) {
      const fps = Math.round((frames * 1000) / (now - since)); $('fps').textContent = fps; if (playing) gfx.adapt(fps, follow.cam);
      $('draws').textContent = `${gfx.renderer.info.render.calls} draws`;
      frames = 0; since = now;
    }
    const kmh = Math.round(Math.abs(car.speed) * 3.6);
    if (speedEl.textContent !== `${kmh}`) speedEl.textContent = kmh;
    const hp = Math.ceil(car.health);
    if (hp !== shown) { shown = hp; $('hp').style.width = `${hp}%`; $('hp').style.background = hp > 60 ? '#6fd08c' : hp > 30 ? '#ffc93c' : '#ff6a4d'; $('wreck').hidden = hp > 0; }
    $('door').classList.toggle('ready', foot.active ? near() : leaving);
    const gear = car.speed < -0.3 ? 'R' : car.speed > 0.3 ? 'D' : 'N';
    if (gearEl.textContent !== gear) gearEl.textContent = gear;
  });

  window.__game = { car, gfx, follow, world, input, traffic, fx, spec: SPEC, walkers, foot, crowd, door }; // used by automated checks
}
