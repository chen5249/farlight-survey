// A simple autopilot that flies the real rules: it picks the nearest unsurveyed
// site, steers toward it with a brake, scans when close, and heads home to refuel
// when the tank runs low. The screenshot scenes use it to play the game for real,
// and a player can watch how a route is meant to flow.
import { WORLD } from './config.js';

/** The next site worth flying to, or null when everything is surveyed. */
export function nextSite(world) {
  let best = null;
  let bestDist = Infinity;
  for (const body of world.bodies) {
    if (body.surveyed || body.hidden) continue;
    if (body.kind !== 'planet' && body.kind !== 'derelict' && body.kind !== 'comet') continue;
    const dist = Math.hypot(body.x - world.ship.x, body.y - world.ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = body;
    }
  }
  return best;
}

/**
 * A thrust vector toward `target` with braking: full speed far away, a gentle
 * approach close in, and a counter-thrust when the ship is overshooting.
 */
export function steerToward(world, target) {
  const ship = world.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return { x: 0, y: 0 };
  const wantSpeed = Math.min(WORLD.maxSpeed * 0.85, 60 + dist * 0.55);
  const wantVx = (dx / dist) * wantSpeed;
  const wantVy = (dy / dist) * wantSpeed;
  let ax = wantVx - ship.vx;
  let ay = wantVy - ship.vy;
  const len = Math.hypot(ax, ay);
  // Close enough to the wanted velocity: coast and save fuel.
  if (len < 22) return { x: 0, y: 0 };
  return { x: ax / len, y: ay / len };
}

/**
 * One autopilot decision: where to thrust, and whether to scan. `prefer` names a
 * body to chase first (used by the discovery shot); otherwise the nearest site.
 */
export function autopilot(world, prefer) {
  const ship = world.ship;
  const base = world.bodies[0];
  const baseDist = Math.hypot(base.x - ship.x, base.y - ship.y);
  // Fuel to fly home, with margin: never start a leg you cannot come back from.
  const reserve = (baseDist / 180) * WORLD.thrustBurn + 18;
  if (world.fuel < Math.max(35, reserve) && baseDist > WORLD.refuelRadius + 40) {
    return { thrust: steerToward(world, base), scan: false };
  }
  let target = null;
  if (prefer) target = world.bodies.find((b) => b.name === prefer && !b.surveyed && !b.hidden) || null;
  if (target === null) target = nextSite(world);
  if (target === null) return { thrust: { x: 0, y: 0 }, scan: false };
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  // A survey lock needs a steady ship: only fire once braked below lock speed.
  const scan = dist < 130 && speed < WORLD.scanMaxSpeed - 5 && world.scanCooldown <= 0 && world.fuel > WORLD.scanCost + 6;
  return { thrust: steerToward(world, target), scan };
}
