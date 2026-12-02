// Race state: the state machine (title → countdown → racing → finished),
// lap counting with anti-cut checkpoints, live positions, and the results
// table. A lap only counts after the car passes the mid-lap checkpoints, so
// cutting across the infield cannot cheat a lap.

import { TRACK, trackPosition, sampleAhead } from './track.js';
import { RACE_LAPS, FIELD_SIZE, COUNTDOWN_SECONDS } from './config.js';
import { makeCarState, stepCar, progressGap } from './physics.js';
import { driveCar, rubberBand, lineOffset } from './driver.js';

export function gridSlot(i) {
  // Two columns on the centreline itself, `back` metres behind the start
  // line along the track (rows a car length apart so the grid reads as six
  // separate cars, not a pile). Never a straight-line offset: the track
  // curves, and a car placed off the centreline starts in the wall.
  const row = Math.floor(i / 2);
  const col = i % 2;
  const back = 34 + row * 56;
  const side = col === 0 ? -14 : 14;
  const s = sampleAhead(0, -back);
  const nx = -Math.sin(s.heading);
  const ny = Math.cos(s.heading);
  return {
    x: s.x + nx * side,
    y: s.y + ny * side,
    heading: s.heading,
  };
}

export function makeRace(carDefs, playerIndex, playerName) {
  // carDefs: [{ def, driver, skill|null (null = player) }] in grid order.
  const cars = carDefs.map((c, i) => {
    const slot = gridSlot(i);
    const car = makeCarState({ ...c.def }, slot.x, slot.y, slot.heading); // clone: rubber-banding tweaks topSpeed per car
    return {
      ...car, driver: c.driver, skill: c.skill, isPlayer: c.skill === null,
      lap: 1, totalProgress: 0, lastProgress: 0, checkpoints: 0,
      finished: false, finishTime: null, lapStart: 0, lapTimes: [],
      bestLap: null, offsetSeed: i * 1.7 + 0.4,
    };
  });
  return {
    phase: 'title',
    cars,
    player: cars[playerIndex],
    playerName,
    laps: RACE_LAPS,
    field: FIELD_SIZE,
    time: 0,
    countdown: COUNTDOWN_SECONDS,
    countdownLights: 0,
    countdownText: 'Get ready…',
    lap: 1,
    position: FIELD_SIZE,
    gapText: '',
    results: [],
    won: false,
    playerTime: 0,
    bestLap: 0,
    finishFlash: 0,
    paused: false,
    skids: [],
    puffs: [],
    lastSkid: new Map(),
  };
}

const CHECKPOINTS = [0.25, 0.5, 0.75]; // fractions of lap length

// Advance one car for dt; returns nothing, mutates the car.
function stepRacer(race, car, input, dt, rubber) {
  const def = car.def;
  const effTop = def.topSpeed * (rubber ?? 1);
  const savedTop = def.topSpeed;
  def.topSpeed = effTop;
  const events = stepCar(car, input, dt);
  def.topSpeed = savedTop;
  // Skid marks + smoke while drifting or scraping.
  if (events.drifted || car.scraping) {
    const rearX = car.x - Math.cos(car.heading) * 20;
    const rearY = car.y - Math.sin(car.heading) * 20;
    const prev = race.lastSkid.get(car);
    if (prev) {
      race.skids.push({ x1: prev.x, y1: prev.y, x2: rearX, y2: rearY, life: 1 });
      if (race.skids.length > 900) race.skids.splice(0, race.skids.length - 900);
    }
    race.lastSkid.set(car, { x: rearX, y: rearY });
    if (car.smoke > 0.4 && Math.random() < 0.6) {
      race.puffs.push({ x: rearX, y: rearY, r: 5 + Math.random() * 6, life: 1 });
    }
  } else {
    race.lastSkid.delete(car);
  }
  // Lap progress: unwrap the sample distance into a monotonic total, so
  // crossing the line (or reversing over it) can never confuse the lap.
  const pos = trackPosition(car.x, car.y);
  const raw = pos.progress;
  if (car.prevRaw === undefined) car.prevRaw = raw;
  let d = raw - car.prevRaw;
  if (d > TRACK.length / 2) d -= TRACK.length;
  if (d < -TRACK.length / 2) d += TRACK.length;
  car.prevRaw = raw;
  car.totalProgress += d;
  const lapProgress = car.totalProgress - (car.lap - 1) * TRACK.length;
  // Checkpoints: the car must pass 25/50/75% of the lap before the line counts.
  for (const cp of CHECKPOINTS) {
    if (car.checkpoints < CHECKPOINTS.indexOf(cp) + 1 && lapProgress >= cp * TRACK.length) {
      car.checkpoints = CHECKPOINTS.indexOf(cp) + 1;
    }
  }
  if (lapProgress >= TRACK.length && car.checkpoints >= CHECKPOINTS.length) {
    const lapTime = race.time - car.lapStart;
    car.lapTimes.push(lapTime);
    if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap += 1;
    car.checkpoints = 0;
    car.lapStart = race.time;
    if (car.lap > RACE_LAPS) {
      car.finished = true;
      car.finishTime = race.time;
    }
  }
  return events;
}

export function updateRace(race, playerInput, dt) {
  // Fade skid marks and smoke.
  for (const s of race.skids) s.life -= dt * 0.08;
  race.skids = race.skids.filter((s) => s.life > 0);
  for (const p of race.puffs) { p.life -= dt * 1.4; p.r += dt * 14; }
  race.puffs = race.puffs.filter((p) => p.life > 0);

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const lit = Math.max(0, Math.min(3, COUNTDOWN_SECONDS - Math.floor(race.countdown) - (race.countdown > COUNTDOWN_SECONDS - 1 ? 1 : 0)));
    race.countdownLights = Math.max(0, Math.min(3, Math.ceil(COUNTDOWN_SECONDS - race.countdown)));
    race.countdownText = race.countdown > 0 ? 'Lights out in…' : 'GO!';
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.time = 0;
      for (const c of race.cars) c.lapStart = 0;
    }
    return 'countdown';
  }
  if (race.phase !== 'racing') return race.phase;

  race.time += dt;
  const player = race.player;
  // Player.
  stepRacer(race, player, playerInput, dt, 1);
  // Rivals.
  for (const car of race.cars) {
    if (car.isPlayer || car.finished) continue;
    const gap = progressGap(car.totalProgress, player.totalProgress, TRACK.length * RACE_LAPS);
    const rubber = rubberBand(gap);
    const input = driveCar(car.x, car.y, car.heading, car.speed, car.def, car.skill, lineOffset(car.offsetSeed, race.time), dt);
    stepRacer(race, car, input, dt, rubber);
  }
  // Live positions by total progress (finished cars first, by finish time).
  const order = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  race.position = order.indexOf(player) + 1;
  race.lap = Math.min(player.lap, RACE_LAPS);
  const ahead = order[order.indexOf(player) - 1];
  const behind = order[order.indexOf(player) + 1];
  if (ahead && !ahead.finished) {
    const gapM = Math.round(progressGap(player.totalProgress, ahead.totalProgress, TRACK.length * RACE_LAPS));
    race.gapText = `Gap ahead: ${gapM} m`;
  } else if (behind) {
    const gapM = Math.round(progressGap(behind.totalProgress, player.totalProgress, TRACK.length * RACE_LAPS));
    race.gapText = `Lead behind: ${gapM} m`;
  } else {
    race.gapText = 'Last lap — hold it!';
  }
  if (player.finished) {
    race.playerTime = player.finishTime;
    race.bestLap = player.bestLap ?? 0;
    race.won = order[0] === player;
    race.phase = 'finished-flash';
    race.finishFlash = 1.6;
    return 'player-finished';
  }
  // All cars finished: results.
  if (race.cars.every((c) => c.finished)) {
    finishRace(race, order);
    return 'finished';
  }
  return 'racing';
}

// Let stragglers finish on their own time after the player finishes.
export function updateAfterPlayerFinish(race, dt) {
  race.finishFlash -= dt;
  race.time += dt;
  for (const car of race.cars) {
    if (car.isPlayer || car.finished) continue;
    const input = driveCar(car.x, car.y, car.heading, car.speed, car.def, car.skill, lineOffset(car.offsetSeed, race.time), dt);
    stepRacer(race, car, input, dt, 1);
  }
  if (race.finishFlash <= 0) {
    // Estimate remaining finish times so the table is complete.
    const order = [...race.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    for (const car of order) {
      if (!car.finished) {
        const remaining = (RACE_LAPS * TRACK.length - car.totalProgress) / Math.max(20, car.def.topSpeed * 0.85);
        car.finishTime = race.time + remaining;
        car.finished = true;
      }
    }
    finishRace(race, order);
    return 'finished';
  }
  return 'finished-flash';
}

function finishRace(race, order) {
  const sorted = [...order].sort((a, b) => a.finishTime - b.finishTime);
  race.results = sorted.map((c) => ({
    name: c.isPlayer ? `${race.playerName} (${c.def.name})` : `${c.driver} (${c.def.name})`,
    color: c.def.color,
    isPlayer: c.isPlayer,
    timeText: formatRaceTime(c.finishTime),
  }));
  race.won = sorted[0] === race.player;
  race.playerTime = race.player.finishTime;
  race.bestLap = race.player.bestLap ?? 0;
  race.phase = 'results';
}

function formatRaceTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// One step from any phase: skips the countdown when fast-forwarding and lets
// stragglers finish after the player crosses the line.
export function stepRace(race, playerInput, dt) {
  if (race.phase === 'countdown') {
    race.countdown = 0;
    race.phase = 'racing';
    race.time = 0;
    for (const c of race.cars) c.lapStart = 0;
    return 'racing';
  }
  if (race.phase === 'finished-flash') return updateAfterPlayerFinish(race, dt);
  return updateRace(race, playerInput, dt);
}
