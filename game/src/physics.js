// Car physics: an arcade bicycle-ish model. The car has a heading and a
// velocity vector; steering rotates the velocity toward the heading with a
// grip limit, so hard steering at speed breaks traction and the car drifts.
// Off the asphalt the car drags and grips less; the barrier scrapes speed off.

import { PHYSICS } from './config.js';
import { trackPosition } from './track.js';

export function makeCarState(carDef, x, y, heading) {
  return {
    def: carDef,
    x, y, heading,
    vx: 0, vy: 0,
    speed: 0,
    steer: 0, // -1..1, smoothed
    throttle: 0, brake: 0,
    drifting: false,
    scraping: false,
    offTrack: false,
    smoke: 0,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// One fixed step (dt seconds). `input` is { steer: -1..1, throttle: 0..1,
// brake: 0..1 }. Returns events for effects: { drifted, scraped }.
export function stepCar(car, input, dt) {
  const def = car.def;
  const events = { drifted: false, scraped: false };

  // Smooth steering: quick to turn in, slower to unwind at speed.
  const steerRate = 6.5;
  car.steer += (input.steer - car.steer) * Math.min(1, steerRate * dt);

  const pos = trackPosition(car.x, car.y);
  car.offTrack = pos.surface !== 'asphalt';
  const surfaceGrip = pos.surface === 'asphalt' ? 1 : (pos.surface === 'runoff' ? PHYSICS.offTrackGrip : 0.4);

  // Speed along the heading.
  const forwardX = Math.cos(car.heading);
  const forwardY = Math.sin(car.heading);
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  let lateralX = car.vx - forwardSpeed * forwardX;
  let lateralY = car.vy - forwardSpeed * forwardY;

  // Engine / brake / reverse.
  if (input.throttle > 0) {
    const pull = def.accel * input.throttle * Math.max(0, 1 - forwardSpeed / def.topSpeed);
    forwardSpeed += pull * dt;
  }
  if (input.brake > 0) {
    if (forwardSpeed > 0.5) forwardSpeed -= def.brake * input.brake * dt;
    else forwardSpeed -= def.accel * 0.55 * input.brake * dt; // reverse
    if (forwardSpeed < -PHYSICS.reverseSpeed) forwardSpeed = -PHYSICS.reverseSpeed;
  }

  // Drag.
  const drag = PHYSICS.drag * 0.012 * forwardSpeed * Math.abs(forwardSpeed)
    + PHYSICS.rollingDrag * Math.sign(forwardSpeed);
  forwardSpeed -= drag * dt;
  if (pos.surface === 'runoff') forwardSpeed -= PHYSICS.offTrackDrag * forwardSpeed * dt * 0.4;
  if (Math.abs(forwardSpeed) < 0.15 && input.throttle === 0 && input.brake === 0) forwardSpeed = 0;

  // Steering: yaw rate grows with speed, then falls off at the very top.
  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 24);
  const drift = Math.abs(car.steer) > 0.82 && Math.abs(forwardSpeed) > PHYSICS.driftMinSpeed;
  car.drifting = drift;
  const yaw = car.steer * def.steer * speedFactor * (drift ? PHYSICS.driftSteerBoost : 1)
    * (forwardSpeed >= 0 ? 1 : -1) * dt;
  car.heading = wrapAngle(car.heading + yaw);

  // Grip: bleed lateral velocity toward zero; less grip while drifting or off track.
  let gripRate = def.grip * surfaceGrip * (drift ? PHYSICS.driftGripLoss : 1);
  const bleed = Math.min(1, gripRate * dt);
  lateralX *= (1 - bleed);
  lateralY *= (1 - bleed);
  if (drift) events.drifted = true;

  // Recompose velocity from the new heading.
  const nfx = Math.cos(car.heading);
  const nfy = Math.sin(car.heading);
  car.vx = nfx * forwardSpeed + lateralX;
  car.vy = nfy * forwardSpeed + lateralY;
  car.speed = Math.hypot(car.vx, car.vy);

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Barrier: the track corridor ends at asphalt + runoff. Push the car back
  // inside and scrape speed off; a hard hit also nudges the heading. The
  // push is clamped: a car flung far from the track snaps back to the
  // centreline instead of being catapulted by a huge offset.
  const after = trackPosition(car.x, car.y);
  if (after.surface === 'wall') {
    if (after.absLat > 600) {
      car.x = after.sample.x;
      car.y = after.sample.y;
      car.vx *= 0.3;
      car.vy *= 0.3;
      car.speed *= 0.3;
      car.scraping = true;
      events.scraped = true;
    } else {
      const excess = Math.min(after.absLat - (46 + 90), 120);
      const nx = -Math.sin(after.sample.heading) * Math.sign(after.lateral);
      const ny = Math.cos(after.sample.heading) * Math.sign(after.lateral);
      car.x += nx * excess;
      car.y += ny * excess;
      const intoWall = car.vx * nx + car.vy * ny;
      if (intoWall > 0) {
        car.vx -= nx * intoWall * (1 + PHYSICS.wallBounce);
        car.vy -= ny * intoWall * (1 + PHYSICS.wallBounce);
        car.speed *= PHYSICS.wallSlow;
        car.scraping = true;
        events.scraped = true;
      }
    }
  } else {
    car.scraping = false;
  }

  car.smoke = Math.max(0, car.smoke - dt * 2);
  if (drift) car.smoke = Math.min(1, car.smoke + dt * 5);
  return events;
}

// Distance the car still has to cover to reach a progress value, wrapping laps.
export function progressGap(from, to, lapLength) {
  let d = to - from;
  while (d < 0) d += lapLength;
  return d;
}
