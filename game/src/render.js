// Ring Runner: Coastal Flight — the renderer.
//
// Everything is drawn with Canvas 2D from the same analytic world the
// flight model flies over: a shaded heightfield mesh for the islands, a
// flat sea, the runway strip with threshold markings, glowing mission
// rings, scattered trees and houses, landmarks, and a built-up polygon
// aircraft with a spinning prop. Sky, sun and drifting clouds share one
// coastal palette so terrain and sky read as a single place. Polygons
// are painter-sorted far to near each frame.

import { PALETTE, WORLD } from './config.js';
import { LANDMARKS, isOverRunway, runwaySurfaceY, terrainHeight } from './world.js';
import { VIEW_COCKPIT, projectPoint } from './camera.js';

const GRID_STEP = 85; // metres between terrain vertices
const GRID_RADIUS = 13; // vertices each way from the camera cell

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

// Distance fog: far quads melt into the horizon colour so the mesh edge
// and the sea grid never show as hard lines.
function fogged(rgb, depth) {
  const t = Math.min(0.82, Math.max(0, (depth - 700) / 2600));
  if (t <= 0) return rgb;
  const m = rgb.match(/\d+/g).map(Number);
  const fog = [191, 227, 242];
  const mix = m.map((v, i) => Math.round(v + (fog[i] - v) * t));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}

function terrainColour(height, slope) {
  if (height < 1.2) return PALETTE.sand;
  if (height < 55) return PALETTE.grassLow;
  if (height < 105) return PALETTE.grassHigh;
  if (height < 150) return slope > 0.55 ? PALETTE.rock : PALETTE.grassHigh;
  return PALETTE.snow;
}

function drawSky(ctx, w, h, camera) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyHorizon);
  grad.addColorStop(1, PALETTE.seaShallow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Sun: a soft disc placed by heading so turns move it across the sky.
  const sun = projectPoint(camera, camera.x + Math.sin(0.8) * 4000, camera.y + 1500, camera.z + Math.cos(0.8) * 4000);
  if (sun) {
    const sx = w / 2 + sun.x * (h / 2);
    const sy = h / 2 + sun.y * (h / 2);
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 130);
    glow.addColorStop(0, PALETTE.sunCore);
    glow.addColorStop(0.25, 'rgba(255,240,190,0.55)');
    glow.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 140, sy - 140, 280, 280);
  }
}

function drawClouds(ctx, w, h, camera, time) {
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (let i = 0; i < 26; i++) {
    const cx = ((i * 1733) % 8000) - 4000 + Math.sin(time * 0.01 + i) * 30;
    const cz = ((i * 2917) % 8000) - 4000;
    const cy = 420 + ((i * 389) % 220);
    const p = projectPoint(camera, cx, cy, cz);
    if (!p || p.depth > 5200) continue;
    const sx = w / 2 + p.x * (h / 2);
    const sy = h / 2 + p.y * (h / 2);
    const size = Math.max(10, 1500 * p.scale);
    ctx.beginPath();
    ctx.ellipse(sx, sy, size * 1.6, size * 0.62, 0, 0, Math.PI * 2);
    ctx.ellipse(sx - size * 0.75, sy + size * 0.14, size * 1.05, size * 0.5, 0, 0, Math.PI * 2);
    ctx.ellipse(sx + size * 0.85, sy + size * 0.12, size * 1.15, size * 0.52, 0, 0, Math.PI * 2);
    ctx.ellipse(sx + size * 0.1, sy - size * 0.3, size * 0.9, size * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function screenPoint(camera, w, h, wx, wy, wz) {
  const p = projectPoint(camera, wx, wy, wz);
  if (!p) return null;
  return { x: w / 2 + p.x * (h / 2), y: h / 2 + p.y * (h / 2), depth: p.depth, scale: p.scale };
}

function drawPolygon(ctx, points, fill) {
  if (points.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawTerrain(ctx, w, h, camera) {
  const cellX = Math.round(camera.x / GRID_STEP);
  const cellZ = Math.round(camera.z / GRID_STEP);
  const quads = [];
  for (let gz = cellZ - GRID_RADIUS; gz < cellZ + GRID_RADIUS; gz++) {
    for (let gx = cellX - GRID_RADIUS; gx < cellX + GRID_RADIUS; gx++) {
      const x0 = gx * GRID_STEP;
      const z0 = gz * GRID_STEP;
      const corners = [
        [x0, z0],
        [x0 + GRID_STEP, z0],
        [x0 + GRID_STEP, z0 + GRID_STEP],
        [x0, z0 + GRID_STEP],
      ];
      const heights = corners.map(([x, z]) => terrainHeight(x, z));
      const avg = (heights[0] + heights[1] + heights[2] + heights[3]) / 4;
      const slope = Math.max(...heights) - Math.min(...heights);
      const pts = corners.map(([x, z], i) => screenPoint(camera, w, h, x, Math.max(heights[i], -2), z));
      if (pts.some((p) => !p)) continue;
      const depth = Math.max(...pts.map((p) => p.depth));
      // Patchwork fields: a per-cell tint so the island reads as farmed
      // and forested land rather than one flat sheet.
      const tint = 0.9 + ((gx * 73856093 ^ gz * 19349663) % 100) / 500;
      quads.push({ pts, avg, slope, depth, tint });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    if (q.avg < 0.4) {
      drawPolygon(ctx, q.pts, fogged(shade(PALETTE.seaShallow, 1), q.depth));
    } else {
      const light = (0.86 + Math.min(0.22, q.slope / 160)) * q.tint;
      drawPolygon(ctx, q.pts, fogged(shade(terrainColour(q.avg, q.slope / GRID_STEP), light), q.depth));
    }
  }
}

function drawRunway(ctx, w, h, camera) {
  const rw = WORLD.runway;
  const y = runwaySurfaceY() + 0.15;
  const halfL = rw.length / 2;
  const halfW = rw.width / 2;
  const strip = [
    screenPoint(camera, w, h, rw.x - halfW, y, rw.z - halfL),
    screenPoint(camera, w, h, rw.x + halfW, y, rw.z - halfL),
    screenPoint(camera, w, h, rw.x + halfW, y, rw.z + halfL),
    screenPoint(camera, w, h, rw.x - halfW, y, rw.z + halfL),
  ];
  drawPolygon(ctx, strip, PALETTE.runway);
  // Centreline dashes and threshold bars.
  for (let d = -halfL + 40; d < halfL - 40; d += 70) {
    const dash = [
      screenPoint(camera, w, h, rw.x - 1.4, y + 0.1, rw.z + d),
      screenPoint(camera, w, h, rw.x + 1.4, y + 0.1, rw.z + d),
      screenPoint(camera, w, h, rw.x + 1.4, y + 0.1, rw.z + d + 34),
      screenPoint(camera, w, h, rw.x - 1.4, y + 0.1, rw.z + d + 34),
    ];
    drawPolygon(ctx, dash, PALETTE.runwayMark);
  }
  for (const end of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      const bar = [
        screenPoint(camera, w, h, rw.x + i * 5.4 - 1.8, y + 0.1, rw.z + end * (halfL - 26)),
        screenPoint(camera, w, h, rw.x + i * 5.4 + 1.8, y + 0.1, rw.z + end * (halfL - 26)),
        screenPoint(camera, w, h, rw.x + i * 5.4 + 1.8, y + 0.1, rw.z + end * (halfL - 8)),
        screenPoint(camera, w, h, rw.x + i * 5.4 - 1.8, y + 0.1, rw.z + end * (halfL - 8)),
      ];
      drawPolygon(ctx, bar, PALETTE.runwayMark);
    }
  }
  // Edge lights so the strip reads from altitude.
  ctx.fillStyle = '#ffd76a';
  for (let d = -halfL; d <= halfL; d += 75) {
    for (const side of [-1, 1]) {
      const p = screenPoint(camera, w, h, rw.x + side * (halfW + 3), y + 1, rw.z + d);
      if (!p) continue;
      const r = Math.max(1.4, 26 * p.scale);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRings(ctx, w, h, camera, mission, time) {
  const rings = mission.rings;
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    const centre = screenPoint(camera, w, h, ring.x, ring.y, ring.z);
    if (!centre) continue;
    const radiusPx = Math.max(3, ring.r * centre.scale * (h / 2) * 0.9);
    const isNext = i === mission.nextRing && !mission.complete;
    const done = i < mission.nextRing || mission.complete;
    const colour = done ? PALETTE.ringDone : isNext ? PALETTE.ringNext : PALETTE.ringTodo;
    ctx.save();
    ctx.globalAlpha = done ? 0.45 : 0.95;
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(2, radiusPx * 0.09);
    if (isNext) {
      ctx.shadowColor = colour;
      ctx.shadowBlur = 18 + Math.sin(time * 4) * 6;
    }
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radiusPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (isNext) {
      ctx.fillStyle = colour;
      ctx.font = `bold ${Math.max(11, radiusPx * 0.32)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), centre.x, centre.y + radiusPx * 0.12);
    }
  }
}

function drawScenery(ctx, w, h, camera, scenery, time) {
  const items = [];
  for (const item of scenery) {
    const p = screenPoint(camera, w, h, item.x, item.y, item.z);
    if (!p || p.depth > 2600) continue;
    items.push({ item, p });
  }
  items.sort((a, b) => b.p.depth - a.p.depth);
  for (const { item, p } of items) {
    const s = Math.max(2, 130 * p.scale * item.scale);
    if (item.kind === 'tree') {
      ctx.fillStyle = '#2f6b35';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s * 1.5);
      ctx.lineTo(p.x - s * 0.55, p.y);
      ctx.lineTo(p.x + s * 0.55, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(p.x - s * 0.08, p.y - s * 0.18, s * 0.16, s * 0.2);
    } else {
      ctx.fillStyle = '#e8e2d4';
      ctx.fillRect(p.x - s * 0.6, p.y - s * 0.7, s * 1.2, s * 0.7);
      ctx.fillStyle = '#b5523c';
      ctx.beginPath();
      ctx.moveTo(p.x - s * 0.72, p.y - s * 0.7);
      ctx.lineTo(p.x, p.y - s * 1.15);
      ctx.lineTo(p.x + s * 0.72, p.y - s * 0.7);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Lighthouse on the headland with a rotating beam.
  const lh = LANDMARKS.lighthouse;
  const lhY = Math.max(terrainHeight(lh.x, lh.z), 0);
  const lp = screenPoint(camera, w, h, lh.x, lhY, lh.z);
  if (lp && lp.depth < 4000) {
    const s = Math.max(3, 90 * lp.scale);
    ctx.fillStyle = '#f2f2ea';
    ctx.fillRect(lp.x - s * 0.16, lp.y - s * 1.5, s * 0.32, s * 1.5);
    ctx.fillStyle = '#d64545';
    ctx.fillRect(lp.x - s * 0.16, lp.y - s * 1.1, s * 0.32, s * 0.28);
    ctx.fillRect(lp.x - s * 0.16, lp.y - s * 0.5, s * 0.32, s * 0.28);
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.arc(lp.x, lp.y - s * 1.58, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wind turbines on the ridge, blades turning.
  for (const t of LANDMARKS.turbines) {
    const ty = Math.max(terrainHeight(t.x, t.z), 0);
    const tp = screenPoint(camera, w, h, t.x, ty, t.z);
    if (!tp || tp.depth > 4000) continue;
    const s = Math.max(3, 110 * tp.scale);
    ctx.strokeStyle = '#eef3f6';
    ctx.lineWidth = Math.max(1, s * 0.05);
    ctx.beginPath();
    ctx.moveTo(tp.x, tp.y);
    ctx.lineTo(tp.x, tp.y - s * 1.4);
    ctx.stroke();
    const hubY = tp.y - s * 1.4;
    for (let b = 0; b < 3; b++) {
      const a = time * 1.4 + (b * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(tp.x, hubY);
      ctx.lineTo(tp.x + Math.cos(a) * s * 0.55, hubY + Math.sin(a) * s * 0.55);
      ctx.stroke();
    }
  }
  // Sailboats in the channel.
  for (const boat of LANDMARKS.boats) {
    const bp = screenPoint(camera, w, h, boat.x, 0, boat.z);
    if (!bp || bp.depth > 3500) continue;
    const s = Math.max(2, 70 * bp.scale);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(bp.x, bp.y - s * 1.1);
    ctx.lineTo(bp.x, bp.y);
    ctx.lineTo(bp.x + s * 0.7, bp.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#37424e';
    ctx.fillRect(bp.x - s * 0.5, bp.y, s * 1.1, s * 0.16);
  }
}

// The aircraft as a small polygon model: fuselage, wing, tail and a prop
// disc, projected from its own attitude so banks and pitches read true.
function drawAircraft(ctx, w, h, camera, plane) {
  const sinH = Math.sin(plane.heading);
  const cosH = Math.cos(plane.heading);
  const sinP = Math.sin(plane.pitch);
  const cosP = Math.cos(plane.pitch);
  const sinR = Math.sin(plane.roll);
  const cosR = Math.cos(plane.roll);
  function local(x, y, z) {
    // Roll around Z (forward), pitch around X, heading around Y. The
    // model is drawn at 1.35x true size so the aircraft reads clearly in
    // the chase view at screenshot scale.
    const S = 1.35;
    x *= S;
    y *= S;
    z *= S;
    const x1 = x * cosR - y * sinR;
    const y1 = x * sinR + y * cosR;
    const y2 = y1 * cosP - z * sinP;
    const z2 = y1 * sinP + z * cosP;
    const wx = plane.x + x1 * cosH + z2 * sinH;
    const wz = plane.z - x1 * sinH + z2 * cosH;
    return screenPoint(camera, w, h, wx, plane.y + y2, wz);
  }
  const nose = local(0, 0.15, 3.6);
  const tail = local(0, 0.55, -3.4);
  const wingL = local(-5.4, 0.25, 0.55);
  const wingR = local(5.4, 0.25, 0.55);
  const wingBackL = local(-5.4, 0.25, -0.75);
  const wingBackR = local(5.4, 0.25, -0.75);
  const rootL = local(-0.62, 0.32, 0.55);
  const rootR = local(0.62, 0.32, 0.55);
  const rootBackL = local(-0.62, 0.32, -0.75);
  const rootBackR = local(0.62, 0.32, -0.75);
  const finTop = local(0, 1.95, -3.3);
  const finFront = local(0, 0.75, -2.1);
  const tailL = local(-2.0, 0.55, -3.35);
  const tailR = local(2.0, 0.55, -3.35);
  const bodyTop = local(0, 0.95, 0.9);
  const bodyLow = local(0, -0.55, 0.7);
  const paint = '#e8641e';
  const paintDark = '#b34a12';
  const cream = '#f5efe0';
  // Tailplane and fin first (farthest from a chase camera), then wings as
  // proper quads with a root chord, then the fuselage over the middle.
  drawPolygon(ctx, [tailL, tailR, tail], cream);
  drawPolygon(ctx, [tail, finTop, finFront], cream);
  drawPolygon(ctx, [wingL, wingBackL, rootBackL, rootL], paintDark);
  drawPolygon(ctx, [wingR, rootR, rootBackR, wingBackR], paintDark);
  drawPolygon(ctx, [wingL, wingR, rootR, rootL], cream);
  drawPolygon(ctx, [tail, bodyTop, nose, bodyLow], paint);
  drawPolygon(ctx, [bodyTop, nose, rootR], cream);
  drawPolygon(ctx, [bodyTop, rootL, nose], cream);
  // Canopy glint and prop disc.
  const canopy = local(0, 1.0, 1.1);
  if (canopy) {
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath();
    ctx.arc(canopy.x, canopy.y, Math.max(1.5, 14 * canopy.scale), 0, Math.PI * 2);
    ctx.fill();
  }
  const prop = local(0, 0.2, 3.6);
  if (prop) {
    const r = Math.max(2, 42 * prop.scale);
    ctx.strokeStyle = 'rgba(30,30,34,0.55)';
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath();
    ctx.arc(prop.x, prop.y, r, plane.propAngle, plane.propAngle + Math.PI * 1.6);
    ctx.stroke();
  }
}

function drawCockpitFrame(ctx, w, h) {
  // Dashboard silhouette and window posts; the lit instruments themselves
  // are drawn by hud.js on top of this frame.
  ctx.fillStyle = '#141a20';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.78);
  ctx.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.78);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0d1116';
  ctx.fillRect(0, 0, w * 0.045, h);
  ctx.fillRect(w * 0.955, 0, w * 0.045, h);
  ctx.fillRect(0, 0, w, h * 0.035);
  ctx.fillStyle = 'rgba(120,200,255,0.10)';
  ctx.fillRect(w * 0.045, h * 0.035, w * 0.91, h * 0.62);
}

// Draws one frame of the world (no HUD). `scene` bundles the state the
// renderer needs so main.js stays a thin loop.
export function drawWorld(ctx, w, h, scene) {
  const { camera, plane, mission, scenery, time } = scene;
  drawSky(ctx, w, h, camera);
  drawClouds(ctx, w, h, camera, time);
  drawTerrain(ctx, w, h, camera);
  drawRunway(ctx, w, h, camera);
  drawScenery(ctx, w, h, camera, scenery, time);
  drawRings(ctx, w, h, camera, mission, time);
  if (camera.view !== VIEW_COCKPIT) drawAircraft(ctx, w, h, camera, plane);
  if (camera.view === VIEW_COCKPIT) drawCockpitFrame(ctx, w, h);
}
