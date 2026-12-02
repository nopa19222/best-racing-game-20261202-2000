// Ember Coast Grand Prix — entry point. Owns the game loop, the phase flow
// (title → countdown → racing → results), pause/restart, car select, and the
// screenshot modes (?shot=start|play|duel|end).

import { CARS, RIVALS, PLAYER_NAME, PLAYER_CAR, CAMERA, COUNTDOWN_SECONDS } from './config.js';
import { makeRace, updateRace, updateAfterPlayerFinish } from './race.js';
import { makeInput, bindInput, drivingCommand } from './input.js';
import { makeAudio, startAudio, updateAudio, setMuted, blip } from './audio.js';
import { render } from './render.js';
import { shotParams, fastForward, fastForwardToDuel, fastForwardToEnd } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const input = makeInput();
bindInput(input, canvas);
const audio = makeAudio();

const PLAYABLE_CARS = [CARS[0], CARS[1], CARS[2]]; // Comet, Fox, Manta
let selectedCar = 0;
let race = null;
let phase = 'title'; // title | countdown | racing | finished-flash | results | paused
let pausedFrom = 'racing';
let lastTime = 0;
let lastBlipSecond = -1;

function carDefById(id) {
  return CARS.find((c) => c.id === id);
}

function buildRace() {
  const playerDef = PLAYABLE_CARS[selectedCar];
  // Grid order: rivals shuffled by skill, player starts last (P6) so the
  // first lap is a fight through the field.
  const defs = [
    { def: carDefById(RIVALS[0].car), driver: RIVALS[0].driver, skill: RIVALS[0].skill },
    { def: carDefById(RIVALS[1].car), driver: RIVALS[1].driver, skill: RIVALS[1].skill },
    { def: carDefById(RIVALS[2].car), driver: RIVALS[2].driver, skill: RIVALS[2].skill },
    { def: carDefById(RIVALS[3].car), driver: RIVALS[3].driver, skill: RIVALS[3].skill },
    { def: carDefById(RIVALS[4].car), driver: RIVALS[4].driver, skill: RIVALS[4].skill },
    { def: playerDef, driver: PLAYER_NAME, skill: null },
  ];
  race = makeRace(defs, 5, PLAYER_NAME);
  race.phase = 'countdown';
  race.countdown = COUNTDOWN_SECONDS;
  return race;
}

function startRace() {
  buildRace();
  phase = 'countdown';
  lastBlipSecond = -1;
  startAudio(audio);
  announce('Race starting. Three laps of the Ember Coast Loop.');
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Screenshot modes run before the first frame: the game is fast-forwarded
// with the real physics, then rendered once and frozen.
const { shot } = shotParams();
if (shot) {
  buildRace();
  if (shot === 'start') {
    phase = 'countdown';
    race.countdown = COUNTDOWN_SECONDS - 1.2; // two lights lit
    race.countdownLights = 2;
    race.countdownText = 'Lights out in…';
  } else if (shot === 'play') {
    phase = 'racing';
    fastForward(race, 14);
  } else if (shot === 'duel') {
    phase = 'racing';
    fastForwardToDuel(race);
  } else if (shot === 'end') {
    phase = 'racing';
    fastForwardToEnd(race);
    phase = race.phase; // 'results'
  }
  drawFrame();
} else {
  requestAnimationFrame(loop);
}

function view() {
  return {
    phase: phase === 'paused' ? 'paused' : race ? race.phase : 'title',
    race,
    player: race ? race.player : null,
    cars: race ? race.cars : [],
    skids: race ? race.skids : [],
    puffs: race ? race.puffs : [],
    zoom: CAMERA.zoom,
    lookAhead: CAMERA.lookAhead,
    countdownLights: race ? race.countdownLights : 0,
    countdownText: race ? race.countdownText : '',
    carChoices: PLAYABLE_CARS,
    selectedCar,
  };
}

function drawFrame() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const v = view();
  if (phase === 'title' || !race) {
    // Title over an overview of the track: build a throwaway race to render.
    if (!race) buildRace();
    v.phase = 'title';
    v.race = race;
    v.player = race.player;
    v.cars = race.cars;
    render(ctx, v, w, h);
    return;
  }
  render(ctx, v, w, h);
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;

  // Global keys.
  if (input.mute) { input.mute = false; setMuted(audio, !audio.muted); }
  if (input.carPick >= 0 && phase === 'title') {
    selectedCar = input.carPick;
    input.carPick = -1;
  }
  if (input.restart && (phase === 'racing' || phase === 'results' || phase === 'finished-flash' || phase === 'paused')) {
    input.restart = false;
    startRace();
    return;
  }
  if (input.pause && (phase === 'racing' || phase === 'paused')) {
    input.pause = false;
    if (phase === 'racing') { pausedFrom = 'racing'; phase = 'paused'; }
    else phase = pausedFrom;
  }

  if (phase === 'title') {
    if (input.enter || input.mouseDown) {
      input.enter = false;
      input.mouseDown = false;
      startRace();
    }
    drawFrame();
    return;
  }
  if (phase === 'paused') { drawFrame(); return; }

  // Countdown beeps.
  if (phase === 'countdown') {
    const sec = Math.ceil(race.countdown);
    if (sec !== lastBlipSecond && sec > 0) { lastBlipSecond = sec; blip(audio, 440, 0.1, 0.1); }
  }

  const cmd = drivingCommand(input);
  if (phase === 'countdown') {
    const result = updateRace(race, { steer: 0, throttle: 0, brake: 0 }, dt);
    if (result === 'countdown' && race.countdown <= 0) { /* handled inside */ }
    if (race.phase === 'racing' && phase === 'countdown') {
      phase = 'racing';
      blip(audio, 880, 0.25, 0.14);
      announce('Go! Lap 1 of 3.');
    }
  } else if (phase === 'racing') {
    const result = updateRace(race, cmd, dt);
    if (result === 'player-finished') {
      phase = 'finished-flash';
      blip(audio, 1046, 0.4, 0.14);
      announce(`Finished! Position ${race.position}.`);
    } else if (result === 'finished') {
      phase = 'results';
    }
  } else if (phase === 'finished-flash') {
    const result = updateAfterPlayerFinish(race, dt);
    if (result === 'finished') phase = 'results';
  } else if (phase === 'results') {
    if (input.enter) { input.enter = false; startRace(); return; }
  }

  updateAudio(audio, race.player.speed, race.player.def.topSpeed, race.player.drifting, race.player.scraping, phase === 'racing');
  drawFrame();
}
