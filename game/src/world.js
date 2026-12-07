// The world of the Virel Reach: one star system, one survey ship, and the rules
// that make a route a decision. Fuel burns when you thrust and when you scan;
// only Port Meridian and the two drifting fuel caches put it back. The mission
// clock never stops, so every detour costs time you cannot buy back.
import { ANOMALIES, BODIES, FUEL_CACHES, HIDDEN_WORLD, SHIP, WORLD } from './config.js';
import { makeRandom, range } from './random.js';
import { playAlarm, playComplete, playDiscovery, playScan, playSurvey } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_OVER = 'over';

export const EVENT_SURVEYED = 1;
export const EVENT_DISCOVERED = 2;
export const EVENT_OVER = 4;

/** Lay the star system out from a seed: the same seed always builds the same map. */
export function buildBodies(seed) {
  const random = makeRandom(seed);
  const bodies = [];
  // Port Meridian, the home base, sits near the south-west corner; the ship starts beside it.
  bodies.push({
    name: WORLD.baseName, kind: 'base', resource: null, amount: 0, value: 0,
    x: 420, y: 2150, radius: 58, palette: ['#a0aec0', '#2d3748', '#e2e8f0'], surveyed: true, hidden: false,
  });
  const placed = [{ x: 420, y: 2150, radius: 220 }];
  for (const def of BODIES) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = range(random, 320, WORLD.width - 320);
      y = range(random, 320, WORLD.height - 320);
      tries += 1;
    } while (tries < 200 && placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.radius + def.radius + 260));
    placed.push({ x, y, radius: def.radius + 160 });
    bodies.push({
      ...def, x, y, surveyed: false, hidden: false,
      craters: Array.from({ length: 5 }, () => ({
        dx: range(random, -0.55, 0.55) * def.radius,
        dy: range(random, -0.55, 0.55) * def.radius,
        r: range(random, 0.08, 0.2) * def.radius,
      })),
    });
  }
  for (const def of ANOMALIES) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = range(random, 400, WORLD.width - 400);
      y = range(random, 400, WORLD.height - 400);
      tries += 1;
    } while (tries < 200 && placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.radius + def.radius + 300));
    placed.push({ x, y, radius: def.radius + 180 });
    bodies.push({ ...def, x, y, surveyed: false, hidden: false, craters: [] });
  }
  const caches = FUEL_CACHES.map((cache) => {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = range(random, 300, WORLD.width - 300);
      y = range(random, 300, WORLD.height - 300);
      tries += 1;
    } while (tries < 200 && placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.radius + 200));
    placed.push({ x, y, radius: 160 });
    return { ...cache, x, y, taken: false };
  });
  // The hidden world waits far out, off every chart, until the derelict gives it up.
  const hidden = {
    ...HIDDEN_WORLD, x: WORLD.width - 380, y: 360, surveyed: false, hidden: true,
    craters: Array.from({ length: 5 }, () => ({
      dx: range(random, -0.55, 0.55) * HIDDEN_WORLD.radius,
      dy: range(random, -0.55, 0.55) * HIDDEN_WORLD.radius,
      r: range(random, 0.08, 0.2) * HIDDEN_WORLD.radius,
    })),
  };
  return { bodies, caches, hidden };
}

/** A fresh mission: the ship, the clock, the fuel, the log and the score. */
export function createWorld(seed) {
  const layout = buildBodies(seed);
  return {
    seed,
    bodies: layout.bodies,
    caches: layout.caches,
    hidden: layout.hidden,
    ship: { x: 420, y: 2020, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: WORLD.startFuel,
    timeLeft: WORLD.missionSeconds,
    points: 0,
    resources: { 'Helium-3': 0, Crystite: 0, 'Water Ice': 0, 'Relic Data': 0 },
    surveyedCount: 0,
    log: [{ text: 'Mission start: survey the Virel Reach. All nine worlds, then home.', kind: 'info' }],
    screen: SCREEN_TITLE,
    scanCooldown: 0,
    scanPulse: null,
    navTarget: null,
    particles: [],
    comet: { x: 3000, y: 500, vx: -14, vy: 9 },
    alarmPlayed: false,
    endReason: '',
    elapsed: 0,
    endless: false,
  };
}

function addLog(world, text, kind) {
  world.log.push({ text, kind: kind || 'info' });
  if (world.log.length > 6) world.log.shift();
}

function nearestBase(world) {
  return world.bodies[0];
}

/** The comet drifts across the map and wraps around: a moving target worth chasing. */
function stepComet(world, dt) {
  world.comet.x += world.comet.vx * dt;
  world.comet.y += world.comet.vy * dt;
  if (world.comet.x < -80) world.comet.x = WORLD.width + 60;
  if (world.comet.x > WORLD.width + 80) world.comet.x = -60;
  if (world.comet.y < -80) world.comet.y = WORLD.height + 60;
  if (world.comet.y > WORLD.height + 80) world.comet.y = -60;
  const cometBody = world.bodies.find((b) => b.kind === 'comet');
  if (cometBody) {
    cometBody.x = world.comet.x;
    cometBody.y = world.comet.y;
  }
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    world.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9, color, size: 2 + Math.random() * 2,
    });
  }
}

/** Survey every unsurveyed body inside scan range: the heart of the game. */
function runScan(world) {
  if (world.scanCooldown > 0 || world.fuel < WORLD.scanCost) return 0;
  // A survey lock needs a steady ship: firing the scanner at full speed
  // wastes the pulse and teaches the player to brake before scanning.
  const speed = Math.hypot(world.ship.vx, world.ship.vy);
  if (speed > WORLD.scanMaxSpeed) {
    world.scanCooldown = 0.8;
    addLog(world, 'Too fast to lock a survey — ease off the thrust first.', 'warn');
    return 0;
  }
  world.fuel -= WORLD.scanCost;
  world.scanCooldown = WORLD.scanCooldown;
  world.scanPulse = { x: world.ship.x, y: world.ship.y, age: 0 };
  playScan();
  let events = 0;
  for (const body of world.bodies) {
    if (body.surveyed || body.hidden) continue;
    const dist = Math.hypot(body.x - world.ship.x, body.y - world.ship.y);
    if (dist > WORLD.scanRange + body.radius) continue;
    body.surveyed = true;
    world.surveyedCount += 1;
    world.points += body.value;
    if (body.resource) world.resources[body.resource] += body.amount;
    burst(world, body.x, body.y, body.palette[0], 26, 120);
    addLog(world, `Surveyed ${body.name} — ${body.resource} +${body.amount} (${body.value} pts)`, 'survey');
    playSurvey();
    events |= EVENT_SURVEYED;
    if (body.kind === 'derelict') {
      world.hidden.hidden = false;
      world.bodies.push(world.hidden);
      addLog(world, `Derelict log decrypted: a hidden world orbits far north-east — Hollow Star!`, 'discovery');
      playDiscovery();
      events |= EVENT_DISCOVERED;
    }
  }
  if (events === 0) addLog(world, 'Scan pulse: nothing new in range.', 'info');
  return events;
}

/**
 * Advance the world by `dt` seconds. `thrust` is the held thrust vector,
 * `wantScan` asks for a scan pulse. Returns a bitmask of events.
 */
export function stepWorld(world, dt, thrust, wantScan) {
  if (world.screen !== SCREEN_PLAY) return 0;
  world.elapsed += dt;
  if (!world.endless) {
    world.timeLeft -= dt;
    if (world.timeLeft <= 0) {
      world.timeLeft = 0;
      world.screen = SCREEN_OVER;
      world.endReason = 'Mission clock expired — the survey window closed.';
      return EVENT_OVER;
    }
  }
  if (world.scanCooldown > 0) world.scanCooldown -= dt;
  if (world.scanPulse !== null) {
    world.scanPulse.age += dt;
    if (world.scanPulse.age > 0.55) world.scanPulse = null;
  }
  const ship = world.ship;
  const thrusting = thrust.x !== 0 || thrust.y !== 0;
  ship.thrusting = thrusting;
  if (thrusting && world.fuel > 0) {
    ship.vx += thrust.x * WORLD.thrustAccel * dt;
    ship.vy += thrust.y * WORLD.thrustAccel * dt;
    world.fuel = Math.max(0, world.fuel - WORLD.thrustBurn * dt);
    ship.angle = Math.atan2(thrust.y, thrust.x);
    if (Math.random() < 0.6) {
      world.particles.push({
        x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
        vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
        life: 0.35, maxLife: 0.35, color: '#fbd38d', size: 2.5,
      });
    }
  }
  const drag = Math.exp(-WORLD.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > WORLD.maxSpeed) {
    ship.vx = (ship.vx / speed) * WORLD.maxSpeed;
    ship.vy = (ship.vy / speed) * WORLD.maxSpeed;
  }
  ship.x = Math.min(WORLD.width - 20, Math.max(20, ship.x + ship.vx * dt));
  ship.y = Math.min(WORLD.height - 20, Math.max(20, ship.y + ship.vy * dt));

  // Refuel only beside Port Meridian: the trip home is always a real decision.
  const base = nearestBase(world);
  const baseDist = Math.hypot(base.x - ship.x, base.y - ship.y);
  if (baseDist < WORLD.refuelRadius) {
    world.fuel = Math.min(WORLD.maxFuel, world.fuel + WORLD.refuelRate * dt);
  }
  for (const cache of world.caches) {
    if (!cache.taken && Math.hypot(cache.x - ship.x, cache.y - ship.y) < 46) {
      cache.taken = true;
      world.fuel = Math.min(WORLD.maxFuel, world.fuel + cache.amount);
      addLog(world, `${cache.name} recovered — fuel +${cache.amount}.`, 'survey');
      burst(world, cache.x, cache.y, '#fbd38d', 22, 110);
      playSurvey();
    }
  }
  if (world.fuel <= 0 && baseDist > WORLD.refuelRadius) {
    // A ship coasting fast enough can still glide home on momentum; only a
    // ship that has truly run dry and stopped is stranded.
    const drift = Math.hypot(ship.vx, ship.vy);
    if (drift < 40) {
      world.screen = SCREEN_OVER;
      world.endReason = 'Out of fuel, adrift far from Port Meridian.';
      return EVENT_OVER;
    }
  }
  if (world.fuel < 25 && !world.alarmPlayed) {
    world.alarmPlayed = true;
    playAlarm();
    addLog(world, 'Warning: fuel low. Return to Port Meridian or find a cache.', 'warn');
  } else if (world.fuel >= 40) {
    world.alarmPlayed = false;
  }
  stepComet(world, dt);
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  let events = 0;
  if (wantScan) events |= runScan(world);
  const totalSites = world.bodies.filter((b) => b.kind === 'planet' || b.kind === 'derelict' || b.kind === 'comet').length;
  const done = world.bodies.filter((b) => b.surveyed && (b.kind === 'planet' || b.kind === 'derelict' || b.kind === 'comet')).length;
  if (done >= totalSites) {
    world.screen = SCREEN_COMPLETE;
    const timeBonus = world.endless ? 0 : Math.round(world.timeLeft);
    const fuelBonus = Math.round(world.fuel);
    world.points += timeBonus + fuelBonus;
    addLog(world, `All sites surveyed! Time bonus +${timeBonus}, fuel bonus +${fuelBonus}.`, 'discovery');
    playComplete();
    return EVENT_OVER;
  }
  return events;
}

/** Start a fresh mission from the title screen. */
export function startMission(world) {
  const fresh = createWorld(world.seed);
  fresh.endless = world.endless;
  Object.keys(fresh).forEach((key) => { world[key] = fresh[key]; });
  world.screen = SCREEN_PLAY;
  addLog(world, 'Kestrel Light away. Survey every world before the clock runs out.', 'info');
}

/** How many survey sites exist, and how many are done (for the HUD). */
export function surveyProgress(world) {
  const sites = world.bodies.filter((b) => b.kind === 'planet' || b.kind === 'derelict' || b.kind === 'comet');
  return { done: sites.filter((b) => b.surveyed).length, total: sites.length };
}
