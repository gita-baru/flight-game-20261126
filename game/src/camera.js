// Ring Runner: Coastal Flight — cameras.
//
// Two views, one promise: the camera never fights the pilot. The chase
// camera trails behind and above the aircraft with a soft lag, so banks
// read as banks; the cockpit camera sits at the pilot's eyes with the
// instrument panel in frame. Both share the same projection helpers so
// the renderer draws one world, seen two ways.

export const VIEW_CHASE = 'chase';
export const VIEW_COCKPIT = 'cockpit';

export function createCamera() {
  return {
    view: VIEW_CHASE,
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    fov: 1.15, // focal length in screen units (see projectPoint)
  };
}

function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// Places the camera for this frame. `snap` jumps straight to the target
// (used by staged screenshots); otherwise the chase view eases behind.
export function updateCamera(camera, plane, dt, snap = false) {
  if (camera.view === VIEW_COCKPIT) {
    camera.x = plane.x + Math.sin(plane.heading) * 1.2;
    camera.y = plane.y + 1.1;
    camera.z = plane.z + Math.cos(plane.heading) * 1.2;
    camera.heading = plane.heading;
    camera.pitch = plane.pitch;
    camera.roll = plane.roll;
    return;
  }
  const back = 13;
  const up = 3.0;
  const targetX = plane.x - Math.sin(plane.heading) * back;
  const targetZ = plane.z - Math.cos(plane.heading) * back;
  const targetY = plane.y + up - Math.sin(plane.pitch) * 4;
  if (snap) {
    camera.x = targetX;
    camera.y = targetY;
    camera.z = targetZ;
    camera.heading = plane.heading;
    camera.pitch = plane.pitch * 0.55 - 0.13;
    camera.roll = plane.roll * 0.35;
    return;
  }
  const ease = Math.min(1, dt * 3.2);
  camera.x += (targetX - camera.x) * ease;
  camera.y += (targetY - camera.y) * ease;
  camera.z += (targetZ - camera.z) * ease;
  camera.heading = lerpAngle(camera.heading, plane.heading, ease);
  camera.pitch += (plane.pitch * 0.55 - 0.13 - camera.pitch) * ease;
  camera.roll += (plane.roll * 0.35 - camera.roll) * ease;
}

export function toggleView(camera) {
  camera.view = camera.view === VIEW_CHASE ? VIEW_COCKPIT : VIEW_CHASE;
  return camera.view;
}

// Projects a world point into camera space. Returns null behind the
// camera; otherwise { x, y } in normalised screen units (-1..1 across
// the smaller screen dimension) plus depth for painter's sorting.
export function projectPoint(camera, wx, wy, wz) {
  const dx = wx - camera.x;
  const dy = wy - camera.y;
  const dz = wz - camera.z;
  const sinH = Math.sin(-camera.heading);
  const cosH = Math.cos(-camera.heading);
  // Rotate by -heading: forward becomes +Z, right becomes +X.
  let x1 = dx * cosH + dz * sinH;
  let z1 = -dx * sinH + dz * cosH;
  let y1 = dy;
  // Rotate by -pitch around X.
  const sinP = Math.sin(-camera.pitch);
  const cosP = Math.cos(-camera.pitch);
  const y2 = y1 * cosP - z1 * sinP;
  const z2 = y1 * sinP + z1 * cosP;
  y1 = y2;
  z1 = z2;
  // Rotate by -roll around Z.
  const sinR = Math.sin(-camera.roll);
  const cosR = Math.cos(-camera.roll);
  const x2 = x1 * cosR - y1 * sinR;
  const y3 = x1 * sinR + y1 * cosR;
  x1 = x2;
  y1 = y3;
  if (z1 < 0.6) return null;
  const scale = camera.fov / z1;
  return { x: x1 * scale, y: -y1 * scale, depth: z1, scale };
}
