# Ashvale

A private, low-poly 3D skilling game in the spirit of old school RuneScape, built for phones.
Tap to walk, train five skills toward 99, sell your haul and buy better tools.

## Run it

No build step. Serve the folder and open it:

    python3 -m http.server 8000      # then open http://localhost:8000

Opening `index.html` directly also works. On a phone on the same Wi-Fi, use your computer's IP instead of `localhost`.

## What's in it

- **Skills:** Woodcutting, Firemaking, Fishing, Cooking, Mining, Smithing (OSRS XP curve, 0.6 s game ticks)
- **Smithing:** the smithy by the west road. Smelt bars at the furnace (bronze = copper + tin, iron sometimes fails, steel = iron + 2 coal), then hammer them into daggers, axes, pickaxes, swords, shields and platebodies at the anvil (`METALS`, `BARS`, `GEAR` in data.js). A smithed axe or pickaxe goes on your tool belt when you tap it, if it beats what you have.
- **The road south:** the map runs 264 tiles north to south. Leave Ashvale through the gap in the southern treeline and follow the road through Southwood (a travellers' camp with a campfire), over the Ferrow on a plank bridge (river fishing), past the Old Watch ruin (iron and coal on the hill), Ferrow Inn halfway, and across Bramble Moor (standing stones) to Saltmere, a harbour town with a bank, Wren's fletching stall, a pier with lobster spots, boats and a lighthouse. Area names pop up as you cross into them (`REGIONS` in map.js).
- **Auto-travel:** tap a signpost (Ashvale's south signpost, Ferrow Inn, Saltmere) and pick a destination. You walk the road at a stroll (about 2.5 minutes end to end), timed by the clock, so it carries on while the game is closed and you arrive when you come back. Tap anywhere to stop. If the browser allows notifications and the page is still open in the background, you get one on arrival.
- **Fletching:** a knife is always on your belt. Tap logs and choose Fletch: arrow shafts, short and long bows from logs, oak and willow. String bows with bowstrings, add feathers to shafts, then arrowtips (smithed, 15 per bar) for arrows. Feathers and bowstrings come from Wren in Saltmere, who also buys what you make. Arrows, shafts, feathers and tips stack in one pack slot.
- **Day and night:** a 20-minute day (`js/daynight.js`). The sun moves and turns orange at dusk, a moon lights the night, stars come out, and lamps, fires, the range and the furnace glow. Can be switched off in Options; add `?t=21` to the address to pin the hour while testing.
- **Felling:** chop a tree with level side swings until it topples (`fell` cuts in `TREES`), then chop the trunk into logs with overhead swings (`logs` range); the stump grows back. Trees hinge at the cut height (`CUT` in world.js, matches the stump top), slide off the stump as they fall, and the part below the cut is clipped away. After the fall the player walks beside the middle of the trunk (`trunkSpot` in game.js)
- **World:** a 64×64 tile valley: village and pond in the middle, woods (NW), oaks on a hill (N), lake with willows and fishing spots (E), mine (SW), cabbage farm and chicken pen
- **Village:** bank chest, Mara's tool stall (sells axe/pickaxe tiers up to rune, fly rod, lobster pot; buys everything), range, Old Fennick with tips
- **UI:** 28-slot pack, skills panel, options (XP rate ×1/×3/×10, sound), chat box, minimap, hold-for-options menus
- **Saving:** `localStorage` on the device (`ashvale-rpg-v1`)

## Code map

Plain scripts that load in order from `index.html` and share top-level names (no modules, no bundler).

| File | What's in it |
|---|---|
| `js/data.js` | Items, resources, skills, tool tiers, XP table, default save |
| `js/map.js` | Tile map, key village positions (`VIL`), blocked tiles, ground heights (`gy`) |
| `js/engine.js` | Renderer, sky and clouds, mesh helpers, `bake()` mesh merging, humanoid builder |
| `js/world.js` | Terrain, ground detail, trees/rocks/spots, village buildings, held tools, chickens, fires |
| `js/game.js` | Pathfinding, actions, game tick, UI panels, input, minimap |
| `js/main.js` | Render loop, save/load, boot |
| `css/style.css` | All styles |

## Test

    pip install playwright && playwright install chromium
    python3 tests/smoke.py

Runs the game headless with three.js stubbed and checks every skill, the shop and the bank. It tests logic, not graphics.

## Ideas

- [x] Smithing: furnace and anvil, bars from the ores already in the game
- [x] Fletching
- [ ] Ground items (dropped items stay on the floor for a while)
- [ ] Fishing spots that move now and then
- [ ] Run/walk toggle and run energy
- [x] A second area past the forest edge (the road south to Saltmere)
- [ ] A small quest with Old Fennick
- [x] Day/night cycle
- [ ] Moon phases that change how bright the nights are
- [ ] Rain
- [ ] Seasons
- [ ] Shared link for a friend (would need a host; GitHub Pages is the easy option)

### Bigger ideas (Dan, Dec 2026)

- **Towns and regions.** (started: Ashvale, the road south, Saltmere) Several towns and areas, far enough apart that walking takes real time.
- **Auto-travel.** (done, by the clock; notifications only while the page is open in the background) Pick a destination and your character travels there on their own, even with the game closed, with a notification when you arrive.
- **Road encounters.** The route you choose changes the odds of encounters. Each one can be auto-fought, or you get notified and play it yourself.

Notes for when we get there:
- Encounters need a **combat system** first (HP, attack/defence, enemies, food healing). That's the natural next big feature.
- Travel that "keeps going while closed" doesn't need a server: store the start time and route, and on reopen work out where you are and what you met on the way.
- **Notifications while the game is closed** do need more than a web page: a push service (small server + service worker), or wrapping the game as an app. Worth deciding before building travel.
- Travel time and encounter odds belong in data tables (`js/data.js`), so they can be tuned without touching code.

## Models (Blender)

Everything you see in the world is made in Blender by scripts in `blender/` and exported to `assets/models/*.glb`, then copied to self-contained `*.json` glTF by `python3 tools/glb2json.py` (the game loads the `.json`; the artifact host won't serve `.glb`):

- `ashvale_classic.py`: the old-school look (per-face vertex colours, flat shading), trees, rocks, cottages
- `ashvale_heroes.py`: the adult low-poly characters (adventurer, Old Fennick, Mara)
- `ashvale_rig.py`: 17-bone rig and the animations: idle, run (clip `walk`, matched to the 3.4 tiles/s move speed), fish, cook, firemaking, and the two-handed tool swings `chop` (felling), `buck` (chopping up) and `mine`. Tool swings key the tool's path and let IK put both hands on the handle, then bake to plain bone rotations (`TOOL_ANIMS`, `apply_tool_anim`)
- `ashvale_export.py`: exports everything in game units. Run `python3 blender/ashvale_export.py` (needs `pip install bpy`)

`js/assets.js` loads the models before the world is built. If a model is missing (or you open the game from `file://`, or add `?noassets`), the old code-built version is used instead, which is also what the smoke test exercises.
