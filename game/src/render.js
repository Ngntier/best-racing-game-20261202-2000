// Ember Circuit — one clear job: everything on screen. The track and the cars
// are drawn from the world state in world coordinates through a camera that
// follows the player; the HUD, countdown lights, minimap and the title,
// paused and race-over screens are drawn in screen coordinates on top.
import { CAR, DRIVERS, LAPS, RACE, TRACK } from './config.js';
import { createRandom } from './random.js';
import { formatMs, positionOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = 1;
  let camX = 0;
  let camY = 0;
  let camZoom = 0.8;
  // The camera eases toward the player, but the very first frame snaps onto
  // them: a staged screenshot paints only twice, so an easing camera would
  // still be sitting over empty grass.
  let camSnapped = false;
  // Fixed-seed scenery so every run looks the same: trees, tyre stacks and
  // grandstands placed where they never touch the asphalt.
  const decor = [];
  const decorRng = createRandom(20261202);

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  function buildDecor(track) {
    decor.length = 0;
    const b = track.bounds;
    for (let i = 0; i < 260; i += 1) {
      const x = decorRng.range(b.minX, b.maxX);
      const y = decorRng.range(b.minY, b.maxY);
      const near = track.nearest(x, y, 0);
      if (near.dist < TRACK.halfWidth + 90) continue;
      const roll = decorRng.next();
      if (roll < 0.62) decor.push({ kind: 'tree', x, y, r: decorRng.range(16, 30) });
      else if (roll < 0.8) decor.push({ kind: 'bush', x, y, r: decorRng.range(8, 15) });
      else if (roll < 0.9) decor.push({ kind: 'tyres', x, y, r: 12 });
      else decor.push({ kind: 'stand', x, y, w: decorRng.range(120, 220), h: 46, a: decorRng.range(0, Math.PI) });
    }
  }

  function trackPath(track) {
    ctx.beginPath();
    const s = track.samples;
    ctx.moveTo(s[0][0], s[0][1]);
    for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i][0], s[i][1]);
    ctx.closePath();
  }

  function drawTrack(world) {
    const track = world.track;
    // Asphalt shoulder, then the road, then thin white edges.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    trackPath(track);
    ctx.strokeStyle = '#23262e';
    ctx.lineWidth = TRACK.halfWidth * 2 + 18;
    ctx.stroke();
    trackPath(track);
    ctx.strokeStyle = '#333842';
    ctx.lineWidth = TRACK.halfWidth * 2;
    ctx.stroke();
    trackPath(track);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = TRACK.halfWidth * 2 - 6;
    ctx.stroke();
    trackPath(track);
    ctx.strokeStyle = '#3a3f4b';
    ctx.lineWidth = TRACK.halfWidth * 2 - 14;
    ctx.stroke();
    // Centre dashes.
    trackPath(track);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.setLineDash([30, 34]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Red/white curbs where the track bends hard (a hairpin turns ~0.16).
    for (let i = 0; i < track.count; i += 12) {
      if (Math.abs(track.curve[i]) < 0.06) continue;
      const s = track.samples[i];
      const t = track.tangent[i];
      const nx = -t[1];
      const ny = t[0];
      const red = Math.floor(i / 12) % 2 === 0;
      ctx.fillStyle = red ? '#e23b3b' : '#f5f2ea';
      for (const side of [-1, 1]) {
        const cx = s[0] + nx * side * (TRACK.halfWidth - 4);
        const cy = s[1] + ny * side * (TRACK.halfWidth - 4);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.atan2(t[1], t[0]));
        ctx.fillRect(-14, -7, 28, 14);
        ctx.restore();
      }
    }
    drawStartLine(track);
  }

  function drawStartLine(track) {
    const s = track.samples[0];
    const t = track.tangent[0];
    const nx = -t[1];
    const ny = t[0];
    const cols = 8;
    const rows = 2;
    const cell = (TRACK.halfWidth * 2) / cols;
    ctx.save();
    ctx.translate(s[0], s[1]);
    ctx.rotate(Math.atan2(t[1], t[0]));
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f2ea' : '#14161a';
        ctx.fillRect(-TRACK.halfWidth + c * cell, -12 + r * 12, cell, 12);
      }
    }
    ctx.restore();
  }

  function drawDecor() {
    for (const d of decor) {
      if (d.kind === 'tree') {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.arc(d.x + 5, d.y + 6, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d5c33';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2c7a45';
        ctx.beginPath();
        ctx.arc(d.x - d.r * 0.25, d.y - d.r * 0.25, d.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'bush') {
        ctx.fillStyle = '#2c7a45';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'tyres') {
        ctx.fillStyle = '#14161a';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2c2f36';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.a);
        ctx.fillStyle = '#4a3f66';
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
        ctx.fillStyle = '#ff8c42';
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, 10);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        for (let x = -d.w / 2 + 10; x < d.w / 2 - 8; x += 18) ctx.fillRect(x, -d.h / 2 + 16, 9, 12);
        ctx.restore();
      }
    }
  }

  function drawCar(car) {
    const w = CAR.width;
    const l = CAR.length;
    ctx.save();
    ctx.translate(car.x, car.y);
    // Soft shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(4, 6, l * 0.55, w * 0.62, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(car.angle);
    // Body: a readable silhouette — long nose, cockpit, rear wing.
    ctx.fillStyle = car.driver.color;
    roundRect(-l / 2, -w / 2, l, w, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    roundRect(-l * 0.08, -w / 2 + 2, l * 0.34, w - 4, 3);
    ctx.fill();
    // Cockpit and helmet.
    ctx.fillStyle = '#14161a';
    roundRect(-l * 0.02, -w * 0.32, l * 0.22, w * 0.64, 4);
    ctx.fill();
    ctx.fillStyle = car.driver.accent;
    ctx.beginPath();
    ctx.arc(l * 0.02, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Rear wing and nose stripe.
    ctx.fillStyle = '#14161a';
    ctx.fillRect(-l / 2 - 1, -w / 2 - 2, 5, w + 4);
    ctx.fillStyle = car.driver.accent;
    ctx.fillRect(l / 2 - 8, -2.5, 8, 5);
    // Number on the nose for the rivals, a drawn star for the player (a star
    // glyph renders as a hollow C in the headless font set, so draw it).
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (car.driver.player) {
      ctx.fillStyle = car.driver.accent;
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? 6 : 2.6;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = l * 0.28 + Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = car.driver.accent;
      ctx.fillText(String(DRIVERS.indexOf(car.driver) + 1), l * 0.28, 0);
    }
    ctx.restore();
    // Player marker so the eye finds your car at a glance.
    if (car.driver.player) {
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.angle);
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, l * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawParticles(world) {
    for (const s of world.skids) {
      ctx.strokeStyle = `rgba(10,10,12,${Math.min(0.5, s.life * 0.12)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    for (const p of world.particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(220,220,225,${a * 0.5})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = `rgba(255,200,60,${a})`;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      } else {
        ctx.fillStyle = `rgba(160,140,100,${a * 0.5})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(12,14,20,0.78)';
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawHud(world, screen) {
    const player = world.player;
    const pos = positionOf(world, player);
    const kmh = Math.round(Math.abs(player.speed) * RACE.kmhPerPx);
    const lap = Math.min(LAPS, player.lap + 1);
    // Lap panel, top left.
    panel(16, 14, 168, 64);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `800 26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`LAP ${lap}/${LAPS}`, 30, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(world.over ? 'RACE OVER' : `BEST ${formatMs(player.bestLap)}`, 30, 64);
    // Position, top centre.
    panel(width / 2 - 74, 14, 148, 64);
    ctx.fillStyle = pos === 1 ? '#ffd23e' : '#ffffff';
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`P${pos}`, width / 2, 46);
    ctx.fillStyle = '#c9cdd6';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`OF ${DRIVERS.length}`, width / 2, 66);
    // Speed and time, top right.
    panel(width - 196, 14, 180, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${kmh}`, width - 66, 46);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = '#c9cdd6';
    ctx.fillText('km/h', width - 30, 44);
    ctx.fillText(formatMs(world.raceMs), width - 30, 64);
    // Wrong-way warning, centre (plain text: the warning glyph is missing
    // from the headless font set).
    if (player.wrongWay && screen === SCREEN_PLAY && !world.over) {
      ctx.fillStyle = '#ff5252';
      ctx.font = `800 34px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('WRONG WAY', width / 2, 130);
    }
    if (world.message && world.elapsed < world.messageUntil) {
      ctx.fillStyle = world.message === 'GO!' ? '#7ee081' : '#ffd23e';
      ctx.font = `800 44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(world.message, width / 2, height / 2 - 120);
    }
    // Countdown lights. The thresholds carry a small epsilon: the countdown
    // is a float sum, so exactly 1.2 s left reads as 1.2000000000000073.
    if (world.phase === 'countdown') {
      const c = world.countdown;
      const lit = c > 2.21 ? 0 : c > 1.21 ? 1 : c > 0.21 ? 2 : 3;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(width / 2 - 70 + i * 70, 108, 24, 0, Math.PI * 2);
        ctx.fillStyle = i < lit ? '#ff3b30' : 'rgba(255,255,255,0.18)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    // Controls hint, bottom left (plain ASCII: arrow glyphs clip at the edge
    // in the headless font set).
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Arrows or WASD to drive · Space handbrake · R restart · P pause', 18, height - 16);
    drawMinimap(world);
  }

  function drawMinimap(world) {
    const track = world.track;
    const b = track.bounds;
    const mw = 190;
    const mh = 132;
    const mx = width - mw - 16;
    const my = height - mh - 16;
    const sx = mw / (b.maxX - b.minX);
    const sy = mh / (b.maxY - b.minY);
    const scale = Math.min(sx, sy);
    panel(mx - 8, my - 8, mw + 16, mh + 16);
    ctx.save();
    ctx.translate(mx, my);
    ctx.beginPath();
    for (let i = 0; i < track.count; i += 4) {
      const s = track.samples[i];
      const px = (s[0] - b.minX) * scale;
      const py = (s[1] - b.minY) * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const car of world.cars) {
      ctx.fillStyle = car.driver.color;
      ctx.beginPath();
      ctx.arc((car.x - b.minX) * scale, (car.y - b.minY) * scale, car.driver.player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.driver.player) {
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(8,8,16,0.55)';
    ctx.fillRect(0, 0, width, height);
    const cx = width / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a1f';
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText('EMBER CIRCUIT', cx, height * 0.3);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText('3 LAPS · 6 CARS · ONE SUNSET LOOP', cx, height * 0.3 + 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('Out-brake the pack into the hairpin. Mind the carousel. First to the line wins.', cx, height * 0.3 + 76);
    // Start button.
    const bw = 300;
    const bh = 62;
    const bx = cx - bw / 2;
    const by = height * 0.52;
    ctx.fillStyle = '#ff5a1f';
    roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText('START RACE', cx, by + 40);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('Press Space / Enter or click START — arrows or WASD to drive', cx, by + 96);
    ctx.fillText('R restarts instantly · P pauses · Space is the handbrake', cx, by + 120);
    return { startButton: { x: bx, y: by, w: bw, h: bh } };
  }

  function drawOver(world) {
    ctx.fillStyle = 'rgba(8,8,16,0.62)';
    ctx.fillRect(0, 0, width, height);
    const cx = width / 2;
    const pos = positionOf(world, world.player);
    const panelW = 560;
    const panelH = 430;
    const px = cx - panelW / 2;
    const py = height / 2 - panelH / 2;
    panel(px, py, panelW, panelH);
    ctx.textAlign = 'center';
    ctx.fillStyle = pos === 1 ? '#ffd23e' : '#ffffff';
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(pos === 1 ? 'YOU WIN!' : `RACE OVER — P${pos}`, cx, py + 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(`FINAL TIME  ${formatMs(world.player.finishMs)}`, cx, py + 104);
    ctx.fillStyle = '#c9cdd6';
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(`BEST LAP  ${formatMs(world.player.bestLap)}`, cx, py + 132);
    // Results table.
    const sorted = [...world.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishMs - b.finishMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    ctx.textAlign = 'left';
    ctx.font = `600 18px ${FONT}`;
    sorted.forEach((car, i) => {
      const y = py + 172 + i * 32;
      const mine = car === world.player;
      if (mine) {
        ctx.fillStyle = 'rgba(255,210,62,0.16)';
        ctx.fillRect(px + 16, y - 22, panelW - 32, 30);
      }
      ctx.fillStyle = car.driver.color;
      ctx.fillRect(px + 30, y - 14, 14, 14);
      ctx.fillStyle = mine ? '#ffd23e' : '#ffffff';
      ctx.fillText(`${i + 1}.  ${car.driver.name}`, px + 56, y);
      ctx.textAlign = 'right';
      ctx.fillText(car.finished ? formatMs(car.finishMs) : `LAP ${Math.min(LAPS, car.lap + 1)}`, px + panelW - 30, y);
      ctx.textAlign = 'left';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('Press R or click to race again', cx, py + panelH - 18);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,8,16,0.6)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 48px ${FONT}`;
    ctx.fillText('PAUSED', width / 2, height / 2);
    ctx.font = `600 18px ${FONT}`;
    ctx.fillStyle = '#c9cdd6';
    ctx.fillText('Press P to keep racing', width / 2, height / 2 + 36);
  }

  return {
    resize,
    buildDecor,
    draw(world, screen, best) {
      resize();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Camera: on the title screen show the whole loop; in the race follow
      // the player, zoomed so the next corner is always in view.
      const track = world.track;
      if (screen === SCREEN_TITLE) {
        const b = track.bounds;
        camZoom = Math.min(width / (b.maxX - b.minX), height / (b.maxY - b.minY)) * 0.94;
        camX = (b.minX + b.maxX) / 2;
        camY = (b.minY + b.maxY) / 2;
      } else {
        const targetZoom = Math.min(width / 1500, height / 950);
        const p = world.player;
        if (!camSnapped) {
          camZoom = targetZoom;
          camX = p.x;
          camY = p.y;
          camSnapped = true;
        }
        camZoom += (targetZoom - camZoom) * 0.08;
        camX += (p.x - camX) * 0.12;
        camY += (p.y - camY) * 0.12;
      }
      // Dusk grass.
      ctx.fillStyle = '#224d2a';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-camX, -camY);
      drawDecor();
      drawTrack(world);
      drawParticles(world);
      // Cars furthest back first, so overlaps read correctly.
      const sorted = [...world.cars].sort((a, b) => a.y - b.y);
      for (const car of sorted) drawCar(car);
      ctx.restore();
      if (screen === SCREEN_TITLE) return drawTitle(world);
      drawHud(world, screen);
      if (screen === SCREEN_OVER) drawOver(world);
      else if (screen === SCREEN_PAUSED) drawPaused();
      return {};
    },
  };
}
