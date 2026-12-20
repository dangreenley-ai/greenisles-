# Ashvale

A private, low-poly 3D skilling game in the spirit of old school RuneScape, built for phones.
Tap to walk, train five skills toward 99, sell your haul and buy better tools.

## Run it

No build step. Serve the folder and open it:

    python3 -m http.server 8000      # then open http://localhost:8000

Opening `index.html` directly also works. On a phone on the same Wi-Fi, use your computer's IP instead of `localhost`.

## What's in it

- **Skills:** Woodcutting, Firemaking, Fishing, Cooking, Mining (OSRS XP curve, 0.6 s game ticks)
- **World:** a 40×40 tile village by a lake: forest (NW), oaks (N), willows (lake shore), mine (S), fishing spots (E)
- **Village:** bank chest, Mara's tool stall (sells axe/pickaxe tiers up to rune, fly rod, lobster pot; buys everything), range, Old Fennick with tips
- **UI:** 28-slot pack, skills panel, options (XP rate ×1/×3/×10, sound), chat box, minimap, hold-for-options menus
- **Saving:** `localStorage` on the device (`ashvale-rpg-v1`)

## Code map

Plain scripts that load in order from `index.html` and share top-level names (no modules, no bundler).

| File | What's in it |
|---|---|
| `js/data.js` | Items, resources, skills, tool tiers, XP table, default save |
| `js/map.js` | Tile map generation, blocked tiles, ground heights (`gy`) |
| `js/engine.js` | Renderer, lights, mesh helpers, humanoid builder |
| `js/world.js` | Terrain, scenery, trees/rocks/spots, village, player model, chickens, fires |
| `js/game.js` | Pathfinding, actions, game tick, UI panels, input, minimap |
| `js/main.js` | Render loop, save/load, boot |
| `css/style.css` | All styles |

## Test

    pip install playwright && playwright install chromium
    python3 tests/smoke.py

Runs the game headless with three.js stubbed and checks every skill, the shop and the bank. It tests logic, not graphics.

## Ideas / to do

- [ ] Put three.js in `vendor/` (see `vendor/README.md`)
- [ ] Smithing: furnace and anvil, bars from the ores already in the game
- [ ] Ground items (dropped items stay on the floor for a while)
- [ ] Fishing spots that move now and then
- [ ] Run/walk toggle and run energy
- [ ] A second area past the forest edge
- [ ] A small quest with Old Fennick
- [ ] Day/night cycle
- [ ] Shared link for a friend (would need a host; GitHub Pages is the easy option)
