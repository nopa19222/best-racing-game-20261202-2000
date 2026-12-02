// Rendering: everything is drawn on one canvas — no image assets. The world
// is a top-down coastal circuit: grass and sand, asphalt with red/white
// kerbs, a chequered start line, skid marks and tyre smoke. The HUD sits at
// the screen edges, off the road. Cars are told apart by silhouette.

import { TRACK, trackBounds } from './track.js';
import { WORLD_COLORS, TRACK_HALF_WIDTH, KERB_WIDTH, RUNOFF_WIDTH, KMH } from './config.js';

// Pre-rendered grass patches so the ground is not flat colour.
let groundPattern = null;
function makeGround(ctx) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = WORLD_COLORS.grass;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 2 + Math.random() * 9;
    g.fillStyle = Math.random() < 0.5 ? WORLD_COLORS.grassDark : '#569347';
    g.globalAlpha = 0.25 + Math.random() * 0.3;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  groundPattern = ctx.createPattern(c, 'repeat');
}

// Draw the track as a stroked path: sand runoff, asphalt, kerbs, centre dashes.
function drawTrack(ctx) {
  const pts = TRACK.samples;
  const path = (offset) => {
    ctx.beginPath();
    pts.forEach((s, i) => {
      const nx = -Math.sin(s.heading);
      const ny = Math.cos(s.heading);
      const x = s.x + nx * offset;
      const y = s.y + ny * offset;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
  };
  // Sand runoff band, edged with a darker rim so the barrier reads without
  // an offset path (an offset line self-intersects where the track hairpins
  // tighter than the offset and draws chords across the infield).
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = WORLD_COLORS.sandDark;
  ctx.lineWidth = (TRACK_HALF_WIDTH + RUNOFF_WIDTH) * 2 + 8;
  path(0);
  ctx.stroke();
  ctx.strokeStyle = WORLD_COLORS.sand;
  ctx.lineWidth = (TRACK_HALF_WIDTH + RUNOFF_WIDTH) * 2;
  path(0);
  ctx.stroke();
  // Asphalt.
  ctx.strokeStyle = WORLD_COLORS.asphalt;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  path(0);
  ctx.stroke();
  // Kerbs: red/white dashes along both edges.
  for (const side of [-1, 1]) {
    for (let i = 0; i < pts.length; i += 2) {
      const s = pts[i];
      const nx = -Math.sin(s.heading) * side;
      const ny = Math.cos(s.heading) * side;
      const cx = s.x + nx * (TRACK_HALF_WIDTH + KERB_WIDTH / 2);
      const cy = s.y + ny * (TRACK_HALF_WIDTH + KERB_WIDTH / 2);
      ctx.fillStyle = (Math.floor(i / 2) % 2 === 0) ? WORLD_COLORS.kerbRed : WORLD_COLORS.kerbWhite;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.heading);
      ctx.fillRect(-4, -KERB_WIDTH / 2, 8, KERB_WIDTH);
      ctx.restore();
    }
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(240,240,230,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 26]);
  path(0);
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx);
}

function drawStartLine(ctx) {
  const s = TRACK.samples[0];
  const nx = -Math.sin(s.heading);
  const ny = Math.cos(s.heading);
  const cols = 8;
  const rows = 2;
  const w = (TRACK_HALF_WIDTH * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = (r - 0.5) * 7;
      const across = -TRACK_HALF_WIDTH + c * w;
      const x = s.x + Math.cos(s.heading) * along + nx * across;
      const y = s.y + Math.sin(s.heading) * along + ny * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f5f5f5';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(s.heading);
      ctx.fillRect(-3.5, -w / 2, 7, w);
      ctx.restore();
    }
  }
}

// One car, drawn pointing along +x before rotation. Silhouette differs by
// shape so rivals are told apart at a glance.
export function drawCar(ctx, car, isPlayer) {
  const def = car.def;
  const L = 26; // half-length px in world units
  const W = 12; // half-width
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L + 3, W + 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16181c'; // tyres
  const wheel = (x, y, w, h) => ctx.fillRect(x - w / 2, y - h / 2, w, h);
  if (def.shape === 'openwheel') {
    wheel(-L + 7, -W - 3, 9, 6); wheel(-L + 7, W - 3, 9, 6);
    wheel(L - 8, -W - 3, 9, 6); wheel(L - 8, W - 3, 9, 6);
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(-L + 2, -5); ctx.lineTo(L - 6, -7); ctx.lineTo(L, 0);
    ctx.lineTo(L - 6, 7); ctx.lineTo(-L + 2, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-4, -3.5, 10, 7); // cockpit
    ctx.fillStyle = def.accent;
    ctx.fillRect(L - 14, -6, 4, 12); // nose stripe
    ctx.fillStyle = def.dark;
    ctx.fillRect(-L - 2, -W + 1, 4, W * 2 - 2); // rear wing
  } else if (def.shape === 'wedge') {
    wheel(-L + 8, -W - 2, 10, 5); wheel(-L + 8, W - 3, 10, 5);
    wheel(L - 9, -W - 2, 10, 5); wheel(L - 9, W - 3, 10, 5);
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(-L, -W + 3); ctx.lineTo(L - 4, -W + 5); ctx.lineTo(L, 0);
    ctx.lineTo(L - 4, W - 5); ctx.lineTo(-L, W - 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(-2, -6); ctx.lineTo(L - 10, -4); ctx.lineTo(L - 10, 4); ctx.lineTo(-2, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-L + 2, -1.5, L * 0.7, 3);
  } else if (def.shape === 'pickup') {
    wheel(-L + 8, -W - 2, 10, 5); wheel(-L + 8, W - 3, 10, 5);
    wheel(L - 9, -W - 2, 10, 5); wheel(L - 9, W - 3, 10, 5);
    ctx.fillStyle = def.color;
    roundRect(ctx, -L, -W, L * 2, W * 2, 4); ctx.fill();
    ctx.fillStyle = def.dark;
    roundRect(ctx, L - 16, -W + 3, 10, W * 2 - 6, 2); ctx.fill(); // cab
    ctx.fillStyle = def.accent;
    ctx.fillRect(-L + 4, -W + 3, L - 14, W * 2 - 6); // bed
  } else {
    // coupe / hatch / tourer: rounded body, different lengths.
    const len = def.shape === 'hatch' ? L - 5 : (def.shape === 'tourer' ? L + 4 : L);
    wheel(-len + 8, -W - 2, 10, 5); wheel(-len + 8, W - 3, 10, 5);
    wheel(len - 9, -W - 2, 10, 5); wheel(len - 9, W - 3, 10, 5);
    ctx.fillStyle = def.color;
    roundRect(ctx, -len, -W, len * 2, W * 2, def.shape === 'coupe' ? 9 : 5); ctx.fill();
    ctx.fillStyle = def.dark;
    const cabLen = def.shape === 'tourer' ? 16 : 12;
    roundRect(ctx, -2, -W + 4, cabLen, W * 2 - 8, 4); ctx.fill(); // cabin glass
    ctx.fillStyle = def.accent;
    ctx.fillRect(len - 5, -W + 2, 3, W * 2 - 4); // nose band
    if (def.shape === 'hatch') {
      ctx.fillStyle = def.dark;
      ctx.fillRect(-len, -W + 2, 4, W * 2 - 4); // tailgate
    }
  }
  // Player marker: a small white ring + chevron so your car is unmistakable.
  if (isPlayer) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, L + 7, W + 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSkids(ctx, skids) {
  ctx.strokeStyle = 'rgba(20,20,22,0.45)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const s of skids) {
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSmoke(ctx, puffs) {
  for (const p of puffs) {
    ctx.globalAlpha = Math.max(0, p.life * 0.5);
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- HUD ----

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, view, w, h) {
  const race = view.race;
  const player = view.player;
  ctx.textBaseline = 'alphabetic';
  // Top-left: lap + position.
  panel(ctx, 12, 12, 196, 64);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(race.lap, race.laps)}/${race.laps}`, 24, 40);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`P${race.position} / ${race.field}`, 24, 64);
  // Top-right: speed.
  const kmh = Math.round(Math.abs(player.speed) * KMH);
  panel(ctx, w - 208, 12, 196, 64);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, w - 66, 46);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText('km/h', w - 24, 46);
  // Speed bar.
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(w - 196, 58, 172, 6);
  ctx.fillStyle = kmh > 200 ? '#e8442e' : '#ffd23e';
  ctx.fillRect(w - 196, 58, 172 * Math.min(1, kmh / 260), 6);
  ctx.textAlign = 'left';
  // Top-centre: race time + gap.
  panel(ctx, w / 2 - 110, 12, 220, 44);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(formatTime(race.time), w / 2, 30);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(race.gapText, w / 2, 48);
  ctx.textAlign = 'left';
  // Bottom-left: controls hint.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WASD / arrows to drive · drag mouse to steer · R restart · M mute', 14, h - 14);
  // Drift / scrape flash.
  if (player.drifting) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIFT!', w / 2, h - 84);
    ctx.textAlign = 'left';
  }
  drawMinimap(ctx, view, w, h);
}

function drawMinimap(ctx, view, w, h) {
  const bounds = trackBounds();
  const size = 150;
  const x0 = w - size - 16;
  const y0 = h - size - 16;
  panel(ctx, x0 - 8, y0 - 8, size + 16, size + 16);
  const sx = size / (bounds.maxX - bounds.minX);
  const sy = size / (bounds.maxY - bounds.minY);
  const s = Math.min(sx, sy);
  const ox = x0 + (size - (bounds.maxX - bounds.minX) * s) / 2;
  const oy = y0 + (size - (bounds.maxY - bounds.minY) * s) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  TRACK.samples.forEach((p, i) => {
    const x = ox + (p.x - bounds.minX) * s;
    const y = oy + (p.y - bounds.minY) * s;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const c of view.cars) {
    const x = ox + (c.x - bounds.minX) * s;
    const y = oy + (c.y - bounds.minY) * s;
    ctx.fillStyle = c === view.player ? '#fff' : c.def.color;
    ctx.beginPath();
    ctx.arc(x, y, c === view.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (c === view.player) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// ---- Screens ----

function drawCountdown(ctx, view, w, h) {
  const lights = view.countdownLights; // 0..3 lit
  const cx = w / 2;
  const cy = 150; // below the HUD, never covering the grid
  ctx.fillStyle = 'rgba(10,14,20,0.78)';
  roundRect(ctx, cx - 150, cy - 46, 300, 92, 12);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx - 80 + i * 80, cy, 26, 0, Math.PI * 2);
    ctx.fillStyle = i < lights ? '#e8442e' : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(view.countdownText, cx, cy + 78);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, view, w, h) {
  ctx.fillStyle = 'rgba(8,16,24,0.82)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('EMBER COAST', w / 2, h / 2 - 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('GRAND PRIX', w / 2, h / 2 - 96);
  ctx.fillStyle = '#c8d6e2';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('3 laps · 6 cars · one coastal loop — brake early, win the hairpin.', w / 2, h / 2 - 58);
  // Car select.
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('CHOOSE YOUR CAR  (keys 1–3, or click)', w / 2, h / 2 - 16);
  const cards = view.carChoices;
  const cw = 250, ch = 108, gap = 18;
  const total = cards.length * cw + (cards.length - 1) * gap;
  cards.forEach((car, i) => {
    const x = w / 2 - total / 2 + i * (cw + gap);
    const y = h / 2 + 6;
    ctx.fillStyle = i === view.selectedCar ? 'rgba(255,210,62,0.22)' : 'rgba(255,255,255,0.07)';
    ctx.strokeStyle = i === view.selectedCar ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = i === view.selectedCar ? 3 : 1;
    roundRect(ctx, x, y, cw, ch, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(x + 34, y + 30, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(car.name, x + 60, y + 30);
    ctx.fillStyle = '#c8d6e2';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`Top ${Math.round(car.topSpeed * KMH)} km/h`, x + 60, y + 52);
    ctx.fillText(car.blurb, x + 14, y + 80, cw - 28);
  });
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press ENTER or click to race', w / 2, h / 2 + 160);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows drive · drag the mouse to steer · R restarts · M mutes', w / 2, h / 2 + 188);
  ctx.textAlign = 'left';
}

function drawResults(ctx, view, w, h) {
  ctx.fillStyle = 'rgba(8,16,24,0.85)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(view.race.won ? 'YOU WIN THE EMBER COAST!' : 'RACE OVER', w / 2, 110);
  ctx.fillStyle = '#fff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`Your time ${formatTime(view.race.playerTime)} · Best lap ${formatTime(view.race.bestLap)}`, w / 2, 146);
  const rows = view.race.results;
  const y0 = 190;
  rows.forEach((r, i) => {
    const y = y0 + i * 44;
    ctx.fillStyle = i === 0 ? 'rgba(255,210,62,0.16)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, w / 2 - 260, y - 28, 520, 38, 8);
    ctx.fill();
    ctx.fillStyle = r.isPlayer ? '#ffd23e' : '#fff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}`, w / 2 - 244, y);
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(w / 2 - 200, y - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = r.isPlayer ? '#ffd23e' : '#fff';
    ctx.fillText(r.name, w / 2 - 180, y);
    ctx.textAlign = 'right';
    ctx.fillText(r.timeText, w / 2 + 244, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to race again', w / 2, y0 + rows.length * 44 + 30);
  ctx.textAlign = 'left';
}

function drawPaused(ctx, w, h) {
  ctx.fillStyle = 'rgba(8,16,24,0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED — press P to resume', w / 2, h / 2);
  ctx.textAlign = 'left';
}

// ---- Main render ----

export function render(ctx, view, w, h) {
  if (!groundPattern) makeGround(ctx);
  ctx.clearRect(0, 0, w, h);
  if (view.phase === 'title' || view.phase === 'results') {
    // Behind the overlay, show the track from above so the screen still
    // reads as a racing game.
    drawWorld(ctx, view, w, h, true);
    if (view.phase === 'title') drawTitle(ctx, view, w, h);
    else drawResults(ctx, view, w, h);
    return;
  }
  drawWorld(ctx, view, w, h, false);
  drawHud(ctx, view, w, h);
  if (view.phase === 'countdown') drawCountdown(ctx, view, w, h);
  if (view.phase === 'paused') drawPaused(ctx, w, h);
  if (view.phase === 'finished-flash') {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINISH!', w / 2, 120);
    ctx.textAlign = 'left';
  }
}

function drawWorld(ctx, view, w, h, overview) {
  const player = view.player;
  // Base fill so the frame is never empty outside the drawn ground.
  ctx.fillStyle = WORLD_COLORS.grass;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  if (overview) {
    // Fit the whole track on screen.
    const bounds = trackBounds();
    const s = Math.min(w / (bounds.maxX - bounds.minX + 300), h / (bounds.maxY - bounds.minY + 300));
    ctx.translate(w / 2, h / 2);
    ctx.scale(s, s);
    ctx.translate(-(bounds.minX + bounds.maxX) / 2, -(bounds.minY + bounds.maxY) / 2);
  } else {
    const zoom = view.zoom;
    ctx.translate(w / 2, h / 2);
    ctx.scale(zoom, zoom);
    const lookX = Math.cos(player.heading) * view.lookAhead;
    const lookY = Math.sin(player.heading) * view.lookAhead;
    ctx.translate(-(player.x + lookX), -(player.y + lookY));
  }
  // Ground: fill the visible world with the grass pattern.
  ctx.fillStyle = groundPattern;
  const bounds = trackBounds();
  ctx.fillRect(bounds.minX - 400, bounds.minY - 400, (bounds.maxX - bounds.minX) + 800, (bounds.maxY - bounds.minY) + 800);
  // A strip of sea along the top edge, for the coastal feel.
  ctx.fillStyle = WORLD_COLORS.water;
  ctx.fillRect(bounds.minX - 400, bounds.minY - 400, (bounds.maxX - bounds.minX) + 800, 260);
  ctx.fillStyle = WORLD_COLORS.sand;
  ctx.fillRect(bounds.minX - 400, bounds.minY - 150, (bounds.maxX - bounds.minX) + 800, 26);
  drawTrack(ctx);
  drawSkids(ctx, view.skids);
  for (const car of view.cars) drawCar(ctx, car, car === player);
  drawSmoke(ctx, view.puffs);
  ctx.restore();
}
