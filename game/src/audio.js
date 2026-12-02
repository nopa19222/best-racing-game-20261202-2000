// Sound: everything is synthesised with WebAudio — no audio files. An
// engine tone whose pitch follows speed, a filtered-noise skid while
// drifting, and short blips for the countdown and the chequered flag.

export function makeAudio() {
  return {
    ctx: null, engineOsc: null, engineGain: null, skidSrc: null, skidGain: null,
    muted: false, started: false,
  };
}

function ensureContext(audio) {
  if (audio.ctx) return audio.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audio.ctx = new AC();
  // Engine: two detuned sawtooths through a low-pass filter.
  audio.engineOsc = audio.ctx.createOscillator();
  audio.engineOsc.type = 'sawtooth';
  audio.engineOsc.frequency.value = 55;
  const osc2 = audio.ctx.createOscillator();
  osc2.type = 'sawtooth';
  osc2.frequency.value = 83;
  audio.engineGain = audio.ctx.createGain();
  audio.engineGain.gain.value = 0;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  audio.engineOsc.connect(filter);
  osc2.connect(filter);
  filter.connect(audio.engineGain);
  audio.engineGain.connect(audio.ctx.destination);
  audio.engineOsc.start();
  osc2.start();
  audio.engineOsc2 = osc2;
  // Skid: looped white noise through a band-pass.
  const len = audio.ctx.sampleRate;
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  audio.skidSrc = audio.ctx.createBufferSource();
  audio.skidSrc.buffer = buf;
  audio.skidSrc.loop = true;
  const band = audio.ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1100;
  band.Q.value = 0.8;
  audio.skidGain = audio.ctx.createGain();
  audio.skidGain.gain.value = 0;
  audio.skidSrc.connect(band);
  band.connect(audio.skidGain);
  audio.skidGain.connect(audio.ctx.destination);
  audio.skidSrc.start();
  return audio.ctx;
}

export function startAudio(audio) {
  if (audio.started) return;
  const ctx = ensureContext(audio);
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  audio.started = true;
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.ctx) audio.ctx.suspend();
  if (audio.ctx && !muted) audio.ctx.resume();
}

// Called every frame with the player car's state.
export function updateAudio(audio, speed, topSpeed, drifting, scraping, racing) {
  if (!audio.ctx || audio.muted || !audio.started) return;
  const t = audio.ctx.currentTime;
  const rev = 0.25 + 0.75 * Math.min(1, speed / topSpeed);
  const freq = 52 + rev * 165 + (racing ? 0 : -20);
  audio.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
  audio.engineOsc2.frequency.setTargetAtTime(freq * 1.5, t, 0.05);
  const vol = racing ? 0.045 + rev * 0.05 : 0.0;
  audio.engineGain.gain.setTargetAtTime(vol, t, 0.08);
  const skid = (drifting || scraping) && speed > 12 ? 0.05 : 0;
  audio.skidGain.gain.setTargetAtTime(skid, t, 0.06);
}

export function blip(audio, freq, dur = 0.12, vol = 0.12) {
  if (!audio.ctx || audio.muted || !audio.started) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}
