// Screenshot modes: `?shot=start|play|duel|end` renders a deterministic,
// real frame of the game's own code, so the screenshots are honest renders.
// The player is driven by the same autopilot as the AI rivals.
//   start — the grid under the start lights
//   play  — mid-race, 14 s in, carving the dune S-curves
//   duel  — mid-race, nose-to-tail with a rival
//   end   — the results table after a full race

import { driveCar, lineOffset } from './driver.js';
import { stepRace } from './race.js';

export function shotParams() {
  const q = new URLSearchParams(window.location.search);
  return { shot: q.get('shot') || '', seed: Number(q.get('seed') || '1') };
}

function autopilotInput(race, dt) {
  const player = race.player;
  return driveCar(player.x, player.y, player.heading, player.speed, player.def, 0.9, lineOffset(3.3, race.time), dt);
}

// Fast-forward `seconds` of racing with the autopilot driving the player.
// Runs the real physics at a fixed 1/60 step, synchronously.
export function fastForward(race, seconds) {
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  let result = 'racing';
  for (let i = 0; i < steps; i++) {
    if (race.phase === 'results') { result = 'results'; break; }
    result = stepRace(race, autopilotInput(race, dt), dt);
    if (result === 'finished') break;
  }
  return result;
}

// Run until the player is within 25 m of the car ahead (or 40 s), so the
// frame shows a real battle rather than an empty road.
export function fastForwardToDuel(race) {
  const dt = 1 / 60;
  for (let i = 0; i < 40 * 60; i++) {
    if (race.phase !== 'racing' && race.phase !== 'countdown') break;
    const result = stepRace(race, autopilotInput(race, dt), dt);
    if (result === 'finished' || result === 'player-finished') break;
    if (race.time < 12) continue;
    const order = [...race.cars].sort((a, b) => b.totalProgress - a.totalProgress);
    const idx = order.indexOf(race.player);
    if (idx > 0 && order[idx - 1].totalProgress - race.player.totalProgress < 25) break;
  }
}

// Run the whole race to the results table.
export function fastForwardToEnd(race) {
  const dt = 1 / 60;
  for (let i = 0; i < 400 * 60; i++) {
    if (race.phase === 'results') break;
    stepRace(race, autopilotInput(race, dt), dt);
  }
}
