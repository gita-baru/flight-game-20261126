// Ring Runner: Coastal Flight — main loop and screens.
//
// Wires the parts together: input feeds the flight model, the mission
// watches the sortie, the renderer draws the world, the HUD draws the
// instruments, and the audio follows the throttle. Title, pause and
// debrief screens live here, plus the staged `?shot=` scenes the maker
// uses to take the entry screenshots from the game's own code.

import { createAircraft, stepAircraft } from './aircraft.js';
import { createAudio } from './audio.js';
import { VIEW_CHASE, VIEW_COCKPIT, createCamera, toggleView, updateCamera } from './camera.js';
import { createInput } from './input.js';
import { createMission, stepMission } from './missions.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { WORLD } from './config.js';
import { scatterScenery } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const input = createInput(canvas);
const audio = createAudio();
const scenery = scatterScenery();

let plane = createAircraft();
let mission = createMission();
let camera = createCamera();
let screen = 'title'; // title | flying | paused | debrief
let banner = '';
let bannerUntil = 0;
let time = 0;
let lastStallBuzz = 0;

function announce(text, seconds = 2.6) {
  banner = text;
  bannerUntil = time + seconds;
  statusLine.textContent = text;
}

function resetSortie() {
  plane = createAircraft();
  mission = createMission();
  camera = createCamera();
  updateCamera(camera, plane, 0, true);
  screen = 'flying';
  announce('Throttle up with Shift — rotate at 50 kt', 3.4);
}

// Staged scenes for screenshots: the same world and HUD, with the
// aircraft placed mid-sortie so each frame shows the game being played.
function stageShot(name) {
  resetSortie();
  banner = '';
  bannerUntil = 0;
  mission.started = true;
  if (name === 'chase') {
    // Over the bay, turning toward ring 1 with the coast ahead.
    plane.x = -450;
    plane.y = 135;
    plane.z = -1050;
    plane.heading = 0.79;
    plane.pitch = 0.04;
    plane.roll = 0.22;
    plane.speed = 52;
    plane.verticalSpeed = 1.8;
    plane.throttle = 0.72;
    plane.fuel = 74;
    plane.onGround = false;
    mission.nextRing = 0;
    mission.score = 0;
    mission.elapsed = 38;
    camera.view = VIEW_CHASE;
  } else if (name === 'cockpit') {
    // Final approach from the cockpit: strip ahead, panel lit.
    plane.x = 8;
    plane.y = 58;
    plane.z = -2280;
    plane.heading = 0;
    plane.pitch = -0.05;
    plane.roll = 0.04;
    plane.speed = 36;
    plane.verticalSpeed = -2.4;
    plane.throttle = 0.32;
    plane.fuel = 46;
    plane.onGround = false;
    mission.nextRing = 10;
    mission.complete = true;
    mission.score = 1610;
    mission.elapsed = 312;
    camera.view = VIEW_COCKPIT;
  } else if (name === 'runway') {
    // Short final in chase view, threshold markings filling the frame.
    plane.x = -10;
    plane.y = 30;
    plane.z = -2080;
    plane.heading = 0.01;
    plane.pitch = -0.04;
    plane.roll = 0.08;
    plane.speed = 34;
    plane.verticalSpeed = -1.9;
    plane.throttle = 0.28;
    plane.fuel = 44;
    plane.onGround = false;
    mission.nextRing = 10;
    mission.complete = true;
    mission.score = 1610;
    mission.elapsed = 328;
    camera.view = VIEW_CHASE;
  } else if (name === 'rings') {
    // Banked climb toward ring 3 over the ridge.
    plane.x = 820;
    plane.y = 238;
    plane.z = 770;
    plane.heading = 0.89;
    plane.pitch = 0.09;
    plane.roll = 0.48;
    plane.speed = 58;
    plane.verticalSpeed = 3.1;
    plane.throttle = 0.8;
    plane.fuel = 63;
    plane.onGround = false;
    mission.nextRing = 2;
    mission.score = 420;
    mission.elapsed = 134;
    camera.view = VIEW_CHASE;
  }
  updateCamera(camera, plane, 0, true);
  screen = 'flying';
}

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) stageShot(shotName);

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'takeoff') announce('Airborne — fly to ring 1 over the bay');
    if (event.type === 'stall' && time - lastStallBuzz > 1) {
      audio.stallBuzz();
      lastStallBuzz = time;
    }
    if (event.type === 'fuel-empty') announce('Fuel exhausted — glide home', 4);
    if (event.type === 'touchdown') audio.thump(event.kind !== 'landing');
    if (event.type === 'destroyed') {
      screen = 'debrief';
      announce('Airframe destroyed — sortie over', 5);
    }
    if (event.type === 'ring') {
      audio.ringChime();
      announce(`Ring ${event.index + 1} cleared  +${event.points}`);
    }
    if (event.type === 'course-complete') {
      audio.fanfare();
      announce('Ring course complete — land on the strip!', 4);
    }
    if (event.type === 'home') {
      audio.fanfare();
      screen = 'debrief';
      announce(`Home safe! Landing +${event.smoothBonus}, fuel +${event.fuelBonus}`, 5);
    }
    if (event.type === 'landed-early') announce(`Smooth landing +${event.smoothBonus} — course still open`);
    if (event.type === 'hard-landing') announce('Hard landing — airframe bent', 3.4);
    if (event.type === 'crash') announce('Crash! Damage heavy — check the gauge', 3.4);
  }
}

function drawTitle(w, h) {
  drawWorld(ctx, w, h, { camera, plane, mission, scenery, time });
  ctx.fillStyle = 'rgba(4,12,22,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb02e';
  ctx.font = `bold ${Math.round(h * 0.075)}px system-ui, sans-serif`;
  ctx.fillText('RING RUNNER', w / 2, h * 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(h * 0.034)}px system-ui, sans-serif`;
  ctx.fillText('Coastal Flight', w / 2, h * 0.37);
  ctx.font = `${Math.round(h * 0.024)}px system-ui, sans-serif`;
  ctx.fillStyle = '#cfe8ff';
  const lines = [
    'Fly the coastal ring course, then land on the island strip.',
    'Watch the fuel gauge — every sortie is a decision.',
    '',
    'Arrows / WASD — pitch and roll    Shift / Ctrl — throttle',
    'B — brakes    C — chase / cockpit view    P — pause',
    'Hold the mouse off-centre to steer gently.',
    '',
    mission.bestTime ? `Best course time: ${Math.floor(mission.bestTime / 60)}:${String(Math.floor(mission.bestTime % 60)).padStart(2, '0')}` : 'No completed course yet — set the first time.',
    '',
    'Press any key to fly',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.46 + i * h * 0.038));
}

function drawDebrief(w, h) {
  drawWorld(ctx, w, h, { camera, plane, mission, scenery, time });
  drawHud(ctx, w, h, { plane, mission, camera, banner, bannerUntil, time });
  ctx.fillStyle = 'rgba(4,12,22,0.62)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb02e';
  ctx.font = `bold ${Math.round(h * 0.055)}px system-ui, sans-serif`;
  ctx.fillText(mission.landedHome ? 'SORTIE COMPLETE' : 'SORTIE OVER', w / 2, h * 0.32);
  ctx.fillStyle = '#ffffff';
  ctx.font = `${Math.round(h * 0.028)}px system-ui, sans-serif`;
  const rows = [
    `Rings cleared: ${mission.nextRing} of ${mission.rings.length}`,
    `Time: ${mission.elapsedText()}${mission.bestTime ? `   Best: ${Math.floor(mission.bestTime / 60)}:${String(Math.floor(mission.bestTime % 60)).padStart(2, '0')}` : ''}`,
    `Fuel remaining: ${Math.round(plane.fuel)}%   Airframe damage: ${Math.round(plane.damage)}%`,
    `Final score: ${mission.score}`,
    '',
    'Press Enter to fly again',
  ];
  rows.forEach((row, i) => ctx.fillText(row, w / 2, h * 0.42 + i * h * 0.045));
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  time += dt;
  const w = canvas.width;
  const h = canvas.height;

  input.sample();
  const presses = input.consumePresses();
  if (presses.anyKey) audio.unlock();

  if (screen === 'title') {
    // Slow orbit over the bay behind the title text.
    plane.x = 0;
    plane.y = 170;
    plane.z = -300;
    plane.heading = time * 0.05;
    plane.speed = 0;
    updateCamera(camera, plane, dt, true);
    drawTitle(w, h);
    if (presses.anyKey && !shotName) resetSortie();
  } else if (screen === 'paused') {
    drawWorld(ctx, w, h, { camera, plane, mission, scenery, time });
    drawHud(ctx, w, h, { plane, mission, camera, banner, bannerUntil, time });
    ctx.fillStyle = 'rgba(4,12,22,0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(h * 0.05)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', w / 2, h / 2);
    if (presses.pause) screen = 'flying';
  } else if (screen === 'debrief') {
    drawDebrief(w, h);
    if (presses.restart && !shotName) resetSortie();
  } else {
    if (presses.pause && !shotName) screen = 'paused';
    if (presses.camera) {
      toggleView(camera);
      updateCamera(camera, plane, 0, true);
      announce(camera.view === VIEW_COCKPIT ? 'Cockpit view' : 'Chase view', 1.4);
    }
    if (!shotName) {
      handleEvents(stepAircraft(plane, input.state, dt));
      handleEvents(stepMission(mission, plane, dt));
    }
    updateCamera(camera, plane, dt, Boolean(shotName));
    drawWorld(ctx, w, h, { camera, plane, mission, scenery, time });
    drawHud(ctx, w, h, { plane, mission, camera, banner, bannerUntil, time });
    audio.engine(plane.throttle, plane.speed, plane.engineOn);
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
