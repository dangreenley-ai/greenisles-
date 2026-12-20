# Concept models

Two art directions for the graphics overhaul, built with the same three.js engine as the game:

- **A: crisp low-poly.** Faceted, standard shading, richer palette.
- **B: storybook.** Smooth, cel-shaded, soft outlines.

Open `concept.html?style=A&sheet=chars` (sheets: `chars`, `nature`, `village`, `scene`) via a local server to view a sheet.
`exportGLB()` in the browser console returns the sheet's models as a base64 `.glb` for Blender.
`models.js` holds every builder; the chosen direction moves into `js/` for the overhaul.
