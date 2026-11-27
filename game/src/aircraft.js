// Ring Runner: Coastal Flight — the aircraft flight model.
//
// A small single-engine prop plane with honest trade-offs: throttle buys
// speed, speed buys lift, bank buys turn rate and costs altitude, and the
// fuel gauge turns every sortie into a decision. The model integrates
// position, heading, pitch and roll, then asks the world what it hit:
// runway, terrain or sea. Touchdowns are graded — a gentle arrival on the
// strip is a landing, anything else bends the airframe.

import { AIRCRAFT, WORLD } from './config.js';
import { isOverRunway, runwaySurfaceY, terrainHeight } from './world.js';

export function createAircraft() {
  return {
    x: WORLD.runway.x,
    y: runwaySurfaceY() + AIRCRAFT.gearHeight,
    z: WORLD.runway.z - WORLD.runway.length / 2 + 60,
    heading: 0, // radians, 0 = north (-Z is south in screen terms; see render)
    pitch: 0,
    roll: 0,
    speed: 0, // m/s along the nose
    verticalSpeed: 0, // m/s, for the HUD and touchdown grading
    throttle: 0, // 0..1 lever position
    fuel: AIRCRAFT.fuelCapacity,
    damage: 0, // 0..100; at 100 the sortie is over
    onGround: true,
    stalled: false,
    engineOn: true,
    propAngle: 0,
    lastTouchdown: null, // { kind: 'landing'|'hard'|'crash', sink }
  };
}

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

// One physics step. `input` carries pitch/roll axes and throttle movement;
// `dt` is seconds. Returns events the caller may announce (takeoff,
// touchdown kind, stall start) so sound and missions stay out of physics.
export function stepAircraft(plane, input, dt) {
  const events = [];
  const wasOnGround = plane.onGround;
  const wasStalled = plane.stalled;

  // Throttle lever, and fuel burn that makes full power a real choice.
  plane.throttle = clamp(plane.throttle + input.throttleDelta * AIRCRAFT.maxThrottleRate * dt, 0, 1);
  if (plane.engineOn && plane.fuel > 0) {
    const burn = AIRCRAFT.fuelBurnIdle + (AIRCRAFT.fuelBurnFull - AIRCRAFT.fuelBurnIdle) * plane.throttle;
    plane.fuel = Math.max(0, plane.fuel - burn * dt);
    if (plane.fuel === 0) {
      plane.engineOn = false;
      events.push({ type: 'fuel-empty' });
    }
  }
  const thrust = plane.engineOn ? plane.throttle : 0;

  // Attitude: the elevator commands a deck angle, not a pitch rate —
  // hold the key for a climb attitude, release it and the nose settles
  // back toward level. Ailerons command bank the same way. Both answer
  // faster with airflow; on the ground the nose stays down until the
  // rotate speed, whatever the elevator says.
  const authority = clamp(plane.speed / 30, 0.25, 1);
  if (!plane.onGround || plane.speed > AIRCRAFT.rotateSpeed) {
    const targetPitch = input.pitch * AIRCRAFT.maxPitch;
    plane.pitch += clamp(targetPitch - plane.pitch, -AIRCRAFT.pitchRate * authority * dt, AIRCRAFT.pitchRate * authority * dt);
  } else {
    plane.pitch = Math.max(0, plane.pitch - dt * 0.4);
  }
  const targetRoll = plane.onGround ? 0 : input.roll * AIRCRAFT.maxBank;
  plane.roll += clamp(targetRoll - plane.roll, -AIRCRAFT.rollRate * dt, AIRCRAFT.rollRate * dt);

  // Heading follows bank: the turn discipline the missions reward.
  if (!plane.onGround) {
    plane.heading += Math.sin(plane.roll) * AIRCRAFT.turnRate * authority * dt;
  } else if (plane.speed > 4) {
    plane.heading += input.roll * 0.35 * dt; // taxi steering
  }

  // Speed: thrust against drag, gravity along the flight path, brakes.
  const drag = 0.0038 * plane.speed * plane.speed + (plane.onGround ? 0.35 : 0);
  const accel = thrust * 7.5 - drag - Math.sin(plane.pitch) * AIRCRAFT.gravity * 0.55;
  plane.speed = clamp(plane.speed + accel * dt, 0, AIRCRAFT.maxSpeed + 25);
  if (input.brake && plane.onGround) plane.speed = Math.max(0, plane.speed - 6 * dt);

  // Lift and stall: below stall speed the nose drops and the plane sinks.
  const liftRatio = clamp((plane.speed / AIRCRAFT.stallSpeed) ** 2, 0, 1.6);
  plane.stalled = !plane.onGround && plane.speed < AIRCRAFT.stallSpeed;
  if (plane.stalled && !wasStalled) events.push({ type: 'stall' });
  if (plane.stalled) plane.pitch = Math.max(plane.pitch - dt * 0.5, -0.35);

  const forwardX = Math.sin(plane.heading) * Math.cos(plane.pitch);
  const forwardZ = Math.cos(plane.heading) * Math.cos(plane.pitch);
  const climb = Math.sin(plane.pitch) * plane.speed * Math.min(liftRatio, 1);
  const sink = (1 - Math.min(liftRatio, 1)) * 9 + Math.abs(Math.sin(plane.roll)) * 2.2;
  // Vertical speed is always the aerodynamic result; the ground contact
  // below clamps the fuselage to the surface, which is what keeps the
  // plane on the strip until lift and pitch carry it off.
  plane.verticalSpeed = climb - sink;

  plane.x += forwardX * plane.speed * dt;
  plane.z += forwardZ * plane.speed * dt;
  plane.y += plane.verticalSpeed * dt;
  plane.propAngle += (2 + thrust * 40) * dt * (plane.engineOn ? 1 : 0.15);

  // Keep the sortie inside the charted world.
  const half = WORLD.size / 2;
  plane.x = clamp(plane.x, -half, half);
  plane.z = clamp(plane.z, -half, half);

  // Ground contact: runway, terrain or sea, graded by sink rate and bank.
  const groundY = (isOverRunway(plane.x, plane.z) ? runwaySurfaceY() : Math.max(terrainHeight(plane.x, plane.z), 0)) + AIRCRAFT.gearHeight;
  if (plane.y <= groundY) {
    const sinkRate = -plane.verticalSpeed;
    const onStrip = isOverRunway(plane.x, plane.z);
    plane.y = groundY;
    if (!wasOnGround) {
      let kind = 'landing';
      if (!onStrip || sinkRate > 6.5 || Math.abs(plane.roll) > 0.5) kind = 'crash';
      else if (sinkRate > 3.2) kind = 'hard';
      plane.lastTouchdown = { kind, sink: sinkRate, onStrip };
      if (kind === 'hard') plane.damage = Math.min(100, plane.damage + 22);
      if (kind === 'crash') plane.damage = Math.min(100, plane.damage + 65);
      events.push({ type: 'touchdown', kind, sink: sinkRate });
      if (plane.damage >= 100) events.push({ type: 'destroyed' });
    }
    plane.onGround = true;
    plane.verticalSpeed = 0;
    plane.pitch = Math.max(0, plane.pitch - dt * 0.8);
    plane.roll *= Math.max(0, 1 - dt * 3);
    // Settle to a stop only with the throttle closed; with power on the
    // roll must be allowed to build past walking pace.
    if (plane.speed < 0.4 && thrust < 0.05) plane.speed = 0;
  } else {
    if (wasOnGround && plane.speed > AIRCRAFT.rotateSpeed) events.push({ type: 'takeoff' });
    plane.onGround = false;
  }

  return events;
}

export function headingDegrees(plane) {
  const deg = (plane.heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

export function altitudeFeet(plane) {
  return Math.max(0, plane.y * 3.28084);
}

export function speedKnots(plane) {
  return plane.speed * 1.94384;
}
