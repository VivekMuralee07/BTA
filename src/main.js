import * as THREE from 'three';
import { registerSW } from 'virtual:pwa-register';
import { Graphics } from './graphics.js';
import { Input } from './input.js';
import { Car } from './vehicle.js';
import { SPEC } from './world/models.js';
import { Traffic } from './traffic.js';
import { Particles } from './damage.js';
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
  const [textures, map] = await Promise.all([loadTextures((p) => progress(p * 0.5)), fetch('map/indiranagar.json').then((r) => { if (!r.ok) throw new Error('the map did not load'); return r.json(); })]);
  const gfx = new Graphics($('view'), textures);
  const mats = makeMaterials(textures);
  const world = await createCity(map, mats, (p) => progress(0.5 + p * 0.5));
  const input = new Input();
  const car = new Car(world);
  const follow = new FollowCamera(world);
  gfx.scene.add(world.group, car.mesh.root);
  const fx = new Particles(gfx.scene), traffic = new Traffic(world, mats, gfx.scene, fx);
  car.onCrash = (x, z, dv) => { fx.crash(x, 0.6, z, dv); follow.shake = Math.min(0.5, dv * 0.035); try { navigator.vibrate?.(Math.min(220, dv * 18)); } catch { /* not allowed */ } };

  const setQuality = (q) => {
    gfx.setQuality(q, follow.cam);
    car.mesh.blob.visible = !gfx.preset.shadows;
    $('quality').textContent = gfx.quality === 'high' ? 'High' : 'Low';
    traffic.target = gfx.preset.traffic; traffic.range = gfx.preset.far * 0.8;
    store.set('quality', gfx.quality);
  };
  setQuality(store.get('quality') || 'high');

  const fullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch { /* not supported here; the rotate message covers it */ }
  };
  traffic.populate(car);
  $('play').textContent = 'Drive'; $('play').disabled = false;
  $('play').onclick = () => { playing = true; $('start').hidden = true; $('hud').hidden = false; fullscreen(); };
  $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : fullscreen());
  $('quality').onclick = () => setQuality(gfx.quality === 'high' ? 'low' : 'high');
  $('reset').onclick = () => { car.reset(); follow.snap = true; };
  addEventListener('resize', () => gfx.resize(follow.cam));
  document.addEventListener('visibilitychange', () => { if (document.hidden) input.release(); });
  $('view').addEventListener('webglcontextlost', () => location.reload());

  const STEP = 1 / 120;
  const focus = new THREE.Vector3(), eye = new THREE.Vector3();
  let last = performance.now(), acc = 0, frames = 0, since = last, shown = -1;
  const speedEl = $('speed').querySelector('b'), gearEl = $('speed').querySelector('em');

  gfx.renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (playing && innerWidth > innerHeight) {
      input.update();
      for (acc += dt; acc >= STEP; acc -= STEP) { car.step(input, STEP); traffic.step(car, STEP); }
    }
    car.render(acc / STEP);
    focus.copy(car.mesh.root.position);
    eye.copy(focus); eye.y = car.heave;
    follow.update(eye, car.mesh.root.rotation.y, car.speed, input.lookX, dt);
    input.lookX = 0;
    traffic.render(acc / STEP, dt);
    if (car.health < 45 && Math.random() < dt * (car.health > 0 ? 9 : 16)) fx.smoke(focus.x + Math.sin(car.yaw) * 1.4, 1, focus.z + Math.cos(car.yaw) * 1.4, car.health < 20);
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
    const gear = car.speed < -0.3 ? 'R' : car.speed > 0.3 ? 'D' : 'N';
    if (gearEl.textContent !== gear) gearEl.textContent = gear;
  });

  window.__game = { car, gfx, follow, world, input, traffic, fx, spec: SPEC }; // used by automated checks
}
