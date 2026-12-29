// Touch controls with a keyboard fallback. Every control tracks its own
// pointer id, so steering and pedals work together.
const $ = (id) => document.getElementById(id);

export class Input {
  constructor() {
    this.steer = 0; this.gas = 0; this.brake = 0; this.hand = 0;
    this.lookX = 0; // pixels dragged since last read
    this.keys = new Set();
    this.touchSteer = 0; this.touchY = 0; this.moveX = 0; this.moveY = 0; this.walking = false;
    this.held = { gas: false, brake: false, hand: false };
    this.#stick(); this.#pedals(); this.#look();

    addEventListener('keydown', (e) => this.keys.add(e.code));
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
    addEventListener('contextmenu', (e) => e.preventDefault());
  }

  release() {
    this.keys.clear();
    for (const id in this.held) { this.held[id] = false; $(id).classList.remove('on'); }
    this.endStick();
  }

  #stick() {
    const zone = $('steerzone'), base = $('stick'), knob = base.firstElementChild;
    const R = 50;
    let id = null, cx = 0, cy = 0;
    const move = (e) => {
      const dx = Math.max(-R, Math.min(R, e.clientX - cx));
      let dy = this.walking ? e.clientY - cy : 0; const l = Math.hypot(dx, dy); if (l > R) dy *= R / l;
      knob.style.transform = `translate(${l > R && this.walking ? dx * R / l : dx}px,${dy}px)`; this.touchY = dy / R; this.touchX = dx / R / Math.max(1, l / R);
      const v = dx / R, a = Math.max(0, Math.abs(v) - 0.06) / 0.94;
      this.touchSteer = Math.sign(v) * a ** 1.4; // gentle near the centre
    };
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId; zone.setPointerCapture(id);
      // The stick jumps to the thumb, so there is no exact spot to find.
      const z = zone.getBoundingClientRect();
      cx = Math.max(74, e.clientX); cy = e.clientY;
      base.style.left = `${cx - 66}px`;
      base.style.bottom = `${Math.max(6, z.bottom - e.clientY - 66)}px`;
      move(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    this.endStick = () => {
      id = null; this.touchSteer = this.touchX = this.touchY = 0;
      knob.style.transform = ''; base.style.left = ''; base.style.bottom = '';
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
      zone.addEventListener(t, (e) => { if (e.pointerId === id) this.endStick(); });
  }

  #pedals() {
    for (const name of Object.keys(this.held)) {
      const el = $(name);
      const set = (on) => { this.held[name] = on; el.classList.toggle('on', on); };
      el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); set(true); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => set(false));
    }
  }

  #look() {
    const el = $('look');
    let id = null, last = 0;
    el.addEventListener('pointerdown', (e) => { if (id === null) { id = e.pointerId; last = e.clientX; el.setPointerCapture(id); } });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) { this.lookX += e.clientX - last; last = e.clientX; } });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
      el.addEventListener(t, (e) => { if (e.pointerId === id) id = null; });
  }

  update() {
    const k = (...c) => (c.some((x) => this.keys.has(x)) ? 1 : 0);
    const keySteer = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA');
    this.steer = keySteer || this.touchSteer;
    this.gas = +this.held.gas || k('ArrowUp', 'KeyW');
    this.brake = +this.held.brake || k('ArrowDown', 'KeyS');
    this.hand = +this.held.hand || k('Space');
    // On foot the stick walks and Go runs
    this.moveX = keySteer || this.touchX || 0; this.moveY = this.touchY || k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW'); this.run = +this.held.gas || k('ShiftLeft', 'ShiftRight');
  }
}
