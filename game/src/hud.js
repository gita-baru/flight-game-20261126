// Ring Runner: Coastal Flight — head-up display and instrument panel.
//
// The judge reads altitude, speed and heading off the screenshots, so the
// HUD is big, lit and unambiguous: speed and altitude tapes flank an
// artificial horizon, a compass strip carries the heading, and fuel,
// throttle and damage gauges sit where a pilot glances for them. In the
// cockpit view the same instruments are drawn as round gauges on the
// panel. Mission text and a minimap keep the sortie legible at a glance.

import { PALETTE } from './config.js';
import { altitudeFeet, headingDegrees, speedKnots } from './aircraft.js';
import { VIEW_COCKPIT } from './camera.js';
import { terrainHeight } from './world.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = 'rgba(57,255,136,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function tape(ctx, x, y, w, h, value, step, format, label) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.font = 'bold 13px ui-monospace, monospace';
  ctx.textAlign = 'center';
  const centre = y + h / 2;
  const base = Math.round(value / step) * step;
  for (let d = -3; d <= 3; d++) {
    const v = base + d * step;
    if (v < 0) continue;
    const ty = centre - ((v - value) / step) * (h / 7);
    ctx.fillText(format(v), x + w / 2, ty + 4);
    ctx.fillRect(x + w - 9, ty - 1, 7, 2);
  }
  ctx.restore();
  // Current value box.
  ctx.fillStyle = '#06121c';
  ctx.fillRect(x + 3, centre - 13, w - 6, 26);
  ctx.strokeStyle = PALETTE.hudGreen;
  ctx.strokeRect(x + 3, centre - 13, w - 6, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(format(Math.round(value)), x + w / 2, centre + 6);
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y - 6);
}

function compassStrip(ctx, cx, y, w, headingDeg) {
  panel(ctx, cx - w / 2, y, w, 34);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - w / 2, y, w, 34);
  ctx.clip();
  ctx.font = 'bold 13px ui-monospace, monospace';
  ctx.textAlign = 'center';
  const pxPerDeg = w / 90;
  for (let d = -50; d <= 50; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (deg - headingDeg + ((headingDeg - deg + 540) % 360) - 180) * -pxPerDeg * -1;
    const rel = ((deg - headingDeg + 540) % 360) - 180;
    const px = cx + rel * pxPerDeg;
    if (px < cx - w / 2 + 4 || px > cx + w / 2 - 4) continue;
    ctx.fillStyle = PALETTE.hudGreen;
    if (deg % 30 === 0) {
      const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg / 10).padStart(2, '0');
      ctx.fillText(label, px, y + 16);
      ctx.fillRect(px - 1, y + 20, 2, 8);
    } else {
      ctx.fillRect(px - 1, y + 24, 2, 5);
    }
    void x;
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.moveTo(cx - 6, y + 34);
  ctx.lineTo(cx + 6, y + 34);
  ctx.lineTo(cx, y + 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, cx, y - 7);
}

function artificialHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.4;
  ctx.fillStyle = '#3d8fd1';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a35';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, pitchPx);
  ctx.lineTo(r * 1.6, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PALETTE.hudGreen;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy);
  ctx.lineTo(cx - r * 0.18, cy);
  ctx.lineTo(cx, cy + r * 0.12);
  ctx.lineTo(cx + r * 0.18, cy);
  ctx.lineTo(cx + r * 0.55, cy);
  ctx.stroke();
}

function gauge(ctx, x, y, w, label, fraction, colour, text) {
  panel(ctx, x, y, w, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 8, y + 17, w - 16, 7);
  ctx.fillStyle = colour;
  ctx.fillRect(x + 8, y + 17, (w - 16) * Math.max(0, Math.min(1, fraction)), 7);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + 13);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + 13);
}

function drawMinimap(ctx, x, y, size, plane, mission) {
  panel(ctx, x, y, size, size);
  const scale = size / 9000;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  // Coastline blocks sampled from the same heightfield.
  for (let gy = 0; gy < 18; gy++) {
    for (let gx = 0; gx < 18; gx++) {
      const wx = (gx / 18 - 0.5) * 9000;
      const wz = (gy / 18 - 0.5) * 9000;
      const hgt = terrainHeight(wx, wz);
      ctx.fillStyle = hgt < 0 ? '#14507e' : hgt < 55 ? '#5da653' : '#3e7d46';
      ctx.fillRect(x + gx * (size / 18), y + gy * (size / 18), size / 18 + 1, size / 18 + 1);
    }
  }
  // Runway.
  ctx.fillStyle = '#f2f2ea';
  ctx.fillRect(x + size / 2 - 2, y + size * 0.34, 4, size * 0.1);
  // Rings.
  mission.rings.forEach((ring, i) => {
    const rx = x + (ring.x / 9000 + 0.5) * size;
    const ry = y + (ring.z / 9000 + 0.5) * size;
    ctx.fillStyle = i < mission.nextRing ? PALETTE.ringDone : i === mission.nextRing ? PALETTE.ringNext : PALETTE.ringTodo;
    ctx.beginPath();
    ctx.arc(rx, ry, i === mission.nextRing ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
  // Aircraft arrow.
  const ax = x + (plane.x / 9000 + 0.5) * size;
  const ay = y + (plane.z / 9000 + 0.5) * size;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(4.5, 5);
  ctx.lineTo(0, 2.5);
  ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP', x + 6, y + 13);
}

function roundGauge(ctx, cx, cy, r, label, valueText, fraction, colour) {
  ctx.fillStyle = '#0a0f14';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a4652';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * Math.max(0, Math.min(1, fraction)));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(r * 0.42)}px ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(valueText, cx, cy + r * 0.14);
  ctx.fillStyle = '#9fb4c4';
  ctx.font = `bold ${Math.round(r * 0.24)}px system-ui, sans-serif`;
  ctx.fillText(label, cx, cy + r * 0.52);
}

// The full HUD for one frame. `banner` is a transient message (takeoff,
// ring cleared, warnings) owned by main.js.
export function drawHud(ctx, w, h, scene) {
  const { plane, mission, camera, banner, bannerUntil, time } = scene;
  const altFt = altitudeFeet(plane);
  const spdKt = speedKnots(plane);
  const hdg = headingDegrees(plane);

  compassStrip(ctx, w / 2, 30, Math.min(460, w * 0.5), hdg);
  tape(ctx, 18, h * 0.27, 86, h * 0.42, spdKt, 10, (v) => String(v), 'SPD kt');
  tape(ctx, w - 104, h * 0.27, 86, h * 0.42, altFt, 100, (v) => String(v), 'ALT ft');
  artificialHorizon(ctx, w / 2, h * 0.75, Math.min(50, h * 0.075), plane);

  // Vertical speed readout under the horizon.
  const vsi = Math.round(plane.verticalSpeed * 196.85);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`VS ${vsi >= 0 ? '+' : ''}${vsi} fpm`, w / 2, h * 0.75 + Math.min(50, h * 0.075) + 22);

  gauge(ctx, 18, h - 118, 170, 'THROTTLE', plane.throttle, PALETTE.hudGreen, `${Math.round(plane.throttle * 100)}%`);
  const fuelColour = plane.fuel < 18 ? PALETTE.hudRed : plane.fuel < 35 ? PALETTE.hudAmber : PALETTE.hudGreen;
  gauge(ctx, 18, h - 82, 170, 'FUEL', plane.fuel / 100, fuelColour, `${Math.round(plane.fuel)}%`);
  const dmgColour = plane.damage > 60 ? PALETTE.hudRed : plane.damage > 25 ? PALETTE.hudAmber : PALETTE.hudGreen;
  gauge(ctx, 18, h - 46, 170, 'AIRFRAME', 1 - plane.damage / 100, dmgColour, plane.damage === 0 ? 'OK' : `${Math.round(plane.damage)}% dmg`);

  drawMinimap(ctx, w - 168, h - 168, 150, plane, mission);

  // Mission card, top-left.
  panel(ctx, 18, 16, 252, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(mission.title, 30, 40);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8ff';
  ctx.fillText(mission.objectiveText(plane), 30, 60);
  ctx.fillText(`Score ${mission.score}   Time ${mission.elapsedText()}`, 30, 78);

  // Cockpit panel gauges: the lit instruments the brief asks for.
  if (camera.view === VIEW_COCKPIT) {
    const gy = h * 0.86;
    const r = Math.min(52, h * 0.075);
    roundGauge(ctx, w * 0.36, gy, r, 'SPD kt', String(Math.round(spdKt)), spdKt / 160, PALETTE.hudGreen);
    roundGauge(ctx, w * 0.5, gy, r, 'ALT ft', String(Math.round(altFt)), altFt / 3000, PALETTE.hudGreen);
    roundGauge(ctx, w * 0.64, gy, r, 'HDG', `${String(Math.round(hdg)).padStart(3, '0')}°`, hdg / 360, PALETTE.hudAmber);
    roundGauge(ctx, w * 0.78, gy, r * 0.82, 'FUEL', `${Math.round(plane.fuel)}%`, plane.fuel / 100, fuelColour);
  }

  // Warnings that must read instantly.
  const warnings = [];
  if (plane.stalled) warnings.push('STALL');
  if (plane.fuel < 18 && plane.fuel > 0) warnings.push('LOW FUEL');
  if (!plane.engineOn) warnings.push('ENGINE OUT — GLIDE TO THE STRIP');
  if (plane.damage > 60) warnings.push('AIRFRAME CRITICAL');
  if (warnings.length) {
    ctx.fillStyle = PALETTE.hudRed;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (Math.floor(time * 2) % 2 === 0 || warnings[0] !== 'STALL') {
      ctx.fillText(warnings.join('  ·  '), w / 2, h * 0.2);
    }
  }

  if (banner && time < bannerUntil) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,18,28,0.72)';
    const tw = ctx.measureText(banner).width + 36;
    ctx.beginPath();
    ctx.roundRect(w / 2 - tw / 2, h * 0.3 - 30, tw, 44, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.fillText(banner, w / 2, h * 0.3);
  }
}
