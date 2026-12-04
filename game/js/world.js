// The Kestrel Reach star system: one star, twelve worlds, one station, one asteroid belt.
// All names, colours and resources are original to this game.
import { mulberry32, range } from './rng.js';

export const WORLD_SEED = 20261204;
export const WORLD_RADIUS = 2600;

export const RESOURCE_TYPES = {
  ore: { label: 'Ore', colour: '#c98f4e', credit: 6 },
  crystal: { label: 'Crystal', colour: '#7fe0ff', credit: 12 },
  biomass: { label: 'Biomass', colour: '#6fe3a5', credit: 9 },
  relic: { label: 'Relic Data', colour: '#e0aaff', credit: 20 },
};

const PLANET_DEFS = [
  { name: 'Theros', kind: 'Rocky World', resource: 'ore', colour: '#b0703c', orbit: 520, size: 34, angle: 0.4 },
  { name: 'Vey', kind: 'Ice Moon', resource: 'crystal', colour: '#9fd8ef', orbit: 700, size: 24, angle: 2.1 },
  { name: 'Kalmari', kind: 'Ocean World', resource: 'biomass', colour: '#3f8fd2', orbit: 880, size: 40, angle: 3.6 },
  { name: 'Ostren', kind: 'Volcanic World', resource: 'ore', colour: '#d2543a', orbit: 1060, size: 30, angle: 5.0 },
  { name: 'Pelagia', kind: 'Storm Giant', resource: 'crystal', colour: '#c9a86a', orbit: 1300, size: 62, angle: 1.2, ring: true },
  { name: 'Nyxara', kind: 'Shadow World', resource: 'relic', colour: '#8a6fc0', orbit: 1520, size: 28, angle: 4.4 },
  { name: 'Brindle', kind: 'Desert World', resource: 'ore', colour: '#d8b25e', orbit: 1740, size: 36, angle: 0.1 },
  { name: 'Sova', kind: 'Garden World', resource: 'biomass', colour: '#5fbf6a', orbit: 1940, size: 44, angle: 2.8 },
  { name: 'Quell', kind: 'Frozen Giant', resource: 'crystal', colour: '#a8c8e8', orbit: 2160, size: 54, angle: 5.6, ring: true },
  { name: 'Marrow', kind: 'Hollow World', resource: 'relic', colour: '#7a7f8c', orbit: 2340, size: 26, angle: 3.1 },
  { name: 'Zephine', kind: 'Wind World', resource: 'biomass', colour: '#e8e0b8', orbit: 2500, size: 38, angle: 1.9 },
  { name: 'Halcyon', kind: 'Far Ember', resource: 'relic', colour: '#e07840', orbit: 2560, size: 22, angle: 4.9 },
];

// Worlds carrying a one-off anomaly: scanning one writes a story entry and pays a bonus.
const ANOMALIES = {
  Nyxara: { title: 'The Silent Beacon', text: 'A beacon older than the Reach, still broadcasting a prime-number pulse. No crew. No wreck. Only the signal.' },
  Marrow: { title: 'Derelict Ark', text: 'A hollowed generation ark, doors open, gardens frozen mid-bloom. Its manifest names a colony that never arrived.' },
  Halcyon: { title: 'Choir Signal', text: 'The far ember sings — a harmonic chord in the radio band, repeating every 11 seconds. Nobody composed it.' },
};

export function buildWorld() {
  const rng = mulberry32(WORLD_SEED);
  const planets = PLANET_DEFS.map((def) => {
    const x = Math.cos(def.angle) * def.orbit;
    const y = Math.sin(def.angle) * def.orbit;
    const amount = Math.round(range(rng, 24, 68));
    return {
      ...def,
      x,
      y,
      amount,
      scanned: false,
      harvested: false,
      anomaly: ANOMALIES[def.name] ?? null,
      craters: Array.from({ length: 5 }, () => ({
        dx: range(rng, -0.5, 0.5) * def.size,
        dy: range(rng, -0.5, 0.5) * def.size,
        r: range(rng, 2, 6),
      })),
    };
  });

  // Asteroid belt between Pelagia and Nyxara orbits.
  const asteroids = Array.from({ length: 46 }, (_, i) => {
    const a = (i / 46) * Math.PI * 2 + range(rng, -0.05, 0.05);
    const r = range(rng, 1380, 1470);
    return {
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      r: range(rng, 6, 16),
      spin: range(rng, -0.6, 0.6),
      angle: range(rng, 0, Math.PI * 2),
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
    };
  });

  // Starfield in three parallax layers, fixed by the seed.
  const stars = [0.25, 0.5, 1].map((depth) => ({
    depth,
    points: Array.from({ length: depth === 1 ? 260 : 160 }, () => ({
      x: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
      y: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
      r: range(rng, 0.6, depth === 1 ? 1.8 : 1.2),
      tw: range(rng, 0, Math.PI * 2),
    })),
  }));

  return {
    star: { x: 0, y: 0, r: 90 },
    station: { x: 210, y: -160, r: 26, name: 'Wayfarer Station' },
    planets,
    asteroids,
    stars,
  };
}

export function planetByName(world, name) {
  return world.planets.find((p) => p.name === name);
}
