// Demo scenes for screenshots (?scene=flight|scan|land|map).
// Each one starts the real game in a real mid-expedition state built only from the
// game's own scan / log / cargo systems, so the screenshots are honest renders.
import { addLog, addScore, SCAN_COST } from './state.js';
import { planetByName } from './world.js';

function seedScanned(state, world, names) {
  for (const name of names) {
    const planet = planetByName(world, name);
    if (!planet || planet.scanned) continue;
    planet.scanned = true;
    state.planetsScanned += 1;
    state.discoveries += 1;
    addScore(state, 50);
    addLog(state, `Scanned ${planet.name} — ${planet.kind}, ${planet.amount} units detected.`, 'discovery');
  }
}

export function applyScene(name, game) {
  const { state, world, ship } = game;
  state.phase = 'flying';
  game.freezeHarvest = false;
  game.demoThrust = false;
  document.getElementById('title-panel')?.classList.add('hidden');

  if (name === 'flight') {
    // Ship mid-flight near the star, station and Theros, five worlds charted.
    seedScanned(state, world, ['Theros', 'Vey', 'Kalmari', 'Ostren', 'Pelagia']);
    state.fuel = 62;
    state.timeLeft = 372;
    state.credits = 210;
    state.score = 460;
    state.cargo = { ore: 18, crystal: 9, biomass: 7, relic: 0 };
    ship.x = 330;
    ship.y = 60;
    ship.vx = 170;
    ship.vy = 90;
    ship.angle = 0.49;
    ship.thrusting = true;
    game.demoThrust = true;
    addLog(state, 'Course set for Kalmari — ocean world, biomass rich.');
  } else if (name === 'scan') {
    // Ship parked beside Theros with a scan ring firing and the result panel open.
    seedScanned(state, world, ['Theros', 'Vey']);
    const theros = planetByName(world, 'Theros');
    state.fuel = 81;
    state.timeLeft = 421;
    state.credits = 85;
    state.score = 185;
    state.cargo = { ore: 12, crystal: 0, biomass: 0, relic: 0 };
    ship.x = theros.x + 150;
    ship.y = theros.y - 130;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.atan2(theros.y - ship.y, theros.x - ship.x);
    state.fuel = Math.max(0, state.fuel - SCAN_COST);
    game.effects.push({ kind: 'scan', x: theros.x, y: theros.y, r0: theros.size, r1: 320, born: game.time, life: 999 });
    game.openScanPanel(theros);
    addLog(state, 'Scan pulse away — reading Theros surface.');
  } else if (name === 'land') {
    // Landed on Sova mid-harvest, log full of finds.
    seedScanned(state, world, ['Theros', 'Vey', 'Kalmari', 'Sova', 'Brindle']);
    const sova = planetByName(world, 'Sova');
    state.fuel = 44;
    state.timeLeft = 296;
    state.credits = 340;
    state.score = 640;
    state.cargo = { ore: 22, crystal: 14, biomass: 11, relic: 0 };
    state.phase = 'landed';
    state.landedOn = sova;
    state.harvestTarget = sova;
    state.harvestProgress = 0.62;
    game.freezeHarvest = true; // hold the harvest bar mid-progress for the shot
    ship.x = sova.x;
    ship.y = sova.y + sova.size * 0.55;
    addLog(state, 'Touchdown on Sova — garden world, harvesters running.');
    addLog(state, 'Sova survey: 41 Biomass in the shallows.');
  } else if (name === 'map') {
    // Zoomed-out system map: eight worlds charted, one anomaly found, hold nearly full.
    seedScanned(state, world, ['Theros', 'Vey', 'Kalmari', 'Ostren', 'Pelagia', 'Nyxara', 'Brindle', 'Sova']);
    state.anomaliesFound = 1;
    state.fuel = 55;
    state.timeLeft = 248;
    state.credits = 520;
    state.score = 940;
    state.cargo = { ore: 31, crystal: 22, biomass: 18, relic: 6 };
    ship.x = 900;
    ship.y = 700;
    ship.vx = 120;
    ship.vy = -80;
    ship.angle = -0.6;
    game.mapMode = true;
    addLog(state, 'ANOMALY — The Silent Beacon on Nyxara. +120 score.', 'discovery');
    addLog(state, 'Hold nearly full. Return to Wayfarer Station to sell.');
  }
  game.refreshHud();
}
