// All sound is made here from oscillators and noise; there are no sound files.
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.next = 3; this.stepAt = 0; }
  start() { // browsers allow sound only after a tap
    if (this.ctx) { this.ctx.resume(); return; } const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = c.createGain(); this.out.gain.value = this.on ? 0.8 : 0; const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    const br = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), e = br.getChannelData(0); for (let i = 0; i < e.length; i++) { b = (b + (Math.random() * 2 - 1) * 0.03) / 1.012; e[i] = b * 4; }
    const loop = (buf, type, freq, q = 0.7) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(this.out); s.start(); return { f, g }; };
    this.city = loop(br, 'lowpass', 520); this.wind = loop(n, 'bandpass', 700, 0.5); this.skid = loop(n, 'bandpass', 1900, 2.5); this.others = loop(br, 'bandpass', 170, 0.8);
    const lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 400; g.gain.value = 0; this.engine = { lp, g, o: [['sawtooth', 1, 0.5], ['square', 0.5, 0.35], ['triangle', 2, 0.25]].map(([type, k, v]) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; a.gain.value = v; o.connect(a).connect(lp); o.start(); return [o, k]; }) }; lp.connect(g).connect(this.out);
    const so = c.createOscillator(), sg = c.createGain(), sf = c.createBiquadFilter(); so.type = 'triangle'; sf.type = 'bandpass'; sf.frequency.value = 1100; sf.Q.value = 0.6; sg.gain.value = 0; so.connect(sf).connect(sg).connect(this.out); so.start(); this.siren = { so, sg };
  }
  toggle() { this.on = !this.on; if (this.out) this.out.gain.setTargetAtTime(this.on ? 0.8 : 0, this.ctx.currentTime, 0.05); return this.on; }
  pause(p) { if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); }
  #to(node, v, k = 0.08) { node.setTargetAtTime(v, this.ctx.currentTime, k); }
  #hiss(freq, q, vol, len, type = 'bandpass', at = 0, pan = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q; p.pan.value = pan; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f).connect(g).connect(p).connect(this.out); s.start(t, Math.random()); s.stop(t + len); }
  #tone(a, b, vol, len, type = 'sine', at = 0, pan = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); p.pan.value = pan; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g).connect(p).connect(this.out); o.start(t); o.stop(t + len + 0.02); }
  swing() { this.#hiss(900, 0.8, 0.12, 0.13); }
  blow(hard) { this.#tone(150, 48, 0.55 * hard, 0.13); this.#hiss(1500, 0.7, 0.35 * hard, 0.07); this.#hiss(420, 0.8, 0.4 * hard, 0.1); }
  guard(sharp) { this.#tone(sharp ? 420 : 210, 90, 0.3, 0.08); this.#hiss(sharp ? 2600 : 900, 1, 0.3, 0.07); }
  fall() { this.#tone(85, 38, 0.5, 0.18); this.#hiss(300, 0.6, 0.3, 0.2, 'lowpass'); }
  crash(dv) { const k = Math.min(1, dv / 9); this.#tone(110, 32, 0.7 * k, 0.3); this.#hiss(700, 0.4, 0.8 * k, 0.35, 'lowpass'); this.#hiss(3400, 1.2, 0.35 * k, 0.5, 'bandpass', 0.03); if (k > 0.4) for (let i = 0; i < 6; i++) this.#tone(2400 + Math.random() * 2600, 2000 + Math.random() * 2000, 0.05 * k, 0.08, 'sine', 0.08 + Math.random() * 0.4); }
  door() { this.#tone(130, 60, 0.4, 0.09); this.#hiss(900, 1, 0.25, 0.06); }
  glass() { this.#hiss(4200, 0.8, 0.5, 0.3, 'highpass'); for (let i = 0; i < 9; i++) this.#tone(2600 + Math.random() * 3600, 2400 + Math.random() * 2000, 0.06, 0.09, 'sine', Math.random() * 0.35); }
  alarm(n = 7) { for (let i = 0; i < n; i++) { this.#tone(1150, 1150, 0.09, 0.2, 'square', i * 0.5); this.#tone(860, 860, 0.09, 0.2, 'square', i * 0.5 + 0.25); } }
  horn(kind, vol, pan) { const [a, b, len] = kind === 'bus' ? [185, 233, 0.8] : kind === 'auto' || kind === 'bike' || kind === 'moto' ? [560, 566, 0.16] : [415, 523, 0.28]; const twice = Math.random() < 0.5; for (let i = 0; i <= +twice; i++) { this.#tone(a, a, vol, len, 'sawtooth', i * (len + 0.09), pan); this.#tone(b, b, vol * 0.8, len, 'square', i * (len + 0.09), pan); } }
  bell() { this.#tone(880, 880, 0.12, 0.14); this.#tone(1320, 1320, 0.12, 0.2, 'sine', 0.13); }

  // Once a picture. me: { x, z, yaw, car or null, foot or null, gas }
  update(dt, me, vehicles) {
    if (!this.ctx || !this.on) return; const c = me.car, speed = c ? Math.abs(c.speed) : 0; let near = 0, siren = 1e9; for (const v of vehicles) { const d = Math.hypot(v.x - me.x, v.z - me.z); if (d < 45) near += (Math.hypot(v.vx, v.vz) + 1) / (d + 9); if (v.mode === 'hunt') siren = Math.min(siren, d); }
    this.#to(this.city.g.gain, 0.2); this.#to(this.others.g.gain, Math.min(0.5, near * 0.14), 0.3); this.#to(this.wind.g.gain, Math.min(0.09, speed * speed * 0.00012));
    if (c) { const two = c.spec.two || c.kind === 'auto', top = c.drive.top, g = Math.min(4, Math.floor(speed / top * 5.2)), in0 = g * top / 5.2, rpm = 0.22 + 0.78 * Math.min(1, (speed - in0 * 0.72) / (top / 5.2 * 1.25)), f = (two ? 62 : 38) + rpm * (two ? 150 : 92) + me.gas * 6; for (const [o, k] of this.engine.o) this.#to(o.frequency, f * k, 0.06); this.#to(this.engine.lp.frequency, 260 + rpm * 700 + me.gas * 900); this.#to(this.engine.g.gain, c.health <= 0 ? 0 : 0.05 + me.gas * 0.075 + rpm * 0.03); this.#to(this.skid.g.gain, c.slip > 1.6 ? Math.min(0.22, (c.slip - 1.6) * 0.07) : 0, 0.04); }
    else { this.#to(this.engine.g.gain, 0); this.#to(this.skid.g.gain, 0); if (me.foot && me.foot.v > 0.4 && !me.foot.rag) { this.stepAt -= dt * (me.foot.v > 2.6 ? 3.1 : 1.9); if (this.stepAt < 0) { this.stepAt = 1; this.#hiss(me.foot.v > 2.6 ? 520 : 380, 0.9, me.foot.v > 2.6 ? 0.16 : 0.08, 0.06, 'lowpass'); } } }
    this.wail = (this.wail || 0) + dt; this.#to(this.siren.sg.gain, siren < 160 ? 0.16 / (1 + (siren / 22) ** 1.6) : 0, 0.15); this.#to(this.siren.so.frequency, 760 + 520 * Math.abs(((this.wail * 0.62) % 1) * 2 - 1), 0.03);
    if ((this.next -= dt) < 0) { this.next = 1.6 + Math.random() * 4.5; const list = vehicles.filter((v) => v.mode === 'drive' && v.kind !== 'police' && Math.hypot(v.x - me.x, v.z - me.z) < 70); if (list.length) { const w = list.filter((v) => v.wait > 2), v = (w.length && Math.random() < 0.7 ? w : list)[Math.floor(Math.random() * (w.length || list.length))] || list[0], dx = v.x - me.x, dz = v.z - me.z, d = Math.hypot(dx, dz) || 1; this.horn(v.kind, 0.13 / (1 + d / 14), Math.max(-0.8, Math.min(0.8, (-dx * Math.cos(me.yaw) + dz * Math.sin(me.yaw)) / d))); } }
  }
}
