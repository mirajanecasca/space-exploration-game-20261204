// Canvas rendering: starfield, star, planets, station, asteroids, ship, scan rings,
// harvest beam, labels and the minimap. All art is drawn in code — no image files.
import { clamp, distance } from './rng.js';
import { RESOURCE_TYPES, WORLD_RADIUS } from './world.js';

const LABEL_FONT = '600 13px "Segoe UI", system-ui, sans-serif';
const BIG_LABEL_FONT = '700 15px "Segoe UI", system-ui, sans-serif';

export function createCamera() {
  return { x: 0, y: 0, zoom: 1, targetZoom: 1 };
}

export function updateCamera(camera, ship, canvas, mapMode) {
  const targetZoom = mapMode ? 0.24 : 1;
  camera.targetZoom = targetZoom;
  camera.zoom += (camera.targetZoom - camera.zoom) * 0.08;
  camera.x = ship.x - canvas.width / 2 / camera.zoom;
  camera.y = ship.y - canvas.height / 2 / camera.zoom;
  if (mapMode) {
    camera.x = -canvas.width / 2 / camera.zoom;
    camera.y = -canvas.height / 2 / camera.zoom;
  }
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + amount, 0, 255);
  const g = clamp(((n >> 8) & 255) + amount, 0, 255);
  const b = clamp((n & 255) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function render(ctx, canvas, world, ship, state, camera, effects, time, ambientTime) {
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, width, height);

  const shakeX = ship.shake > 0 ? (Math.random() - 0.5) * ship.shake * 22 : 0;
  const shakeY = ship.shake > 0 ? (Math.random() - 0.5) * ship.shake * 22 : 0;

  ctx.save();
  ctx.translate(-camera.x * camera.zoom + shakeX, -camera.y * camera.zoom + shakeY);
  ctx.scale(camera.zoom, camera.zoom);

  drawStarfield(ctx, world, camera, ambientTime);
  drawStar(ctx, world.star, ambientTime);
  drawStation(ctx, world.station, ambientTime);
  drawAsteroids(ctx, world, ambientTime);
  for (const planet of world.planets) drawPlanet(ctx, planet, state, time);
  drawShipTrail(ctx, ship);
  if (state.phase !== 'landed') drawShip(ctx, ship, ambientTime);
  else drawLandedShip(ctx, ship, state);
  drawEffects(ctx, effects, time, ambientTime);

  ctx.restore();

  // Labels sit on top in screen space so they stay legible at any zoom.
  if (camera.zoom > 0.4) drawLabels(ctx, world, state, camera);
  if (state.phase === 'landed' && state.harvestTarget) drawHarvestBar(ctx, canvas, state);
  drawVignette(ctx, width, height);
}

function drawStarfield(ctx, world, camera, time) {
  for (const layer of world.stars) {
    const ox = -camera.x * layer.depth * 0.25;
    const oy = -camera.y * layer.depth * 0.25;
    for (const s of layer.points) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.4 + s.tw);
      ctx.globalAlpha = twinkle * (0.35 + layer.depth * 0.5);
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.arc(s.x + ox, s.y + oy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, star, time) {
  const pulse = 1 + 0.03 * Math.sin(time * 0.8);
  const grad = ctx.createRadialGradient(star.x, star.y, star.r * 0.2, star.x, star.y, star.r * 3.2);
  grad.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
  grad.addColorStop(0.25, 'rgba(255, 170, 60, 0.55)');
  grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.r * 0.55 * pulse, 0, Math.PI * 2);
  ctx.fill();
}

function drawStation(ctx, station, time) {
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = '#ffcf5c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, station.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2a3a5e';
  ctx.beginPath();
  ctx.arc(0, 0, station.r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5fd4ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-station.r - 10, 0);
  ctx.lineTo(station.r + 10, 0);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffcf5c';
  ctx.font = LABEL_FONT;
  ctx.textAlign = 'center';
  ctx.fillText('WAYFARER STATION', station.x, station.y - station.r - 12);
}

function drawAsteroids(ctx, world, time) {
  ctx.fillStyle = '#8b93a3';
  ctx.strokeStyle = '#5c6472';
  ctx.lineWidth = 1.5;
  for (const rock of world.asteroids) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.angle + time * rock.spin * 0.2);
    ctx.beginPath();
    ctx.moveTo(-rock.r, -rock.r * 0.4);
    ctx.lineTo(-rock.r * 0.3, -rock.r);
    ctx.lineTo(rock.r * 0.7, -rock.r * 0.5);
    ctx.lineTo(rock.r, rock.r * 0.3);
    ctx.lineTo(rock.r * 0.2, rock.r);
    ctx.lineTo(-rock.r * 0.7, rock.r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawPlanet(ctx, planet, state, time) {
  ctx.save();
  ctx.translate(planet.x, planet.y);

  // Soft atmosphere halo for scanned worlds, faint ring for giants.
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(220, 200, 150, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.size * 1.7, planet.size * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (planet.scanned) {
    const halo = ctx.createRadialGradient(0, 0, planet.size * 0.8, 0, 0, planet.size * 1.6);
    halo.addColorStop(0, 'rgba(111, 227, 165, 0.18)');
    halo.addColorStop(1, 'rgba(111, 227, 165, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, planet.size * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const grad = ctx.createRadialGradient(-planet.size * 0.35, -planet.size * 0.35, planet.size * 0.1, 0, 0, planet.size);
  grad.addColorStop(0, shade(planet.colour, 55));
  grad.addColorStop(0.6, planet.colour);
  grad.addColorStop(1, shade(planet.colour, -55));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, planet.size, 0, Math.PI * 2);
  ctx.fill();

  // Craters / surface marks.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (const c of planet.craters) {
    ctx.beginPath();
    ctx.arc(c.dx, c.dy, c.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Harvested worlds show a small flag marker.
  if (planet.harvested) {
    ctx.strokeStyle = '#6fe3a5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -planet.size - 4);
    ctx.lineTo(0, -planet.size - 16);
    ctx.lineTo(12, -planet.size - 13);
    ctx.lineTo(0, -planet.size - 10);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShipTrail(ctx, ship) {
  for (const p of ship.trail) {
    ctx.globalAlpha = Math.max(0, p.life) * 0.9;
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5 + p.life * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, ship, ambientTime) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 12 + 6 * Math.sin(ambientTime * 25);
    const grad = ctx.createLinearGradient(-14, 0, -14 - flicker - 12, 0);
    grad.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - flicker - 12, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a long dart silhouette with swept wings.
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#7fa8e0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-13, -13);
  ctx.lineTo(-9, -3);
  ctx.lineTo(-9, 3);
  ctx.lineTo(-13, 13);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5fd4ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLandedShip(ctx, ship, state) {
  const planet = state.harvestTarget;
  if (!planet) return;
  ctx.save();
  ctx.translate(planet.x, planet.y + planet.size * 0.55);
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#7fa8e0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -8);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Harvest beam from ship to the ground.
  ctx.strokeStyle = 'rgba(111, 227, 165, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(planet.x, planet.y + planet.size * 0.55 - 6);
  ctx.lineTo(planet.x, planet.y + planet.size - 2);
  ctx.stroke();
}

function drawEffects(ctx, effects, time, ambientTime) {
  for (const fx of effects) {
    if (fx.kind === 'scan') {
      const persistent = fx.life > 100;
      const age = persistent ? 0.45 + 0.1 * Math.sin(ambientTime * 2.2) : (time - fx.born) / fx.life;
      if (!persistent && age >= 1) continue;
      const alpha = persistent ? 0.75 : 1 - age;
      ctx.strokeStyle = `rgba(95, 212, 255, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r0 + age * fx.r1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(95, 212, 255, ${alpha * 0.5})`;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r0 + age * fx.r1 * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === 'burst') {
      const age = (time - fx.born) / fx.life;
      if (age >= 1) continue;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + fx.seed;
        const d = age * 70;
        ctx.globalAlpha = 1 - age;
        ctx.fillStyle = fx.colour;
        ctx.beginPath();
        ctx.arc(fx.x + Math.cos(a) * d, fx.y + Math.sin(a) * d, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
}

function drawLabels(ctx, world, state, camera) {
  ctx.textAlign = 'center';
  for (const planet of world.planets) {
    const sx = (planet.x - camera.x) * camera.zoom;
    const sy = (planet.y - camera.y) * camera.zoom;
    if (sx < -80 || sy < -80 || sx > ctx.canvas.width + 80 || sy > ctx.canvas.height + 80) continue;
    ctx.font = BIG_LABEL_FONT;
    ctx.fillStyle = planet.scanned ? '#6fe3a5' : '#e8eefc';
    ctx.fillText(planet.name.toUpperCase(), sx, sy - planet.size * camera.zoom - 10);
    ctx.font = LABEL_FONT;
    ctx.fillStyle = '#9db0d4';
    const sub = planet.scanned
      ? `${RESOURCE_TYPES[planet.resource].label} · ${planet.harvested ? 'HARVESTED' : `${planet.amount} units`}`
      : planet.kind;
    ctx.fillText(sub, sx, sy - planet.size * camera.zoom + 6);
  }
  const st = world.station;
  const ssx = (st.x - camera.x) * camera.zoom;
  const ssy = (st.y - camera.y) * camera.zoom;
  if (ssx > -80 && ssy > -80 && ssx < ctx.canvas.width + 80 && ssy < ctx.canvas.height + 80) {
    ctx.font = LABEL_FONT;
    ctx.fillStyle = '#ffcf5c';
    ctx.fillText('DOCK TO SELL + REFUEL', ssx, ssy + st.r * camera.zoom + 18);
  }
}

function drawHarvestBar(ctx, canvas, state) {
  const w = 420;
  const h = 22;
  const x = (canvas.width - w) / 2;
  const y = canvas.height - 84;
  ctx.fillStyle = 'rgba(10, 16, 32, 0.9)';
  ctx.fillRect(x - 14, y - 34, w + 28, 74);
  ctx.strokeStyle = '#24365c';
  ctx.strokeRect(x - 14, y - 34, w + 28, 74);
  ctx.fillStyle = '#e8eefc';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HARVESTING ${state.harvestTarget.name.toUpperCase()} — ${RESOURCE_TYPES[state.harvestTarget.resource].label}`, canvas.width / 2, y - 12);
  ctx.fillStyle = '#1a2742';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#6fe3a5';
  ctx.fillRect(x, y, w * state.harvestProgress, h);
  ctx.strokeStyle = '#35507f';
  ctx.strokeRect(x, y, w, h);
}

function drawVignette(ctx, width, height) {
  const grad = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.45, width / 2, height / 2, Math.max(width, height) * 0.75);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

export function renderMinimap(canvas, world, ship, state) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(width, height) / (WORLD_RADIUS * 2 + 240);
  const cx = width / 2;
  const cy = height / 2;
  const toMap = (x, y) => [cx + x * scale, cy + y * scale];

  ctx.fillStyle = '#ffe9b0';
  const [sx, sy] = toMap(0, 0);
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();

  for (const planet of world.planets) {
    const [px, py] = toMap(planet.x, planet.y);
    ctx.fillStyle = planet.scanned ? '#6fe3a5' : '#7fa8e0';
    ctx.beginPath();
    ctx.arc(px, py, planet.harvested ? 2.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const [tx, ty] = toMap(world.station.x, world.station.y);
  ctx.fillStyle = '#ffcf5c';
  ctx.fillRect(tx - 3, ty - 3, 6, 6);

  const [hx, hy] = toMap(ship.x, ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#04060f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(hx, hy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(cx - WORLD_RADIUS * scale, cy - WORLD_RADIUS * scale, WORLD_RADIUS * 2 * scale, WORLD_RADIUS * 2 * scale);
}
