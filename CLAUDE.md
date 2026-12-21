# Ashvale: notes for Claude

Private hobby game for Dan. Phone-first (tap, hold, drag, pinch), low-poly three.js r128, OSRS-inspired but original: don't copy OSRS names, text, art or music.

- No build step and no modules. `js/*.js` are classic scripts loaded in order from `index.html`; they share top-level `const`/`let`/functions. A function called at load time must be defined in the same file or an earlier one.
- Game logic runs on a 0.6 s tick (`tick()` in `js/game.js`); movement and animation run per frame (`frame()` in `js/main.js`).
- Data tables (items, resources, tool tiers) live in `js/data.js`. Add content there first.
- The save format is `S` in `js/data.js`, stored under `localStorage['ashvale-rpg-v1']`. Keep old saves loading: add fields with defaults in `boot()`, never rename keys.
- Run `python3 tests/smoke.py` after changes and extend it for new skills.
- Keep touch targets ≥ 44 px and check layouts at 390×844.
- Models come from `blender/*.py` → `assets/models/*.glb`, loaded by `js/assets.js`, which then injects world.js, game.js and main.js. Always keep a code-built fallback for any model.
