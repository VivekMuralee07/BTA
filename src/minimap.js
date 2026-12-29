// The round map: roads drawn once on a sheet, then turned under the player.
const S = 1.1, PAD = 60; // pixels per metre on the sheet
export class Minimap {
  constructor(canvas, world) {
    this.c = canvas; this.g = canvas.getContext('2d'); const roads = world.roads.map(([, , cls, , , p]) => { const q = []; for (let i = 0; i < p.length; i += 2) q.push([p[i] / 100, p[i + 1] / 100]); return [cls, q]; }), all = roads.flatMap((r) => r[1]), xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
    this.x0 = Math.min(...xs) - PAD; this.z0 = Math.min(...zs) - PAD; const m = this.sheet = document.createElement('canvas'); m.width = (Math.max(...xs) - this.x0 + PAD) * S; m.height = (Math.max(...zs) - this.z0 + PAD) * S; const g = m.getContext('2d'); g.lineCap = g.lineJoin = 'round';
    for (const [grow, col] of [[4, '#0c161d'], [0, null]]) for (const k of [0, 1, 2, 3]) for (const [cls, q] of roads) { if (cls !== k) continue; g.strokeStyle = col || ['#6d7f8b', '#8fa2ae', '#c3d0d8', '#f0d08a'][k]; g.lineWidth = [3, 5, 8, 11][k] * S + grow; g.beginPath(); q.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x - this.x0) * S, (z - this.z0) * S)); g.stroke(); }
  }
  // view: which way is up. marks: [x, z, colour, size, keep at the edge]
  draw(x, z, view, yaw, marks, zoom) {
    const { g, c } = this, w = c.width, h = w / 2, k = zoom / S; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, w); g.save(); g.beginPath(); g.arc(h, h, h - 3, 0, 7); g.clip(); g.fillStyle = '#22323d'; g.fillRect(0, 0, w, w);
    g.translate(h, h); g.rotate(view + Math.PI); g.scale(k, k); g.drawImage(this.sheet, -(x - this.x0) * S, -(z - this.z0) * S); g.restore();
    const s = Math.sin(view), q = Math.cos(view); for (const [mx, mz, col, r, edge] of marks) { const dx = mx - x, dz = mz - z; let u = (-dx * q + dz * s) * zoom, v = -(dx * s + dz * q) * zoom; const d = Math.hypot(u, v), lim = h - 11; if (d > lim) { if (!edge) continue; u *= lim / d; v *= lim / d; } g.fillStyle = col; g.strokeStyle = '#0c161d'; g.lineWidth = 2; g.beginPath(); g.arc(h + u, h + v, r, 0, 7); g.fill(); g.stroke(); }
    g.save(); g.translate(h, h); g.rotate(-(yaw - view)); g.fillStyle = '#fff'; g.strokeStyle = '#0c161d'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -12); g.lineTo(8.5, 9); g.lineTo(0, 4.5); g.lineTo(-8.5, 9); g.closePath(); g.fill(); g.stroke(); g.restore(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(h, h, h - 2.5, 0, 7); g.stroke();
  }
}
