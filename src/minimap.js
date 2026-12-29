// The round map: roads drawn once on a sheet, then turned under the player.
const S = 0.62, PAD = 90; // pixels per metre on the sheet
export class Minimap {
  constructor(canvas, world) {
    this.c = canvas; this.g = canvas.getContext('2d'); const roads = world.roads.map(([, , cls, , , p]) => { const q = []; for (let i = 0; i < p.length; i += 2) q.push([p[i] / 100, p[i + 1] / 100]); return [cls, q]; }), all = roads.flatMap((r) => r[1]), xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
    this.x0 = Math.min(...xs) - PAD; this.z0 = Math.min(...zs) - PAD; const m = this.sheet = document.createElement('canvas'); m.width = (Math.max(...xs) - this.x0 + PAD) * S; m.height = (Math.max(...zs) - this.z0 + PAD) * S; const g = m.getContext('2d'); g.lineCap = g.lineJoin = 'round'; if (world.plan) this.#land(g, m, world);
    for (const [grow, col] of [[4, '#0c161d'], [0, null]]) for (const k of [0, 1, 2, 3]) for (const [cls, q] of roads) { if (cls !== k) continue; g.strokeStyle = col || ['#6d7f8b', '#8fa2ae', '#c3d0d8', '#f0d08a'][k]; g.lineWidth = [3, 5, 8, 11][k] * S + grow; g.beginPath(); q.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x - this.x0) * S, (z - this.z0) * S)); g.stroke(); }
  }
  #land(g, m, world) { // sea, sand and hills under the roads
    const K = 12, w = Math.ceil(m.width / S / K), h = Math.ceil(m.height / S / K), c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'), im = q.createImageData(w, h), P = world.plan;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = this.x0 + (i + 0.5) * K, z = this.z0 + (j + 0.5) * K, y = P.ground(x, z), s = Math.max(-0.4, Math.min(0.4, (P.ground(x - 9, z - 9) - P.ground(x + 9, z + 9)) / 22)), sea = world.waterAt(x, z) > 0, sand = !sea && world.surfaceAt(x, z) === 1, C = sea ? [26, 78, 104] : sand ? [150, 131, 92] : P.inTown(x, z) ? [34, 50, 61] : [44 + y * 0.32, 66 + y * 0.12, 48 + y * 0.18]; C.forEach((v, e) => { im.data[(j * w + i) * 4 + e] = v * (sea ? 1 : 1 + s); }); im.data[(j * w + i) * 4 + 3] = 255; }
    q.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w * K * S, h * K * S);
  }
  // view: which way is up. marks: [x, z, colour, size, keep at the edge]
  draw(x, z, view, yaw, marks, zoom) {
    const { g, c } = this, w = c.width, h = w / 2, k = zoom / S; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, w); g.save(); g.beginPath(); g.arc(h, h, h - 3, 0, 7); g.clip(); g.fillStyle = '#22323d'; g.fillRect(0, 0, w, w);
    g.translate(h, h); g.rotate(view + Math.PI); g.scale(k, k); g.drawImage(this.sheet, -(x - this.x0) * S, -(z - this.z0) * S); g.restore();
    const s = Math.sin(view), q = Math.cos(view); for (const [mx, mz, col, r, edge] of marks) { const dx = mx - x, dz = mz - z; let u = (-dx * q + dz * s) * zoom, v = -(dx * s + dz * q) * zoom; const d = Math.hypot(u, v), lim = h - 11; if (d > lim) { if (!edge) continue; u *= lim / d; v *= lim / d; } g.fillStyle = col; g.strokeStyle = '#0c161d'; g.lineWidth = 2; g.beginPath(); g.arc(h + u, h + v, r, 0, 7); g.fill(); g.stroke(); }
    g.save(); g.translate(h, h); g.rotate(-(yaw - view)); g.fillStyle = '#fff'; g.strokeStyle = '#0c161d'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -12); g.lineTo(8.5, 9); g.lineTo(0, 4.5); g.lineTo(-8.5, 9); g.closePath(); g.fill(); g.stroke(); g.restore(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(h, h, h - 2.5, 0, 7); g.stroke();
  }
}
