// Moves shared by the player and everyone else. Times in seconds.
// hit: when the fist or foot arrives, push: metres per second given to the other,
// high: where it lands above the ground, cost: breath used, limb: what reaches out
export const MOVES = {
  punchL: { hit: 0.15, end: 0.36, dmg: 0.6, push: 1.1, reach: 1.3, high: 1.5, cost: 7, limb: 'L' },
  punchR: { hit: 0.24, end: 0.5, dmg: 0.95, push: 1.9, reach: 1.32, high: 1.52, cost: 11, limb: 'R' },
  hook: { hit: 0.27, end: 0.58, dmg: 1.15, push: 1.8, reach: 1.2, high: 1.52, cost: 13, limb: 'L', side: 1 },
  gut: { hit: 0.24, end: 0.54, dmg: 0.9, push: 1.4, reach: 1.2, high: 1.08, cost: 11, limb: 'R' },
  upper: { hit: 0.37, end: 0.78, dmg: 1.7, push: 2.7, reach: 1.15, high: 1.55, cost: 21, limb: 'R', heavy: true },
  lowkick: { hit: 0.27, end: 0.62, dmg: 0.8, push: 1.2, reach: 1.45, high: 0.5, cost: 12, foot: 'R' },
  kick: { hit: 0.37, end: 0.82, dmg: 1.5, push: 4.2, reach: 1.55, high: 1.1, cost: 22, foot: 'R', heavy: true },
};
export function startMove(a, name) {
  const m = MOVES[name], slow = (a.st ?? 100) < 25 ? 1.25 : 1; a.st = Math.max(0, (a.st ?? 100) - m.cost);
  a.act = { name, t: 0, hit: m.hit, end: m.end, done: false, rate: 1 / slow };
}

// The blow counts only if the other is really within reach and in front
export function strike(a, b, name, power, land) {
  const m = MOVES[name], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-4, face = (dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) / d;
  if (Math.abs((b.y || 0) - (a.y || 0)) > 1.3 || d > m.reach || face < 0.55) return false; const tired = 0.55 + 0.45 * Math.min(1, (a.st ?? 100) / 35);
  land(power * m.dmg * tired * (0.85 + Math.random() * 0.3), dx / d, dz / d, m.push * tired); return true;
}
// Does a raised guard meet a blow coming along (dx, dz)?
export const guarded = (w, dx, dz) => w.guard > 0 && -(dx * Math.sin(w.yaw) + dz * Math.cos(w.yaw)) > 0.35;
