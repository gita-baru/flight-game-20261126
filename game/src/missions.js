// Ring Runner: Coastal Flight — missions and scoring.
//
// One sortie, three goals in sequence, so a flight is a story rather than
// a sandbox: thread the coastal ring course, then bring the plane home
// and land on the island strip before the fuel runs out. Rings pay more
// when flown cleanly at speed; a smooth touchdown pays a bonus; bending
// the airframe costs points. The mission card on the HUD reads its text
// from here, and the renderer colours rings by the state kept here.

import { RINGS, WORLD } from './config.js';

export function createMission() {
  return {
    title: 'Coastal Ring Course',
    rings: RINGS.map((r) => ({ ...r })),
    nextRing: 0,
    score: 0,
    elapsed: 0,
    started: false,
    complete: false,
    landedHome: false,
    bestTime: loadBestTime(),

    objectiveText(plane) {
      if (this.complete) return 'Course complete — land on the strip!';
      if (this.landedHome) return 'Home safe. Press Enter to fly again.';
      if (!this.started) return 'Throttle up (Shift) and take off north.';
      const ring = this.rings[this.nextRing];
      const dist = Math.round(Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z));
      return `Ring ${this.nextRing + 1} of ${this.rings.length} — ${dist} m`;
    },

    elapsedText() {
      const t = Math.floor(this.elapsed);
      return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    },
  };
}

function loadBestTime() {
  try {
    const raw = localStorage.getItem('ring-runner-best');
    return raw ? Number(raw) : null;
  } catch {
    return null;
  }
}

function saveBestTime(seconds) {
  try {
    localStorage.setItem('ring-runner-best', String(Math.round(seconds)));
  } catch {
    // Storage may be unavailable (private mode); the sortie still counts.
  }
}

// Advances the mission by one frame. Returns banner events for main.js to
// announce: ring cleared (with points), course complete, home landing.
export function stepMission(mission, plane, dt) {
  const events = [];
  if (!mission.started && !plane.onGround) mission.started = true;
  if (mission.started && !mission.landedHome) mission.elapsed += dt;

  if (!mission.complete && !plane.onGround) {
    const ring = mission.rings[mission.nextRing];
    const dist = Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z);
    if (dist < ring.r) {
      // Clean and fast pays best; a slow scrape still counts.
      const speedBonus = Math.round(Math.min(60, Math.max(0, plane.speed - 30)));
      const points = 100 + speedBonus;
      mission.score += points;
      events.push({ type: 'ring', index: mission.nextRing, points });
      mission.nextRing += 1;
      if (mission.nextRing >= mission.rings.length) {
        mission.complete = true;
        mission.score += 250;
        events.push({ type: 'course-complete' });
      }
    }
  }

  if (plane.lastTouchdown && mission.started && !mission.landedHome) {
    const td = plane.lastTouchdown;
    plane.lastTouchdown = null;
    if (td.kind === 'landing' && td.onStrip) {
      const smoothBonus = td.sink < 1.2 ? 150 : td.sink < 2.2 ? 80 : 30;
      mission.score += smoothBonus;
      if (mission.complete) {
        mission.landedHome = true;
        const fuelBonus = Math.round(plane.fuel);
        mission.score += fuelBonus;
        events.push({ type: 'home', smoothBonus, fuelBonus });
        if (!mission.bestTime || mission.elapsed < mission.bestTime) {
          mission.bestTime = mission.elapsed;
          saveBestTime(mission.elapsed);
        }
      } else {
        events.push({ type: 'landed-early', smoothBonus });
      }
    } else if (td.kind === 'hard') {
      mission.score = Math.max(0, mission.score - 40);
      events.push({ type: 'hard-landing' });
    } else if (td.kind === 'crash') {
      mission.score = Math.max(0, mission.score - 120);
      events.push({ type: 'crash' });
    }
  }

  return events;
}

export function distanceToRunway(plane) {
  return Math.hypot(plane.x - WORLD.runway.x, plane.z - WORLD.runway.z);
}
