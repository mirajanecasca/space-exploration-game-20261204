// DOM HUD: top meters, expedition log, cargo list and context hints.
// Updated from state every frame; cheap text updates only when values change.
import { formatClock, formatNumber } from './rng.js';
import { cargoUsed, cargoValue, CARGO_CAPACITY, MAX_FUEL, TARGET_CREDITS } from './state.js';
import { RESOURCE_TYPES } from './world.js';

const el = (id) => document.getElementById(id);

let lastRendered = {};

function setText(id, value) {
  if (lastRendered[id] === value) return;
  lastRendered[id] = value;
  const node = el(id);
  if (node) node.textContent = value;
}

export function updateHud(state) {
  setText('fuel-value', String(Math.round(state.fuel)));
  setText('time-value', formatClock(state.timeLeft));
  setText('cargo-value', `${cargoUsed(state)} / ${CARGO_CAPACITY}`);
  setText('credits-value', formatNumber(state.credits));
  setText('score-value', formatNumber(state.score));

  const fuelFill = el('fuel-fill');
  if (fuelFill) fuelFill.style.width = `${(state.fuel / MAX_FUEL) * 100}%`;
  const fuelBar = el('meter-fuel')?.querySelector('.meter-bar');
  if (fuelBar) fuelBar.classList.toggle('low', state.fuel < 25);
  const fuelMeter = el('meter-fuel')?.querySelector('[role="progressbar"]');
  if (fuelMeter) fuelMeter.setAttribute('aria-valuenow', String(Math.round(state.fuel)));

  const hint = el('context-hint');
  if (hint) {
    if (state.phase === 'title') hint.textContent = 'Press LAUNCH EXPEDITION to begin.';
    else if (state.phase === 'over') hint.textContent = state.won ? 'Expedition complete — target reached.' : 'Mission window closed.';
    else if (state.phase === 'landed') hint.textContent = 'Harvesting… hold position until the hold is full.';
    else if (state.fuel <= 0) hint.textContent = 'OUT OF FUEL — drift to Wayfarer Station to refuel.';
    else if (state.docked) hint.textContent = 'Docked at Wayfarer Station — cargo sold, tanks full.';
    else hint.textContent = 'Fly with WASD / arrows. Click a planet to scan it.';
  }
  const objective = el('objective-line');
  if (objective) {
    objective.textContent = `Objective: ${formatNumber(TARGET_CREDITS)} credits before the clock ends — ${formatNumber(state.credits)} earned.`;
  }
}

export function renderLog(state) {
  const list = el('log-list');
  const empty = el('log-empty');
  if (!list) return;
  if (state.log.length === 0) {
    list.innerHTML = '';
    if (empty) empty.style.display = '';
    return;
  }
  if (empty) empty.style.display = 'none';
  const html = state.log.slice(0, 12).map((entry) => {
    const cls = entry.kind === 'discovery' ? ' class="discovery"' : entry.kind === 'warning' ? ' class="warning"' : '';
    return `<li${cls}><span class="log-time">${entry.time}</span>${escapeHtml(entry.text)}</li>`;
  }).join('');
  if (lastRendered.log !== html) {
    lastRendered.log = html;
    list.innerHTML = html;
  }
}

export function renderCargo(state) {
  const list = el('cargo-list');
  if (!list) return;
  const used = cargoUsed(state);
  let html;
  if (used === 0) {
    html = '<li class="cargo-empty">Hold empty — land on a scanned world to harvest.</li>';
  } else {
    html = Object.entries(state.cargo)
      .filter(([, amount]) => amount > 0)
      .map(([type, amount]) => `<li><span>${RESOURCE_TYPES[type].label}</span><span>${amount} u · ${formatNumber(amount * RESOURCE_TYPES[type].credit)} cr</span></li>`)
      .join('');
    html += `<li><span>Hold value</span><span>${formatNumber(cargoValue(state))} cr</span></li>`;
  }
  if (lastRendered.cargo !== html) {
    lastRendered.cargo = html;
    list.innerHTML = html;
  }
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

let toastTimer = null;
export function showToast(message, ms = 2600) {
  const toast = el('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
}
