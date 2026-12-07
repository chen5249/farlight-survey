// Everything the player sees: the starfield, the planets, the ship, the HUD,
// the discovery log and the minimap, drawn on one canvas. No images anywhere:
// every planet, glow and nebula is painted from gradients and circles.
import { VIEW, WORLD } from './config.js';
import { makeRandom } from './random.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, surveyProgress } from './world.js';

const STAR_LAYERS = [
  { count: 170, parallax: 0.25, size: 1, alpha: 0.5 },
  { count: 120, parallax: 0.5, size: 1.6, alpha: 0.75 },
  { count: 60, parallax: 0.8, size: 2.4, alpha: 1 },
];

let starCache = null;
function stars(seed) {
  if (starCache !== null && starCache.seed === seed) return starCache;
  const random = makeRandom(seed * 7919 + 13);
  const layers = STAR_LAYERS.map((layer) => ({
    ...layer,
    points: Array.from({ length: layer.count }, () => ({
      x: random() * WORLD.width, y: random() * WORLD.height,
      twinkle: random() * Math.PI * 2,
    })),
  }));
  const nebulae = [
    { x: 900, y: 700, r: 620, color: 'rgba(76, 29, 149, 0.20)' },
    { x: 2700, y: 1900, r: 700, color: 'rgba(19, 78, 94, 0.20)' },
    { x: 1900, y: 400, r: 480, color: 'rgba(134, 25, 25, 0.13)' },
  ];
  starCache = { seed, layers, nebulae };
  return starCache;
}

function drawBackground(ctx, camera, world, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#050914');
  gradient.addColorStop(0.55, '#0a1128');
  gradient.addColorStop(1, '#12081f');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const sky = stars(world.seed);
  for (const nebula of sky.nebulae) {
    const sx = nebula.x - camera.x;
    const sy = nebula.y - camera.y;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, nebula.r);
    glow.addColorStop(0, nebula.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - nebula.r, sy - nebula.r, nebula.r * 2, nebula.r * 2);
  }
  // Stars tile across the screen and drift with the camera at their own depth.
  const wrap = (value, size) => ((value % size) + size) % size;
  for (const layer of sky.layers) {
    for (const star of layer.points) {
      const sx = wrap(star.x - camera.x * layer.parallax, VIEW.width + 8) - 4;
      const sy = wrap(star.y - camera.y * layer.parallax, VIEW.height + 8) - 4;
      const twinkle = 0.7 + 0.3 * Math.sin(time * 1.7 + star.twinkle);
      ctx.globalAlpha = layer.alpha * twinkle;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(sx, sy, layer.size, layer.size);
    }
  }
  ctx.globalAlpha = 1;
}

function drawOrbitRing(ctx, body) {
  if (body.kind !== 'planet' || body.orbit !== 1) return;
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(body.x, body.y, body.radius * 1.7, body.radius * 0.45, -0.4, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBody(ctx, body, time) {
  const [light, dark, glow] = body.palette;
  const halo = ctx.createRadialGradient(body.x, body.y, body.radius * 0.6, body.x, body.y, body.radius * 2.1);
  halo.addColorStop(0, glow + '33');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(body.x - body.radius * 2.1, body.y - body.radius * 2.1, body.radius * 4.2, body.radius * 4.2);
  const sphere = ctx.createRadialGradient(
    body.x - body.radius * 0.35, body.y - body.radius * 0.4, body.radius * 0.1,
    body.x, body.y, body.radius,
  );
  sphere.addColorStop(0, light);
  sphere.addColorStop(0.6, dark);
  sphere.addColorStop(1, '#0b1020');
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
  ctx.fill();
  if (body.craters) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (const crater of body.craters) {
      ctx.beginPath();
      ctx.arc(body.x + crater.dx, body.y + crater.dy, crater.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (body.kind === 'comet') {
    const tail = ctx.createLinearGradient(body.x, body.y, body.x + 150, body.y - 60);
    tail.addColorStop(0, 'rgba(178, 245, 234, 0.7)');
    tail.addColorStop(1, 'rgba(178, 245, 234, 0)');
    ctx.strokeStyle = tail;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(body.x, body.y);
    ctx.lineTo(body.x + 150, body.y - 60);
    ctx.stroke();
  }
  if (body.kind === 'derelict') {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(body.x - 22, body.y - 8, 44, 16);
    ctx.beginPath();
    ctx.moveTo(body.x - 30, body.y);
    ctx.lineTo(body.x - 22, body.y);
    ctx.moveTo(body.x + 22, body.y);
    ctx.lineTo(body.x + 30, body.y);
    ctx.stroke();
    const blink = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.fillStyle = `rgba(252, 129, 129, ${blink})`;
    ctx.beginPath();
    ctx.arc(body.x + 26, body.y - 10, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (body.kind === 'base') {
    ctx.strokeStyle = '#a0aec0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius + 14, 0, Math.PI * 2);
    ctx.setLineDash([8, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PORT MERIDIAN', body.x, body.y + body.radius + 32);
  }
  const label = body.surveyed ? `${body.name} ✓` : body.name;
  ctx.fillStyle = body.surveyed ? 'rgba(104, 211, 145, 0.95)' : 'rgba(226, 232, 240, 0.9)';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, body.x, body.y - body.radius - 10);
  if (!body.surveyed && body.kind !== 'base') {
    ctx.fillStyle = 'rgba(251, 211, 141, 0.9)';
    ctx.font = '11px monospace';
    ctx.fillText('unsurveyed', body.x, body.y - body.radius - 26);
  }
}

function drawShip(ctx, world, time) {
  const ship = world.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flicker = 12 + Math.random() * 10;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + flicker + 14);
    flame.addColorStop(0, '#fbd38d');
    flame.addColorStop(0.5, '#ed8936');
    flame.addColorStop(1, 'rgba(237, 137, 54, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + flicker + 12);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(11, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b6cb0';
  ctx.beginPath();
  ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#63b3ed';
  ctx.beginPath();
  ctx.arc(-1, -5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
  ctx.strokeStyle = `rgba(99, 179, 237, ${0.25 + 0.35 * pulse})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2);
  ctx.stroke();
}

function drawScanPulse(ctx, world) {
  const pulse = world.scanPulse;
  if (pulse === null) return;
  const progress = pulse.age / 0.55;
  const radius = 20 + progress * 240;
  ctx.strokeStyle = `rgba(104, 211, 145, ${1 - progress})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(104, 211, 145, ${(1 - progress) * 0.35})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, WORLD.scanRange, 0, Math.PI * 2);
  ctx.stroke();
}

function drawNavLine(ctx, world) {
  const target = world.navTarget;
  if (target === null) return;
  const body = world.bodies.find((b) => b.name === target);
  if (!body) {
    world.navTarget = null;
    return;
  }
  ctx.strokeStyle = 'rgba(251, 211, 141, 0.8)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(world.ship.x, world.ship.y);
  ctx.lineTo(body.x, body.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const dist = Math.round(Math.hypot(body.x - world.ship.x, body.y - world.ship.y));
  ctx.fillStyle = '#fbd38d';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`NAV ${body.name} — ${dist} km`, world.ship.x + 24, world.ship.y - 22);
}

function drawFuelCaches(ctx, world, time) {
  for (const cache of world.caches) {
    if (cache.taken) continue;
    const bob = Math.sin(time * 2 + cache.x) * 4;
    ctx.strokeStyle = '#fbd38d';
    ctx.lineWidth = 2;
    ctx.strokeRect(cache.x - 11, cache.y + bob - 11, 22, 22);
    ctx.fillStyle = '#fbd38d';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL', cache.x, cache.y + bob + 26);
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function bar(ctx, x, y, width, height, fraction, fill, label) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * Math.min(1, Math.max(0, fraction))), height - 2);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + height / 2 + 4);
}

function drawHud(ctx, world) {
  ctx.fillStyle = 'rgba(5, 9, 20, 0.85)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
  ctx.strokeStyle = 'rgba(99, 179, 237, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.hudHeight);
  ctx.lineTo(VIEW.width, VIEW.hudHeight);
  ctx.stroke();
  const fuelColor = world.fuel < 25 ? '#fc8181' : '#68d391';
  bar(ctx, 12, 12, 210, 22, world.fuel / 100, fuelColor, `FUEL ${Math.ceil(world.fuel)}`);
  const progress = surveyProgress(world);
  ctx.fillStyle = '#fbd38d';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`SURVEY ${world.points} pts`, 244, 28);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px monospace';
  ctx.fillText(`SITES ${progress.done}/${progress.total}`, 430, 28);
  const minutes = Math.floor(world.timeLeft / 60);
  const seconds = Math.floor(world.timeLeft % 60).toString().padStart(2, '0');
  ctx.fillStyle = world.timeLeft < 60 ? '#fc8181' : '#e2e8f0';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(`T-${minutes}:${seconds}`, 560, 28);
  const resources = ['Helium-3', 'Crystite', 'Water Ice', 'Relic Data'];
  ctx.font = '12px monospace';
  ctx.fillStyle = '#a0aec0';
  let rx = 680;
  for (const name of resources) {
    ctx.fillText(`${name.split(' ')[0]}:${world.resources[name]}`, rx, 28);
    rx += 105;
  }
  ctx.fillStyle = '#a0aec0';
  ctx.font = '11px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('FARLIGHT SURVEY', VIEW.width - 14, 28);
  ctx.textAlign = 'left';
}

function drawLog(ctx, world) {
  const x = VIEW.width - VIEW.logWidth - 12;
  const y = VIEW.hudHeight + 12;
  const height = 148;
  ctx.fillStyle = 'rgba(5, 9, 20, 0.78)';
  ctx.fillRect(x, y, VIEW.logWidth, height);
  ctx.strokeStyle = 'rgba(99, 179, 237, 0.35)';
  ctx.strokeRect(x, y, VIEW.logWidth, height);
  ctx.fillStyle = '#63b3ed';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('— SHIP LOG —', x + 10, y + 18);
  ctx.font = '11px monospace';
  const colors = { info: '#a0aec0', survey: '#68d391', discovery: '#fbd38d', warn: '#fc8181' };
  let lineY = y + 38;
  for (const entry of world.log) {
    ctx.fillStyle = colors[entry.kind] || colors.info;
    const text = entry.text.length > 40 ? entry.text.slice(0, 39) + '…' : entry.text;
    ctx.fillText(text, x + 10, lineY);
    lineY += 17;
  }
}

function drawMinimap(ctx, world) {
  const width = 250;
  const height = 180;
  const x = VIEW.width - width - 12;
  const y = VIEW.height - height - 34;
  ctx.fillStyle = 'rgba(5, 9, 20, 0.78)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = 'rgba(99, 179, 237, 0.35)';
  ctx.strokeRect(x, y, width, height);
  ctx.fillStyle = '#63b3ed';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('SYSTEM MAP', x + 8, y + 15);
  const sx = (width - 16) / WORLD.width;
  const sy = (height - 30) / WORLD.height;
  const scale = Math.min(sx, sy);
  const ox = x + 8;
  const oy = y + 22;
  for (const body of world.bodies) {
    if (body.hidden) continue;
    const px = ox + body.x * scale;
    const py = oy + body.y * scale;
    ctx.fillStyle = body.surveyed ? '#68d391' : body.kind === 'base' ? '#e2e8f0' : '#fbd38d';
    ctx.beginPath();
    ctx.arc(px, py, body.kind === 'base' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const cache of world.caches) {
    if (cache.taken) continue;
    ctx.fillStyle = '#ed8936';
    ctx.fillRect(ox + cache.x * scale - 2, oy + cache.y * scale - 2, 4, 4);
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(ox + world.ship.x * scale - 4, oy + world.ship.y * scale - 4, 8, 8);
  ctx.fillStyle = '#a0aec0';
  ctx.font = '10px monospace';
  ctx.fillText('green = surveyed   gold = unsurveyed', x + 8, y + height - 6);
}

function drawHints(ctx) {
  ctx.fillStyle = 'rgba(5, 9, 20, 0.7)';
  ctx.fillRect(0, VIEW.height - 26, VIEW.width, 26);
  ctx.fillStyle = '#a0aec0';
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / ARROWS thrust    SPACE scan    CLICK a world to set nav target    CLICK empty space to scan    R restart', 12, VIEW.height - 8);
}

function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbd38d';
  ctx.font = 'bold 52px monospace';
  ctx.fillText('FARLIGHT SURVEY', VIEW.width / 2, 210);
  ctx.fillStyle = '#63b3ed';
  ctx.font = '16px monospace';
  ctx.fillText('Chart the uncharted Virel Reach — nine worlds, two anomalies, one hidden star.', VIEW.width / 2, 252);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '14px monospace';
  const lines = [
    'Pilot the scout ship Kestrel Light with WASD or the arrow keys.',
    'Press SPACE (or click empty space) to fire a scan pulse: worlds inside it are surveyed.',
    'Click a world to lock a nav target. Fuel burns on every thrust and every scan —',
    'refuel only at Port Meridian, or grab a drifting fuel cache.',
    'Survey every site before the 5:00 mission clock runs out. The derelict SS Halcyon',
    'hides a secret: its log points to a world no chart has ever shown.',
  ];
  let ly = 310;
  for (const line of lines) {
    ctx.fillText(line, VIEW.width / 2, ly);
    ly += 26;
  }
  const blink = 0.55 + 0.45 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(104, 211, 145, ${blink})`;
  ctx.font = 'bold 20px monospace';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 540);
  ctx.fillStyle = '#a0aec0';
  ctx.font = '12px monospace';
  ctx.fillText('An original game — art, names and sounds made for this mission.', VIEW.width / 2, 580);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.86)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const complete = world.screen === SCREEN_COMPLETE;
  ctx.fillStyle = complete ? '#68d391' : '#fc8181';
  ctx.font = 'bold 44px monospace';
  ctx.fillText(complete ? 'SURVEY COMPLETE' : 'MISSION OVER', VIEW.width / 2, 260);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '16px monospace';
  ctx.fillText(world.endReason || (complete ? 'Every site in the Virel Reach is charted.' : ''), VIEW.width / 2, 305);
  const progress = surveyProgress(world);
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = '#fbd38d';
  ctx.fillText(`FINAL SCORE  ${world.points} pts   —   SITES ${progress.done}/${progress.total}`, VIEW.width / 2, 360);
  ctx.fillStyle = '#a0aec0';
  ctx.font = '14px monospace';
  const res = ['Helium-3', 'Crystite', 'Water Ice', 'Relic Data'];
  ctx.fillText(res.map((name) => `${name}: ${world.resources[name]}`).join('    '), VIEW.width / 2, 400);
  ctx.fillStyle = '#68d391';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW.width / 2, 470);
  ctx.textAlign = 'left';
}

/** Where the camera sits so the ship stays in view inside the world. */
export function cameraFor(world) {
  const playWidth = VIEW.width - VIEW.logWidth - 24;
  const playHeight = VIEW.height - VIEW.hudHeight - 40;
  let x = world.ship.x - playWidth / 2;
  let y = world.ship.y - VIEW.hudHeight - playHeight / 2 + 20;
  x = Math.min(WORLD.width - playWidth, Math.max(0, x));
  y = Math.min(WORLD.height - playHeight, Math.max(0, y));
  return { x, y, playWidth, playHeight };
}

/** Draw one frame of the game, whatever screen it is on. */
export function drawFrame(ctx, world, time) {
  const camera = cameraFor(world);
  drawBackground(ctx, camera, world, time);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  for (const body of world.bodies) {
    if (body.hidden) continue;
    if (body.x < camera.x - 200 || body.x > camera.x + camera.playWidth + 200) continue;
    if (body.y < camera.y - 200 || body.y > camera.y + camera.playHeight + 200) continue;
    drawOrbitRing(ctx, body);
    drawBody(ctx, body, time);
  }
  drawFuelCaches(ctx, world, time);
  drawNavLine(ctx, world);
  drawScanPulse(ctx, world);
  drawParticles(ctx, world);
  drawShip(ctx, world, time);
  ctx.restore();
  if (world.screen === SCREEN_PLAY || world.screen === SCREEN_COMPLETE || world.screen === SCREEN_OVER) {
    drawHud(ctx, world);
    drawLog(ctx, world);
    drawMinimap(ctx, world);
    drawHints(ctx);
  }
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world, time);
  if (world.screen === SCREEN_COMPLETE || world.screen === SCREEN_OVER) drawEnd(ctx, world);
}
