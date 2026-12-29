import * as THREE from 'three';

// Seeded random numbers, so the world is identical on every load.
export function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function make(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

function speckle(g, s, n, seed, lo, hi, alpha) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const v = Math.floor(lo + r() * (hi - lo));
    g.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
  }
}

export const asphalt = () => make(512, (g, s) => {
  g.fillStyle = '#55575a'; g.fillRect(0, 0, s, s); speckle(g, s, 15000, 1, 45, 150, 0.35);
});
export const paving = () => make(256, (g, s) => {
  g.fillStyle = '#b3aba0'; g.fillRect(0, 0, s, s); speckle(g, s, 4000, 2, 110, 220, 0.2);
  g.strokeStyle = '#7d766c'; g.lineWidth = 3;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.strokeRect(i * 64 + (j % 2) * 32, j * 64, 64, 64);
});
export const earth = () => make(256, (g, s) => {
  g.fillStyle = '#93785a'; g.fillRect(0, 0, s, s); speckle(g, s, 5000, 3, 70, 190, 0.18);
});
// One window bay, one storey: 3.4 m by 3.1 m
export const facade = () => make(256, (g, s) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); speckle(g, s, 2500, 4, 190, 255, 0.25);
  g.fillStyle = '#d5d2cc'; g.fillRect(0, s - 12, s, 12);
  g.fillStyle = '#c9c5bd'; g.fillRect(48, 52, 160, 12);          // sunshade
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(56, 64, 144, 12);  // and its shade
  g.fillStyle = '#f0ede6'; g.fillRect(56, 70, 144, 120);
  const sky = g.createLinearGradient(0, 74, 0, 186); sky.addColorStop(0, '#2b3b47'); sky.addColorStop(1, '#5d7484');
  g.fillStyle = sky; g.fillRect(64, 78, 60, 104); g.fillRect(132, 78, 60, 104);
  g.strokeStyle = '#1d2429'; g.lineWidth = 2;
  for (let x = 74; x < 192; x += 13) { g.beginPath(); g.moveTo(x, 78); g.lineTo(x, 182); g.stroke(); }
});
// One shop bay, 3.4 m wide and 3.4 m high: glass or a rolling shutter
export const shopfront = () => make(512, (g, s) => {
  g.fillStyle = '#d9d4ca'; g.fillRect(0, 0, s, s);
  const h = s / 2;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const x = i * h, y = j * h;
    if ((i + j) % 2) {
      g.fillStyle = '#8b9499'; g.fillRect(x + 18, y + 60, h - 36, h - 60);
      g.fillStyle = '#6d767b'; for (let k = y + 64; k < y + h; k += 10) g.fillRect(x + 18, k, h - 36, 3);
    } else {
      g.fillStyle = '#26323a'; g.fillRect(x + 18, y + 60, h - 36, h - 72);
      g.fillStyle = '#d8b26a'; g.fillRect(x + 30, y + 76, h - 60, 40);
      g.fillStyle = '#e8e4da'; g.fillRect(x + h / 2 - 3, y + 60, 6, h - 72);
    }
  }
});
