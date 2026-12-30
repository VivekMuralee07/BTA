// 2D collision world (x east, z south, metres). Walls are line segments, so
// real building footprints of any shape plug straight in. A uniform grid keeps
// lookups cheap however large the map is.
const CELL = 8;
const key = (i, j) => i * 100003 + j;

export class CollisionWorld {
  // floor: which storey the question is about. Walls marked with a storey exist only there; a wall marked open is a doorway
  constructor() { this.grid = new Map(); this.stamp = 0; this.floor = 0; }

  #insert(item, x0, z0, x1, z1) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const k = key(i, j);
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(item);
      }
  }

  addSegment(ax, az, bx, bz, height = 10, lv) {
    const s = { ax, az, bx, bz, r: 0, height, lv, open: false, seen: 0 };
    this.#insert(s, Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)); return s;
  }

  addPolygon(pts, height = 10, lv) {
    if (pts.length === 2) { this.addSegment(...pts[0], ...pts[1], height, lv); return; }
    pts.forEach(([x, z], i) => {
      const [nx, nz] = pts[(i + 1) % pts.length];
      this.addSegment(x, z, nx, nz, height, lv);
    });
  }

  addRect(x0, z0, x1, z1, height) {
    this.addPolygon([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], height);
  }

  addCircle(x, z, r, height = 5, lv) { // a zero-length segment with thickness
    this.#insert({ ax: x, az: z, bx: x, bz: z, r, height, lv, open: false, seen: 0 }, x - r, z - r, x + r, z + r);
  }

  #near(x0, z0, x1, z1, fn) {
    const stamp = ++this.stamp;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const cell = this.grid.get(key(i, j));
        if (!cell) continue;
        for (const s of cell) if (s.seen !== stamp) { s.seen = stamp; if (!s.open && (s.lv === undefined || s.lv === this.floor)) fn(s); }
      }
  }

  // Calls hit(nx, nz, depth) for each wall the circle overlaps.
  // Things lower than minHeight are left out: people can step over a divider.
  circle(x, z, r, hit, minHeight = 0) {
    this.#near(x - r, z - r, x + r, z + r, (s) => {
      if (s.height < minHeight) return;
      const ex = s.bx - s.ax, ez = s.bz - s.az, len2 = ex * ex + ez * ez;
      const t = len2 ? Math.min(1, Math.max(0, ((x - s.ax) * ex + (z - s.az) * ez) / len2)) : 0;
      const dx = x - (s.ax + ex * t), dz = z - (s.az + ez * t);
      const d = Math.hypot(dx, dz), depth = r + s.r - d;
      if (depth > 0 && d > 1e-6) hit(dx / d, dz / d, depth);
    });
  }

  // Move a person from a to b in short steps, sliding along walls. The way
  // taken can never cross a wall, however long the step or low the frame rate.
  walk(ax, az, bx, bz, r, minHeight = 0.4) {
    const n = Math.min(40, Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (r * 0.5)))), dx = (bx - ax) / n, dz = (bz - az) / n; let x = ax, z = az;
    for (let i = 0; i < n; i++) {
      let px = x + dx, pz = z + dz;
      for (let k = 0; k < 3; k++) { let hit = false; this.circle(px, pz, r, (nx, nz, d) => { if (d < 0.002) return; hit = true; px += nx * d; pz += nz * d; }, minHeight); if (!hit) break; }
      if ((px !== x || pz !== z) && this.clearFraction(x, z, px, pz, minHeight) < 1) break;
      x = px; z = pz;
    }
    return [x, z];
  }

  // Fraction (0..1) of the way from a to b before a wall taller than minHeight.
  // How many tree trunks and posts stand within `pad` of the line from a to b
  trunks(ax, az, bx, bz, pad) {
    let n = 0; const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1e-6;
    this.#near(Math.min(ax, bx) - 1, Math.min(az, bz) - 1, Math.max(ax, bx) + 1, Math.max(az, bz) + 1, (s) => { if (!s.r || s.height < 1.5) return; const x = s.ax ?? s.x, z = s.az ?? s.z, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < s.r + pad) n++; }); return n;
  }
  // Thin things such as trees are ignored so the camera does not jitter.
  clearFraction(ax, az, bx, bz, minHeight) {
    let best = 1;
    const dx = bx - ax, dz = bz - az;
    this.#near(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), (s) => {
      if (s.r || s.height < minHeight) return;
      const ex = s.bx - s.ax, ez = s.bz - s.az, den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) return;
      const t = ((s.ax - ax) * ez - (s.az - az) * ex) / den;
      const u = ((s.ax - ax) * dz - (s.az - az) * dx) / den;
      if (t >= 0 && t < best && u >= 0 && u <= 1) best = t;
    });
    return best;
  }
}
