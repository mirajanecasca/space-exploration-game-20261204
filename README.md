# NOVA FRONTIER — Deep Space Expedition

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mirajanecasca/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mirajanecasca/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Chart the Kestrel Reach. Pilot the survey ship **SSV Longlight** across a twelve-world star system: scan planets to reveal their resources, land to harvest, dodge the asteroid belt, and dock at Wayfarer Station to sell your cargo — all before the 8-minute mission window closes.

## How to play

- **Fly** with `W A S D` or arrow keys (thrust + drift), `Space` to brake.
- **Scan** a nearby planet with `E` or by clicking it — costs 5 fuel, reveals its resources. First scan of a world is a discovery (+50 score); three worlds hide anomalies worth +120.
- **Land** with `L` (or the LAND button) when close to a scanned world — harvesting takes 3 seconds and fills your cargo hold (capacity 100).
- **Dock** at Wayfarer Station (gold ring near the star) to sell cargo for credits and refuel for free.
- **Win** by earning **1,000 credits** before the clock runs out. `M` toggles the full system map, `R` restarts.

## The game

- 12 original worlds (Theros, Vey, Kalmari, Ostren, Pelagia, Nyxara, Brindle, Sova, Quell, Marrow, Zephine, Halcyon), each with its own kind, colour and resource — Ore, Crystal, Biomass or Relic Data.
- Fuel and time make every route a decision: thrust burns fuel, scans cost fuel, the hold is limited, and the station is the only refuel.
- Asteroid belt hazards, engine trails, scan pulses, harvest beams, a live expedition log, cargo hold, and a system minimap.
- All art is drawn in code and all sound is synthesised with WebAudio — no downloaded assets, no network requests.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Static files only (`game/`), no build step. Screenshots in `screenshots/` are real renders of the game in a desktop browser.

## Layout

- `game/index.html` — page shell and HUD
- `game/css/style.css` — interface styles
- `game/js/main.js` — boot, game loop, expedition rules
- `game/js/world.js` — the Kestrel Reach star system
- `game/js/ship.js` — ship physics, drift and collisions
- `game/js/state.js` — mission state, cargo, credits, log
- `game/js/render.js` — canvas drawing and minimap
- `game/js/input.js` — keyboard and mouse
- `game/js/hud.js` — DOM HUD, log and cargo panels
- `game/js/audio.js` — synthesised sound effects
- `game/js/scenes.js` — deterministic demo scenes (`?scene=flight|scan|land|map`)
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)
