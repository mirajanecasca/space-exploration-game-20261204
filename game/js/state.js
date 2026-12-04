// Mission state: fuel, time, cargo, credits, score, discoveries and the expedition log.
// Pure state — no drawing, no input — so the loop and the HUD can share it.
import { formatClock } from './rng.js';
import { RESOURCE_TYPES } from './world.js';

export const MISSION_TIME = 480; // 8 minutes on the clock
export const TARGET_CREDITS = 1000;
export const MAX_FUEL = 100;
export const CARGO_CAPACITY = 100;
export const SCAN_RANGE = 430;
export const SCAN_COST = 5;
export const LAND_RANGE = 110;
export const HARVEST_SECONDS = 3;
export const DISCOVERY_BONUS = 50;
export const ANOMALY_BONUS = 120;

export function createState() {
  return {
    phase: 'title', // title | flying | landed | over
    timeLeft: MISSION_TIME,
    fuel: MAX_FUEL,
    credits: 0,
    score: 0,
    cargo: { ore: 0, crystal: 0, biomass: 0, relic: 0 },
    log: [],
    discoveries: 0,
    anomaliesFound: 0,
    planetsScanned: 0,
    planetsHarvested: 0,
    fuelUsed: 0,
    docked: false,
    landedOn: null,
    harvestProgress: 0,
    harvestTarget: null,
    won: false,
    endReason: '',
    elapsed: 0,
  };
}

export function cargoUsed(state) {
  return state.cargo.ore + state.cargo.crystal + state.cargo.biomass + state.cargo.relic;
}

export function cargoValue(state) {
  let value = 0;
  for (const [type, amount] of Object.entries(state.cargo)) {
    value += amount * RESOURCE_TYPES[type].credit;
  }
  return value;
}

export function addLog(state, text, kind = 'info') {
  const entry = { time: formatClock(state.timeLeft), text, kind };
  state.log.unshift(entry);
  if (state.log.length > 40) state.log.length = 40;
  return entry;
}

export function addScore(state, points) {
  state.score += points;
}

export function burnFuel(state, amount) {
  const before = state.fuel;
  state.fuel = Math.max(0, state.fuel - amount);
  state.fuelUsed += before - state.fuel;
  return state.fuel;
}

export function dockAtStation(state) {
  const value = cargoValue(state);
  if (value <= 0) return 0;
  state.credits += value;
  addScore(state, value);
  state.cargo = { ore: 0, crystal: 0, biomass: 0, relic: 0 };
  state.fuel = MAX_FUEL;
  return value;
}

export function endMission(state, won, reason) {
  state.phase = 'over';
  state.won = won;
  state.endReason = reason;
}
