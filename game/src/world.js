// Ring Runner: Coastal Flight — the world: terrain heightfield, sea,
// runway, ring course geometry and scattered scenery.
//
// The archipelago is analytic, not stored: a few sine ridges plus two
// island falloffs give a coast the pilot can learn, and a flattened pad
// holds the runway. Because height is a pure function of (x, z), the
// renderer, the collision check and the minimap all read the same ground.

import { RINGS, WORLD } from './config.js';

// Deterministic value noise from integer lattice points. No Math.random:
// the same seed always grows the same islands, so screenshots and replays
// of a sortie match.
function latticeHash(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, z, scale, seed) {
  const gx = x / scale;
  const gz = z / scale;
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = gx - ix;
  const fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = latticeHash(ix, iz, seed);
  const b = latticeHash(ix + 1, iz, seed);
  const c = latticeHash(ix, iz + 1, seed);
  const d = latticeHash(ix + 1, iz + 1, seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

function islandFalloff(x, z, cx, cz, radius) {
  const dx = x - cx;
  const dz = z - cz;
  const dist = Math.sqrt(dx * dx + dz * dz);
  const t = Math.max(0, 1 - dist / radius);
  return t * t * (3 - 2 * t);
}

// Ground height in metres at a world point. Sea floor sits below zero;
// the runway pad is blended flat so takeoffs and landings have a home.
export function terrainHeight(x, z) {
  const main = islandFalloff(x, z, 0, 900, 3400);
  const far = islandFalloff(x, z, 1500, 2400, 1900);
  const west = islandFalloff(x, z, -1700, 600, 1500);
  const base = Math.max(main, far * 0.9, west * 0.8);
  let h = -14 + base * 150;
  h += (smoothNoise(x, z, 900, 7) - 0.5) * 90 * base;
  h += (smoothNoise(x, z, 260, 13) - 0.5) * 26 * base;
  h += (smoothNoise(x, z, 70, 29) - 0.5) * 5 * base;
  // Runway pad: flatten a strip around the strip centre line.
  const rw = WORLD.runway;
  const along = Math.abs(z - rw.z);
  const across = Math.abs(x - rw.x);
  const padAlong = rw.length / 2 + 160;
  const padAcross = rw.width / 2 + 90;
  if (along < padAlong && across < padAcross) {
    const edge = Math.max(along / padAlong, across / padAcross);
    const blend = edge < 0.72 ? 0 : (edge - 0.72) / 0.28;
    h = h * blend + 6 * (1 - blend);
  }
  return h;
}

export function isOverRunway(x, z) {
  const rw = WORLD.runway;
  return Math.abs(x - rw.x) <= rw.width / 2 && Math.abs(z - rw.z) <= rw.length / 2;
}

export function runwaySurfaceY() {
  return 6;
}

// Scenery anchors: lighthouse on the headland, a small harbour town by the
// bay, wind turbines on the ridge and sailboats in the channel. Positions
// are fixed so the coast reads the same from every camera.
export const LANDMARKS = {
  lighthouse: { x: 1250, z: -250 },
  harbour: { x: -650, z: -1050 },
  turbines: [
    { x: 700, z: 1500 },
    { x: 950, z: 1750 },
    { x: 1200, z: 2000 },
  ],
  boats: [
    { x: 400, z: -900, heading: 0.7 },
    { x: -300, z: -500, heading: -0.4 },
    { x: 900, z: 300, heading: 1.9 },
    { x: -1100, z: 300, heading: 2.6 },
  ],
};

// Trees and houses are scattered once from the same lattice hash, only on
// dry, gentle ground, so the islands look settled without a stored map.
export function scatterScenery() {
  const items = [];
  for (let i = 0; i < 900; i++) {
    const x = (latticeHash(i, 3, 41) - 0.5) * WORLD.size * 0.82;
    const z = (latticeHash(i, 9, 43) - 0.5) * WORLD.size * 0.82;
    const h = terrainHeight(x, z);
    if (h < 3 || h > 120) continue;
    if (isOverRunway(x, z)) continue;
    const slope = Math.abs(terrainHeight(x + 18, z) - h) + Math.abs(terrainHeight(x, z + 18) - h);
    if (slope > 14) continue;
    const kind = latticeHash(i, 17, 47) < 0.72 ? 'tree' : 'house';
    items.push({ x, z, y: h, kind, scale: 0.8 + latticeHash(i, 23, 53) * 0.7, spin: latticeHash(i, 31, 59) * Math.PI * 2 });
  }
  return items;
}

export function ringAt(index) {
  return RINGS[index % RINGS.length];
}

export function ringCount() {
  return RINGS.length;
}
