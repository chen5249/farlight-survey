// Farlight Survey: the bootstrap. It wires the canvas to the world, runs the
// frame loop, turns key presses and clicks into thrusts and scans, and stages
// the deterministic screenshot scenes behind ?shot=.
import { VIEW, WORLD } from './config.js';
import { attachInput, scanPressed, thrustVector } from './input.js';
import { unlockAudio } from './audio.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createWorld, startMission, stepWorld } from './world.js';
import { cameraFor, drawFrame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale);
  canvas.height = Math.round(VIEW.height * scale);
  canvas.style.width = `${VIEW.width * scale}px`;
  canvas.style.height = `${VIEW.height * scale}px`;
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
}

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
const shot = params.get('shot');
const world = createWorld(seed);

attachInput(canvas, {
  onKey(code) {
    unlockAudio();
    if (code === 'Enter' && world.screen === SCREEN_TITLE) startMission(world);
    if (code === 'KeyR' && (world.screen === SCREEN_COMPLETE || world.screen === SCREEN_OVER)) startMission(world);
  },
  onClick(x, y) {
    unlockAudio();
    if (world.screen === SCREEN_TITLE) {
      startMission(world);
      return;
    }
    if (world.screen !== SCREEN_PLAY) return;
    // A click on a world locks it as the nav target; a click on empty space fires a scan.
    const camera = cameraFor(world);
    const scaleX = canvas.width / VIEW.width;
    const scaleY = canvas.height / VIEW.height;
    const worldX = x / scaleX + camera.x;
    const worldY = y / scaleY + camera.y;
    const hit = world.bodies.find(
      (body) => !body.hidden && Math.hypot(body.x - worldX, body.y - worldY) < body.radius + 18,
    );
    if (hit) {
      world.navTarget = world.navTarget === hit.name ? null : hit.name;
    } else {
      world.wantScan = true;
    }
  },
});

if (shot !== null) {
  stageShot(shot, world);
} else {
  world.screen = SCREEN_TITLE;
}

fitCanvas();
window.addEventListener('resize', fitCanvas);

let last = performance.now();
let time = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  if (world.screen === SCREEN_PLAY) {
    const events = stepWorld(world, dt, thrustVector(), scanPressed() || world.wantScan === true);
    void events;
    world.wantScan = false;
  }
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawFrame(ctx, world, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
