# Imperial Atlas II — development laboratory

Isolated prototype. No Forumotion, Supabase, account, or production integration. Never merge the development branch into production without acceptance review. Cell IDs are new and are not a migration mapping.

## Preview

Download `preview.html` and open it in a browser (no dependencies or external network needed). Alternatively serve this directory with a static HTTP server and open `index.html`. GitHub's file viewer itself does not execute HTML.

Drag or use arrow keys to rotate; scroll, pinch or use the buttons to zoom. Select a cell to inspect it. Try another seed, map mode, rivers or grid. No changes persist.

## Development

- `src/globe.mjs`: deterministic 10,242-cell spherical topology.
- `src/terrain.mjs`: spherical continental masks, area accounting, provisional relief, climate, biome and priority-flood drainage.
- `src/camera.mjs`: rotation/inverse rotation, hemisphere clipping, nearest cell picking.
- `src/app.mjs`: Canvas2D renderer and controls.
- `preview.html`: offline bundle; regenerate it after changes.

From the atlas-ii directory:

```sh
node tests/globe.test.mjs
node tests/world.test.mjs
node scripts/build-preview.mjs
python -m http.server 8000
```

## Validation status

Development checks exercised 24 default-parameter seeds, deterministic generation, ocean connectivity, lake size limits, runoff conservation, 122,904 camera round trips and 1,666 cell picks. The bundled script was also exercised in a simulated DOM/canvas with pointer, pinch, wheel, keyboard and layer-change events. These checks do NOT constitute real-browser visual, frame-rate or mobile device acceptance testing.

The land mask is a procedural approximation, not plate tectonics. Larger enclosed seas are filled by policy; intentional exceptions are not yet supported. Lakes are terminal drainage sinks; climate, relief and runoff are synthetic proxies. Rendered cell boundaries are polygonal, and rivers are provisional cell-center paths. No final seed or political geography has been selected.

Next: actual desktop/mobile browser acceptance and profiling, coastline and relief refinement, then climate and river refinement before political geography.
