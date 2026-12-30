// The large map: drag, pinch, tap to drop a pin; the list at the side shows the
// areas worth a visit. The blue line shows the way from here.
import { ICON } from './minimap.js';
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const far = (m) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);

export class MapScreen {
  // here(): { x, z, yaw, foot }
  constructor(atlas, nav, here, hooks) {
    Object.assign(this, { atlas, nav, here, hooks, open: false, x: 0, z: 0, zoom: 0.5, pick: null }); const c = this.c = $('bigmap'); this.g = c.getContext('2d'); this.touch = new Map();
    for (const p of atlas.places) { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<img alt="" loading="lazy" src="map/${p.pic}.webp"><span><b></b><small></small></span><i style="background:${p.colour}"><svg viewBox="0 0 24 24"><path fill="#fff" fill-rule="evenodd" d="${ICON[p.icon]}"/></svg></i>`; b.querySelector('b').textContent = p.title; b.querySelector('img').onerror = (e) => e.target.remove(); b.onclick = () => { this.choose(p); this.fly(p.x, p.z, Math.max(this.zoom, 0.55)); }; $('areas').append(b); p.row = b; }
    c.addEventListener('pointerdown', (e) => { try { c.setPointerCapture(e.pointerId); } catch { /* made by a test */ } this.touch.set(e.pointerId, [e.clientX, e.clientY]); this.moved = this.touch.size > 1 ? 99 : 0; this.to = null; });
    c.addEventListener('pointermove', (e) => { const o = this.touch.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY]; if (this.touch.size === 1) { this.moved += Math.hypot(n[0] - o[0], n[1] - o[1]); if (this.moved > 7) { this.x -= (n[0] - o[0]) / this.zoom; this.z -= (n[1] - o[1]) / this.zoom; } } else { const other = [...this.touch].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(o[0] - other[0], o[1] - other[1]), d1 = Math.hypot(n[0] - other[0], n[1] - other[1]); this.moved = 99; this.x -= (n[0] - o[0]) / 2 / this.zoom; this.z -= (n[1] - o[1]) / 2 / this.zoom; if (d0 > 10) this.scale(d1 / d0, (n[0] + other[0]) / 2, (n[1] + other[1]) / 2); } this.touch.set(e.pointerId, n); this.draw(); });
    const up = (e) => { if (!this.touch.delete(e.pointerId)) return; if (e.type === 'pointerup' && !this.touch.size && this.moved <= 7) this.tap(e.clientX, e.clientY); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.scale(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); this.draw(); }, { passive: false });
    $('mapin').onclick = () => { this.to = { x: this.x, z: this.z, zoom: this.#limit(this.zoom * 1.8) }; }; $('mapout').onclick = () => { this.to = { x: this.x, z: this.z, zoom: this.#limit(this.zoom / 1.8) }; }; $('mapme').onclick = () => { const h = here(); this.fly(h.x, h.z, Math.max(this.zoom, 0.9)); };
    $('mapshut').onclick = () => this.show(false); $('mapgo').onclick = () => { hooks.start(); this.show(false); }; $('mapdrop').onclick = () => { nav.set(null); this.#card(); this.draw(); hooks.change(); };
  }
  #limit(z) { return clamp(z, 0.095, 3.2); }
  #at(px, py) { const r = this.c.getBoundingClientRect(); return [this.x + (px - r.left - r.width / 2) / this.zoom, this.z + (py - r.top - r.height / 2) / this.zoom]; }
  scale(k, px, py) { const [x, z] = this.#at(px, py); this.zoom = this.#limit(this.zoom * k); const [u, v] = this.#at(px, py); this.x += x - u; this.z += z - v; }
  fly(x, z, zoom) { this.to = { x, z, zoom }; }
  tap(px, py) {
    const [x, z] = this.#at(px, py); let best = null, bd = 26; for (const p of [...this.atlas.places, ...(this.atlas.extra || [])]) { const d = Math.hypot((p.x - x) * this.zoom, (p.z - z) * this.zoom - 17); if (d < bd) { bd = d; best = p; } }
    const [x0, z0, x1, z1] = this.atlas.reach; if (best) this.choose(best); else if (x > x0 + 60 && x < x1 - 60 && z > z0 + 60 && z < z1 - 60) this.choose({ x, z, title: 'Pinned place' }); else this.#no('That is outside the map');
  }
  #no(why) { $('mapname').textContent = why; $('mapway').textContent = 'Choose a place on land'; $('mapcard').hidden = false; $('mapgo').hidden = true; }
  choose(p) { const go = p.go || [p.x, p.z]; if (this.hooks.deep(...go)) return this.#no('That is in the sea'); this.nav.set({ x: go[0], z: go[1], title: p.title, r: p.r }); const h = this.here(); this.nav.plan(h, h.foot); if (!p.go) { const l = this.nav.line, e = l?.pts.at(-1), n = e && l.end < 45 && this.nav.name(e[2]); if (n) this.nav.pin.title = `On ${n}`; } this.#card(); this.draw(); this.hooks.change(); }
  #card() { const { pin, line } = this.nav; $('mapcard').hidden = !pin; $('mapgo').hidden = !line; for (const p of this.atlas.places) p.row.classList.toggle('on', !!pin && pin.title === p.title); if (!pin) return; $('mapname').textContent = pin.title; const d = this.nav.left, h = this.here(), min = Math.max(1, Math.round(d / (h.foot ? 4.6 : 10.5) / 60)); $('mapway').textContent = line ? `${far(d)} ${h.foot ? 'on foot' : 'by road'}, about ${min} min` : 'No way there by road'; }
  show(on) {
    this.open = on; $('mapscreen').hidden = !on; this.hooks.open(on); if (!on) { this.touch.clear(); return; } const h = this.here(); this.x = h.x; this.z = h.z; this.zoom = 0.62; this.to = null; if (this.nav.pin) this.nav.plan(h, h.foot);
    for (const p of this.atlas.places) p.row.querySelector('small').textContent = `${p.note} · ${far(Math.hypot(p.x - h.x, p.z - h.z))}`; this.resize(); this.#card(); this.draw();
  }
  resize() { const r = this.c.getBoundingClientRect(), k = this.px = Math.min(2.5, devicePixelRatio || 1); this.c.width = Math.round(r.width * k); this.c.height = Math.round(r.height * k); }
  step(dt) { if (!this.to) return; const t = this.to, k = 1 - Math.exp(-9 * dt); this.x += (t.x - this.x) * k; this.z += (t.z - this.z) * k; this.zoom *= (t.zoom / this.zoom) ** k; if (Math.abs(Math.log(t.zoom / this.zoom)) < 0.004 && Math.hypot(t.x - this.x, t.z - this.z) * this.zoom < 0.5) this.to = null; this.draw(); }
  draw() {
    const { g, c, atlas: a, px, nav } = this, w = c.width, h = c.height, s = this.zoom * px, [x0, z0, x1, z1] = a.reach; this.x = clamp(this.x, x0, x1); this.z = clamp(this.z, z0, z1); if (!w) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#cfd6bf'; g.fillRect(0, 0, w, h); g.setTransform(s, 0, 0, s, w / 2 - this.x * s, h / 2 - this.z * s); a.ground(g, this.x, this.z, Math.max(w, h) / 2 / s, s, nav.pin && nav.line ? { pts: nav.line.pts, k: nav.k, pin: nav.pin } : null); g.setTransform(1, 0, 0, 1, 0, 0);
    const at = (x, z) => [w / 2 + (x - this.x) * s, h / 2 + (z - this.z) * s]; a.labels(g, at, s, w, h, px, nav.pin && nav.line ? { pts: nav.line.pts, k: nav.k } : null); for (const p of [...a.places, ...(a.extra || [])]) { const [u, v] = at(p.x, p.z); if (u > -40 && v > -10 && u < w + 40 && v < h + 60) a.badge(g, u, v, p.icon, p.colour, 1.15 * px); }
    for (const [x, z, col] of this.hooks.marks()) { const [u, v] = at(x, z); g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 2 * px; g.beginPath(); g.arc(u, v, 6 * px, 0, 7); g.fill(); g.stroke(); }
    if (nav.pin) { const [u, v] = at(nav.pin.x, nav.pin.z); a.flag(g, u, v, 1.5 * px); } const m = this.here(), [u, v] = at(m.x, m.z); a.me(g, u, v, Math.PI - m.yaw, 1.15 * px);
    const N = [50, 100, 200, 500, 1000, 2000].find((d) => d * s > 60 * px) || 2000, X = w - 14 * px, Y = h - 16 * px; g.strokeStyle = '#3c4652'; g.lineWidth = 2 * px; g.beginPath(); g.moveTo(X - N * s, Y - 5 * px); g.lineTo(X - N * s, Y); g.lineTo(X, Y); g.lineTo(X, Y - 5 * px); g.stroke(); g.fillStyle = '#3c4652'; g.font = `600 ${11 * px}px system-ui,sans-serif`; g.textAlign = 'right'; g.fillText(far(N), X, Y - 11 * px);
  }
}
