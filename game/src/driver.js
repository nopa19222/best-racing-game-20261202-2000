// Drivers: the AI rivals and the autopilot used for demo/screenshot modes.
// Every driver steers toward a point ahead on the centreline and brakes for
// the corner it can see coming — braking early is what wins the hairpin.
// Skill shifts the braking point and the racing line's wobble.

import { TRACK, nearestSample, sampleAhead, cornerAhead } from './track.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// Steer + pedals for a car at (x, y, heading, speed). `skill` 0..1.
// `offset` is a lateral racing-line offset in metres (lets rivals run
// side by side instead of in a train).
export function driveCar(x, y, heading, speed, def, skill, offset, dt) {
  const { index } = nearestSample(x, y);
  // Look further ahead the faster we go.
  const look = 26 + speed * 0.85;
  const target = sampleAhead(index, look);
  const tx = target.x + -Math.sin(target.heading) * offset;
  const ty = target.y + Math.cos(target.heading) * offset;
  const wantHeading = Math.atan2(ty - y, tx - x);
  let steer = wrapAngle(wantHeading - heading) / 0.55;
  steer = Math.max(-1, Math.min(1, steer));

  // Corner speed: brake early when the corner ahead needs less than our speed.
  const corner = cornerAhead(index, 30 + speed * 2.2, def.grip);
  const brakePoint = 1.15 - skill * 0.35; // skilled drivers brake later
  const targetSpeed = Math.min(def.topSpeed, corner.targetSpeed * brakePoint);
  let throttle = 0;
  let brake = 0;
  if (speed < targetSpeed) throttle = 1;
  else if (speed > targetSpeed + 2.5) brake = Math.min(1, (speed - targetSpeed) / 9);
  else throttle = 0.35; // hold speed through the corner

  // Never brake for a gentle kink: only brake when the corner is real.
  if (corner.targetSpeed === Infinity) { throttle = 1; brake = 0; }
  return { steer, throttle, brake };
}

// Rubber-banding: keep the field close for a whole race. Returns a small
// top-speed multiplier for a rival based on its gap to the player (in metres
// of lap progress): ahead rivals ease off, behind rivals push a touch.
export function rubberBand(gapToPlayer) {
  if (gapToPlayer > 120) return 1.045; // rival far behind: catch up
  if (gapToPlayer < -160) return 0.965; // rival far ahead: let the pack close
  return 1;
}

// A racing-line offset that drifts slowly so rivals don't sit on one line.
export function lineOffset(seed, time) {
  return Math.sin(time * 0.11 + seed * 2.4) * 16 + Math.sin(time * 0.043 + seed * 5.1) * 9;
}
