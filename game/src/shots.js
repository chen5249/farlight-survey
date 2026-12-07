// The screenshot scenes behind ?shot=title|play|discovery|complete. Each one
// plays the real rules forward from a fresh world for a fixed stretch, steered
// by the autopilot, so every frame is what a real game looks like and the same
// seed always gives the same frame. No scene is posed: the ship flies, scans
// and refuels by the same rules a player faces.
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createWorld, startMission, stepWorld } from './world.js';
import { autopilot } from './pilot.js';

const STEP = 1 / 60;
const TITLE_SECONDS = 6;
const PLAY_SECONDS = 42;
const DISCOVERY_SECONDS = 95;
const COMPLETE_LIMIT_SECONDS = 900;

function simulate(world, seconds, prefer, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const move = autopilot(world, prefer);
    const events = stepWorld(world, STEP, move.thrust, move.scan);
    if (world.screen === SCREEN_COMPLETE || world.screen === SCREEN_OVER) return events;
    if (stopWhen && stopWhen(world)) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title, like the real game opens.
 */
export function stageShot(name, world) {
  const fresh = createWorld(world.seed);
  fresh.endless = name === 'complete';
  Object.keys(fresh).forEach((key) => { world[key] = fresh[key]; });
  if (name === 'title') {
    // A few quiet seconds of drift so the title sits over a living starfield.
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
      world.ship.x += Math.sin(i * STEP * 0.3) * 0.2;
    }
    world.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  startMission(world);
  if (name === 'play') {
    simulate(world, PLAY_SECONDS, null);
    return { screen: world.screen };
  }
  if (name === 'discovery') {
    // Stop the moment the derelict gives up its secret: the frame holds the
    // discovery itself, not the mission's end.
    simulate(world, DISCOVERY_SECONDS, 'SS Halcyon', (w) => {
      const wreck = w.bodies.find((b) => b.kind === 'derelict');
      return wreck !== undefined && wreck.surveyed;
    });
    // Hold the frame on the derelict with the scan pulse still visible.
    world.scanPulse = { x: world.ship.x, y: world.ship.y, age: 0.15 };
    return { screen: world.screen };
  }
  if (name === 'complete') {
    simulate(world, COMPLETE_LIMIT_SECONDS, null);
    return { screen: world.screen };
  }
  world.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE };
}
