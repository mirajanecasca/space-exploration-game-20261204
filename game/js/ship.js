// The survey ship SSV Longlight: thrust, drift, braking, collisions and docking.
// Screen-direction thrust: W/A/S/D or arrows push the ship that way; the nose follows velocity.
import { clamp, distance } from './rng.js';

export const THRUST = 300; // px per second squared
export const MAX_SPEED = 430;
export const DRAG = 0.35; // per second, gentle drift
export const FUEL_BURN_PER_SECOND = 7;
export const SHIP_RADIUS = 14;

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    trail: [],
    shake: 0,
  };
}

export function updateShip(ship, input, dt, state, world) {
  ship.thrusting = false;
  if (state.phase === 'flying' && state.fuel > 0) {
    let ax = 0;
    let ay = 0;
    if (input.up) ay -= 1;
    if (input.down) ay += 1;
    if (input.left) ax -= 1;
    if (input.right) ax += 1;
    if (ax !== 0 || ay !== 0) {
      const len = Math.hypot(ax, ay);
      ax /= len;
      ay /= len;
      ship.vx += ax * THRUST * dt;
      ship.vy += ay * THRUST * dt;
      ship.thrusting = true;
    }
    if (input.brake) {
      ship.vx *= Math.max(0, 1 - 4 * dt);
      ship.vy *= Math.max(0, 1 - 4 * dt);
    }
  }

  // Gentle drag so the ship keeps a visible drift without sliding forever.
  const drag = Math.max(0, 1 - DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Nose follows velocity when moving.
  if (speed > 24) ship.angle = Math.atan2(ship.vy, ship.vx);

  // Keep the ship inside the charted system.
  const r = Math.hypot(ship.x, ship.y);
  const limit = 2750;
  if (r > limit) {
    ship.x *= limit / r;
    ship.y *= limit / r;
    ship.vx *= -0.4;
    ship.vy *= -0.4;
  }

  // Asteroid bumps: bounce off and lose fuel.
  for (const rock of world.asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.r + SHIP_RADIUS) {
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.x = rock.x + nx * (rock.r + SHIP_RADIUS + 1);
      ship.y = rock.y + ny * (rock.r + SHIP_RADIUS + 1);
      const dot = ship.vx * nx + ship.vy * ny;
      ship.vx -= 2 * dot * nx;
      ship.vy -= 2 * dot * ny;
      ship.vx *= 0.6;
      ship.vy *= 0.6;
      ship.shake = 0.35;
      return { hit: 'asteroid' };
    }
  }

  // Engine trail, kept short so it reads as motion, not clutter.
  if (ship.thrusting) {
    ship.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
  }
  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);
  if (ship.trail.length > 26) ship.trail.splice(0, ship.trail.length - 26);

  if (ship.shake > 0) ship.shake = Math.max(0, ship.shake - dt);
  return null;
}

export function nearestPlanetInRange(ship, world, range) {
  let best = null;
  let bestD = range;
  for (const p of world.planets) {
    const d = distance(ship.x, ship.y, p.x, p.y) - p.size;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function nearStation(ship, world) {
  return distance(ship.x, ship.y, world.station.x, world.station.y) < 120;
}

export function clampToCanvas(value, min, max) {
  return clamp(value, min, max);
}
