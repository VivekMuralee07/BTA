// Two joysticks, like a game pad, with a keyboard fallback. In a vehicle the
// left one steers and the right one is Go (up) and Brake (down). On foot the
// left one walks, runs when pushed all the way, and the right one looks around.
const $ = (id) => document.getElementById(id), R = 52;

class Stick {
  constructor(zone, base, opts = {}) {
    this.x = this.y = 0; this.id = null; this.base = base; this.knob = base.querySelector('i'); let cx = 0, cy = 0; this.free = opts.free ?? (() => [1, 1]);
    const move = (e) => { const [ax, ay] = this.free(); let dx = (e.clientX - cx) * ax, dy = (e.clientY - cy) * ay; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } this.knob.style.transform = `translate(${dx}px,${dy}px)`; this.x = dx / R; this.y = dy / R; base.classList.toggle('full', l > R * 0.93); };
    zone.addEventListener('pointerdown', (e) => {
      if (this.id !== null) return; this.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch { /* made by a test */ }
      const z = zone.getBoundingClientRect(), H = 68; cx = Math.min(z.right - 72, Math.max(z.left + 72, e.clientX)); cy = Math.min(z.bottom - 72, Math.max(z.top + 60, e.clientY)); // the stick comes to the thumb
      base.style.left = `${cx - z.left - H}px`; base.style.top = `${cy - z.top - H}px`; base.style.right = base.style.bottom = 'auto'; base.classList.add('on'); move(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === this.id) move(e); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, (e) => { if (e.pointerId === this.id) this.end(); });
  }
  end() { this.id = null; this.x = this.y = 0; this.knob.style.transform = ''; this.base.removeAttribute('style'); this.base.classList.remove('on', 'full'); }
}

export class Input {
  constructor() {
    Object.assign(this, { steer: 0, gas: 0, brake: 0, hand: 0, lookX: 0, moveX: 0, moveY: 0, run: 0, walking: false, held: { hand: false } }); this.keys = new Set();
    this.left = new Stick($('leftzone'), $('left'), { free: () => (this.walking ? [1, 1] : [1, 0]) }); this.right = new Stick($('rightzone'), $('right'), { free: () => (this.walking ? [1, 1] : [0, 1]) });
    const h = $('hand'), set = (on) => { this.held.hand = on; h.classList.toggle('on', on); }; h.addEventListener('pointerdown', (e) => { try { h.setPointerCapture(e.pointerId); } catch { /* made by a test */ } set(true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) h.addEventListener(t, () => set(false)); this.letGo = () => set(false);
    this.#look();
    addEventListener('keydown', (e) => this.keys.add(e.code)); addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.release()); addEventListener('contextmenu', (e) => e.preventDefault());
  }
  release() { this.keys.clear(); this.left.end(); this.right.end(); this.letGo(); }

  #look() { // dragging anywhere else on the screen also looks around
    const el = $('look'); let id = null, last = 0;
    el.addEventListener('pointerdown', (e) => { if (id === null) { id = e.pointerId; last = e.clientX; el.setPointerCapture(id); } });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) { this.lookX += e.clientX - last; last = e.clientX; } });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, (e) => { if (e.pointerId === id) id = null; });
  }

  update(dt = 0.016) {
    const k = (...c) => (c.some((x) => this.keys.has(x)) ? 1 : 0), side = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), L = this.left, Q = this.right;
    const soft = (v, p = 1.4) => Math.sign(v) * (Math.max(0, Math.abs(v) - 0.07) / 0.93) ** p; // gentle near the centre
    this.steer = side || (this.walking ? 0 : soft(L.x)); const pedal = this.walking ? 0 : soft(-Q.y, 1.1);
    this.gas = k('ArrowUp', 'KeyW') || Math.max(0, pedal); this.brake = k('ArrowDown', 'KeyS') || Math.max(0, -pedal); this.hand = +this.held.hand || k('Space');
    this.moveX = side || L.x; this.moveY = L.y || k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW'); this.run = Math.hypot(L.x, L.y) > 0.9 || k('ShiftLeft', 'ShiftRight');
    if (this.walking && Q.id !== null) this.lookX += soft(Q.x, 1.6) * 460 * dt;
  }
}
