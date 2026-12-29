// Moves shared by the player and everyone else. Times in seconds.
// hit: when the fist or foot arrives, push: metres per second given to the other
export const MOVES = {
  punchL: { hit: 0.15, end: 0.36, dmg: 0.75, push: 1.6, reach: 1.3 },
  punchR: { hit: 0.24, end: 0.47, dmg: 1.05, push: 2.6, reach: 1.32 },
  kick: { hit: 0.31, end: 0.64, dmg: 1.5, push: 4.4, reach: 1.5 },
};
export function startMove(a, name) { const m = MOVES[name]; a.act = { name, t: 0, hit: m.hit, end: m.end, done: false }; }

// The blow counts only if the other is really within reach and in front
export function strike(a, b, name, power, land) {
  const m = MOVES[name], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-4, face = (dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) / d;
  if (d > m.reach || face < 0.55) return false;
  land(power * m.dmg * (0.85 + Math.random() * 0.3), dx / d, dz / d, m.push); return true;
}
