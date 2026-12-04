// NOVA FRONTIER — boot, game loop and the expedition rules:
// scan to reveal, land to harvest, dock to sell and refuel, beat the clock.
import { buildWorld, RESOURCE_TYPES } from './world.js';
import { createShip, updateShip, nearestPlanetInRange, nearStation, FUEL_BURN_PER_SECOND } from './ship.js';
import {
  createState, addLog, addScore, burnFuel, dockAtStation, endMission, cargoUsed,
  MISSION_TIME, TARGET_CREDITS, CARGO_CAPACITY, SCAN_RANGE, SCAN_COST, LAND_RANGE,
  HARVEST_SECONDS, DISCOVERY_BONUS, ANOMALY_BONUS,
} from './state.js';
import { createCamera, updateCamera, render, renderMinimap } from './render.js';
import { bindInput, createInput, consumePress, clearPresses } from './input.js';
import { renderCargo, renderLog, showToast, updateHud } from './hud.js';
import { sound } from './audio.js';
import { applyScene } from './scenes.js';
import { clamp, distance, formatClock, formatNumber } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');

// Match the canvas backing store to its displayed size so art stays crisp
// and legible at any window size.
function fitCanvasToDisplay() {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(320, Math.round(rect.width));
  const h = Math.max(240, Math.round(rect.height));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}
window.addEventListener('resize', fitCanvasToDisplay);

const world = buildWorld();
const state = createState();
const ship = createShip(world.station.x + 90, world.station.y + 40);
const camera = createCamera();
const input = createInput();

const game = {
  state,
  world,
  ship,
  time: 0,
  ambientTime: 0, // decorative motion only; frozen under prefers-reduced-motion
  mapMode: false,
  freezeHarvest: false, // demo scenes only: hold a harvest mid-progress for screenshots
  demoThrust: false, // demo scenes only: show the engine flame without changing physics
  effects: [],
  refreshHud,
  openScanPanel,
};

let selectedPlanet = null;
let lastTick = performance.now();

function refreshHud() {
  updateHud(state);
  renderLog(state);
  renderCargo(state);
}

function startExpedition() {
  if (state.phase !== 'title') return;
  state.phase = 'flying';
  document.getElementById('title-panel')?.classList.add('hidden');
  sound.unlock();
  addLog(state, 'Expedition launched from Wayfarer Station. Good hunting, Longlight.');
  showToast('Expedition launched — scan a planet to begin.');
  refreshHud();
}

function restartExpedition() {
  const fresh = createState();
  Object.assign(state, fresh);
  state.log = [];
  ship.x = world.station.x + 90;
  ship.y = world.station.y + 40;
  ship.vx = 0;
  ship.vy = 0;
  ship.trail = [];
  for (const planet of world.planets) {
    planet.scanned = false;
    planet.harvested = false;
  }
  game.effects = [];
  selectedPlanet = null;
  closeScanPanel();
  document.getElementById('end-panel')?.classList.add('hidden');
  document.getElementById('title-panel')?.classList.remove('hidden');
  game.mapMode = false;
  refreshHud();
}

function scanPlanet(planet) {
  if (!planet || state.phase !== 'flying') return;
  if (state.fuel < SCAN_COST) {
    showToast('Not enough fuel to scan — dock at Wayfarer Station.');
    return;
  }
  burnFuel(state, SCAN_COST);
  game.effects.push({ kind: 'scan', x: planet.x, y: planet.y, r0: planet.size, r1: 320, born: game.time, life: 1.1 });
  sound.scan();
  const first = !planet.scanned;
  if (first) {
    planet.scanned = true;
    state.planetsScanned += 1;
    state.discoveries += 1;
    addScore(state, DISCOVERY_BONUS);
    addLog(state, `Scanned ${planet.name} — ${planet.kind}, ${planet.amount} ${RESOURCE_TYPES[planet.resource].label} detected.`, 'discovery');
    if (planet.anomaly) {
      state.anomaliesFound += 1;
      addScore(state, ANOMALY_BONUS);
      addLog(state, `ANOMALY — ${planet.anomaly.title} on ${planet.name}. +${ANOMALY_BONUS} score.`, 'discovery');
      addLog(state, planet.anomaly.text);
      sound.discovery();
    } else {
      sound.discovery();
    }
    game.effects.push({ kind: 'burst', x: planet.x, y: planet.y, colour: '#6fe3a5', seed: 0.7, born: game.time, life: 0.9 });
  } else {
    addLog(state, `Re-scanned ${planet.name} — ${planet.amount} ${RESOURCE_TYPES[planet.resource].label} still on the surface.`);
  }
  openScanPanel(planet);
  refreshHud();
}

function openScanPanel(planet) {
  selectedPlanet = planet;
  const panel = document.getElementById('scan-panel');
  if (!panel) return;
  document.getElementById('scan-title').textContent = `${planet.name.toUpperCase()} — ${planet.kind.toUpperCase()}`;
  document.getElementById('scan-body').textContent =
    `${RESOURCE_TYPES[planet.resource].label}: ${planet.amount} units · worth ${formatNumber(planet.amount * RESOURCE_TYPES[planet.resource].credit)} credits.`;
  document.getElementById('scan-detail').textContent = planet.anomaly
    ? `Anomaly: ${planet.anomaly.title} — ${planet.anomaly.text}`
    : planet.harvested
      ? 'Already harvested. Nothing left to take.'
      : 'Land here to harvest the surface resources.';
  document.getElementById('btn-land').disabled = planet.harvested || state.phase !== 'flying';
  panel.classList.remove('hidden');
}

function closeScanPanel() {
  selectedPlanet = null;
  document.getElementById('scan-panel')?.classList.add('hidden');
}

function tryLand() {
  if (state.phase !== 'flying') return;
  const planet = selectedPlanet ?? nearestPlanetInRange(ship, world, LAND_RANGE);
  if (!planet) {
    showToast('No world close enough to land on — fly nearer first.');
    return;
  }
  const d = distance(ship.x, ship.y, planet.x, planet.y) - planet.size;
  if (d > LAND_RANGE) {
    showToast(`${planet.name} is too far to land — close to ${LAND_RANGE} units.`);
    return;
  }
  if (planet.harvested) {
    showToast(`${planet.name} is already harvested.`);
    return;
  }
  if (cargoUsed(state) >= CARGO_CAPACITY) {
    showToast('Cargo hold is full — dock at Wayfarer Station to sell.');
    return;
  }
  state.phase = 'landed';
  state.landedOn = planet;
  state.harvestTarget = planet;
  state.harvestProgress = 0;
  ship.vx = 0;
  ship.vy = 0;
  ship.x = planet.x;
  ship.y = planet.y + planet.size * 0.55;
  closeScanPanel();
  addLog(state, `Touchdown on ${planet.name} — harvesters running.`);
  sound.harvest();
  refreshHud();
}

function finishHarvest() {
  const planet = state.harvestTarget;
  if (!planet) return;
  const room = CARGO_CAPACITY - cargoUsed(state);
  const taken = Math.min(planet.amount, room);
  state.cargo[planet.resource] += taken;
  planet.amount -= taken;
  planet.harvested = true;
  state.planetsHarvested += 1;
  addScore(state, taken * 2);
  addLog(state, `Harvested ${taken} ${RESOURCE_TYPES[planet.resource].label} from ${planet.name}.`, 'discovery');
  game.effects.push({ kind: 'burst', x: planet.x, y: planet.y, colour: '#ffcf5c', seed: 1.9, born: game.time, life: 0.9 });
  sound.discovery();
  state.phase = 'flying';
  state.landedOn = null;
  state.harvestTarget = null;
  state.harvestProgress = 0;
  ship.x = planet.x + planet.size + 30;
  ship.y = planet.y;
  ship.vx = 60;
  ship.vy = -40;
  showToast(`Harvested ${taken} ${RESOURCE_TYPES[planet.resource].label} — dock at Wayfarer Station to sell.`);
  refreshHud();
}

function tryDock() {
  if (state.phase !== 'flying' || !nearStation(ship, world)) return;
  const value = dockAtStation(state);
  state.docked = true;
  if (value > 0) {
    addLog(state, `Docked at Wayfarer Station — sold cargo for ${formatNumber(value)} credits, tanks refuelled.`, 'discovery');
    showToast(`Sold cargo for ${formatNumber(value)} credits. Tanks full.`);
  } else {
    addLog(state, 'Docked at Wayfarer Station — tanks refuelled.');
    showToast('Docked — tanks refuelled.');
  }
  sound.dock();
  refreshHud();
}

function checkEnd() {
  if (state.credits >= TARGET_CREDITS) {
    endMission(state, true, `Target reached — ${formatNumber(state.credits)} credits banked.`);
    sound.win();
  } else if (state.timeLeft <= 0) {
    endMission(state, false, 'The mission window closed.');
  } else if (state.fuel <= 0 && state.phase === 'flying') {
    const d = distance(ship.x, ship.y, world.station.x, world.station.y);
    if (d > 400 && Math.hypot(ship.vx, ship.vy) < 12) {
      endMission(state, false, 'Out of fuel and adrift — the Longlight never made it home.');
    }
  }
  if (state.phase === 'over') showEndPanel();
}

function showEndPanel() {
  const panel = document.getElementById('end-panel');
  if (!panel) return;
  document.getElementById('end-title').textContent = state.won ? 'EXPEDITION COMPLETE' : 'MISSION OVER';
  document.getElementById('end-body').textContent = state.endReason;
  const stats = [
    ['Credits earned', formatNumber(state.credits)],
    ['Score', formatNumber(state.score)],
    ['Worlds scanned', `${state.planetsScanned} of ${world.planets.length}`],
    ['Worlds harvested', String(state.planetsHarvested)],
    ['Anomalies found', `${state.anomaliesFound} of 3`],
    ['Fuel burned', `${Math.round(state.fuelUsed)} units`],
    ['Time used', formatClock(MISSION_TIME - state.timeLeft)],
  ];
  document.getElementById('end-stats').innerHTML = stats
    .map(([label, value]) => `<li>${label}: <strong>${value}</strong></li>`)
    .join('');
  panel.classList.remove('hidden');
  refreshHud();
}

function handleCanvasClick(canvasX, canvasY) {
  if (state.phase !== 'flying') return;
  const worldX = canvasX / camera.zoom + camera.x;
  const worldY = canvasY / camera.zoom + camera.y;
  let best = null;
  let bestD = 70 / camera.zoom + 40;
  for (const planet of world.planets) {
    const d = distance(worldX, worldY, planet.x, planet.y) - planet.size;
    if (d < bestD) {
      bestD = d;
      best = planet;
    }
  }
  if (best) {
    const d = distance(ship.x, ship.y, best.x, best.y) - best.size;
    if (d <= SCAN_RANGE) scanPlanet(best);
    else showToast(`${best.name} is out of scan range — fly closer (within ${SCAN_RANGE} units).`);
    return;
  }
  if (nearStation(ship, world)) tryDock();
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastTick) / 1000);
  lastTick = now;
  game.time += dt;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reducedMotion) game.ambientTime += dt;

  if (state.phase === 'flying' || state.phase === 'landed') {
    state.elapsed += dt;
    state.timeLeft = Math.max(0, MISSION_TIME - state.elapsed);
  }

  if (state.phase === 'flying') {
    const hit = updateShip(ship, input, dt, state, world);
    if (game.demoThrust) ship.thrusting = true; // visual flame only, no physics change
    if (hit?.hit === 'asteroid') {
      burnFuel(state, 8);
      addLog(state, 'Asteroid strike — hull held, 8 fuel lost.', 'warning');
      sound.bump();
      refreshHud();
    }
    if (ship.thrusting && state.fuel > 0) burnFuel(state, FUEL_BURN_PER_SECOND * dt);
    if (nearStation(ship, world)) {
      if (!state.docked) tryDock();
    } else {
      state.docked = false;
    }
  }

  if (state.phase === 'landed' && state.harvestTarget && !game.freezeHarvest) {
    state.harvestProgress += dt / HARVEST_SECONDS;
    if (state.harvestProgress >= 1) finishHarvest();
  }

  // Edge-triggered keys.
  if (consumePress(input, 'KeyE')) {
    const planet = nearestPlanetInRange(ship, world, SCAN_RANGE);
    if (planet) scanPlanet(planet);
    else if (state.phase === 'flying') showToast('Nothing in scan range — fly closer to a planet.');
  }
  if (consumePress(input, 'KeyL')) tryLand();
  if (consumePress(input, 'KeyM')) {
    game.mapMode = !game.mapMode;
    document.getElementById('btn-map').textContent = game.mapMode ? 'FLY VIEW [M]' : 'MAP [M]';
  }
  if (consumePress(input, 'KeyR')) restartExpedition();
  if (consumePress(input, 'Escape')) closeScanPanel();
  if (consumePress(input, 'Enter')) {
    if (state.phase === 'title') startExpedition();
    else if (state.phase === 'over') restartExpedition();
  }
  clearPresses(input);

  if (state.phase === 'flying' || state.phase === 'landed') checkEnd();

  updateCamera(camera, ship, canvas, game.mapMode);
  render(ctx, canvas, world, ship, state, camera, game.effects, game.time, game.ambientTime);
  renderMinimap(minimap, world, ship, state);
  updateHud(state);
  game.effects = game.effects.filter((fx) => game.time - fx.born < fx.life);
  requestAnimationFrame(tick);
}

function bindButtons() {
  document.getElementById('btn-start')?.addEventListener('click', () => { sound.unlock(); startExpedition(); });
  document.getElementById('btn-again')?.addEventListener('click', restartExpedition);
  document.getElementById('btn-restart')?.addEventListener('click', restartExpedition);
  document.getElementById('btn-land')?.addEventListener('click', tryLand);
  document.getElementById('btn-close-scan')?.addEventListener('click', closeScanPanel);
  document.getElementById('btn-map')?.addEventListener('click', () => {
    game.mapMode = !game.mapMode;
    document.getElementById('btn-map').textContent = game.mapMode ? 'FLY VIEW [M]' : 'MAP [M]';
  });
  document.getElementById('btn-sound')?.addEventListener('click', (event) => {
    const on = !sound.isEnabled();
    sound.setEnabled(on);
    event.currentTarget.textContent = on ? 'SOUND ON' : 'SOUND OFF';
    event.currentTarget.setAttribute('aria-pressed', String(on));
  });
}

bindInput(input, canvas, { onCanvasClick: handleCanvasClick });
bindButtons();
fitCanvasToDisplay();
refreshHud();

// Screenshot scenes: ?scene=flight|scan|land|map — deterministic mid-game states.
const scene = new URLSearchParams(window.location.search).get('scene');
if (scene) applyScene(scene, game);
else document.getElementById('title-panel')?.classList.remove('hidden');

// Test hook for automated play-testing: read-only state snapshot.
window.__novaFrontier = {
  get state() { return state; },
  get ship() { return ship; },
  get world() { return world; },
  get camera() { return camera; },
  get canvas() { return canvas; },
  start: startExpedition,
  scanNearest() {
    const planet = nearestPlanetInRange(ship, world, SCAN_RANGE);
    if (planet) scanPlanet(planet);
    return planet?.name ?? null;
  },
  land: tryLand,
  dock: tryDock,
};

requestAnimationFrame(tick);
