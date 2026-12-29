import * as THREE from 'three';
import { registerSW } from 'virtual:pwa-register';
import { Graphics } from './graphics.js';
import { Input } from './input.js';
import { Car } from './vehicle.js';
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
  const world = await createCity(map, makeMaterials(textures), (p) => progress(0.5 + p * 0.5));
  const input = new Input();
  const car = new Car(world);
  const follow = new FollowCamera(world);
  gfx.scene.add(world.group, car.mesh.root);

  const setQuality = (q) => {
    gfx.setQuality(q, follow.cam);
    car.mesh.blob.visible = !gfx.preset.shadows;
    $('quality').textContent = gfx.quality === 'high' ? 'High' : 'Low';
    store.set('quality', gfx.quality);
  };
  setQuality(store.get('quality') || 'high');

  const fullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch { /* not supported here; the rotate message covers it */ }
  };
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
  let last = performance.now(), acc = 0, frames = 0, since = last;
  const speedEl = $('speed').querySelector('b'), gearEl = $('speed').querySelector('em');

  gfx.renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (playing && innerWidth > innerHeight) {
      input.update();
      for (acc += dt; acc >= STEP; acc -= STEP) car.step(input, STEP);
    }
    car.render(acc / STEP);
    focus.copy(car.mesh.root.position);
    eye.copy(focus); eye.y = car.heave;
    follow.update(eye, car.mesh.root.rotation.y, car.speed, input.lookX, dt);
    input.lookX = 0;
    world.cull(focus.x, focus.z, gfx.preset.far, gfx.preset.near);
    gfx.render(follow.cam, focus);

    frames++;
    if (now - since >= 500) {
      $('fps').textContent = Math.round((frames * 1000) / (now - since));
      $('draws').textContent = `${gfx.renderer.info.render.calls} draws`;
      frames = 0; since = now;
    }
    const kmh = Math.round(Math.abs(car.speed) * 3.6);
    if (speedEl.textContent !== `${kmh}`) speedEl.textContent = kmh;
    const gear = car.speed < -0.3 ? 'R' : car.speed > 0.3 ? 'D' : 'N';
    if (gearEl.textContent !== gear) gearEl.textContent = gear;
  });

  window.__game = { car, gfx, follow, world, input }; // used by automated checks
}
