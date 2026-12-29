// How a vehicle of a given size lies on the land: height of its middle, and tilt.
// City streets are level, so there it costs next to nothing.
const REST = { y: 0, pitch: 0, roll: 0, gx: 0, gz: 0 };
export function lie(world, x, z, yaw, half = 1.3, side = 0.7) {
  if (world.flat(x, z)) return REST;
  const s = Math.sin(yaw), c = Math.cos(yaw), b = (f, r) => world.baseAt(x + s * f - c * r, z + c * f + s * r), F = b(half, 0), B = b(-half, 0), R = b(0, side), L = b(0, -side), up = (F - B) / (2 * half), out = (L - R) / (2 * side);
  return { y: (F + B + R + L) / 4, pitch: -Math.atan(up), roll: Math.atan(out), gx: up * s + out * c, gz: up * c - out * s }; // gx, gz: how steeply the land rises to the east and south
}
export const G = 9.81;
