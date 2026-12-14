# Atlas I → Atlas II feature parity / release gate

Reference: [Atlas I main/index.html](https://github.com/danijeltepic5-sys/reverse-folklore-atlas/blob/main/index.html), source blob 70460872a98fa3197ff6cb349498c277828b0945; [world.json](https://github.com/danijeltepic5-sys/reverse-folklore-atlas/blob/main/world.json), blob 1ba8398c36f4d716668b41dd5ce37d9ffdca231c. Line references describe that source snapshot. This is a source audit, not a live production acceptance test.

## Non-negotiable canon
- World revision rf-world-1879-grid32-2cd91d474ccf1da4; keep legacy 10,242 cell IDs (zero-based internally).
- Lumenaria, Nortfall, Karanthia: preserve IDs, names, sovereignty, leaders/governments, color, 70 claimed cells and all 56 province assignments.
- Preserve all 8 province records, 47 location records (including hierarchy, descriptions, status, URLs and coordinates), next-ID counters, proposed railway and legacy travel ledger snapshot.
- Preserve climate lookup (256 × 128 samples) and encoded relief at original centers. The adapter reconstructs dual polygon boundaries; it is not the original relief mesh/coastline texture.
- Never regenerate or reassign the live world's political data. Experimental seeded geography is a separate laboratory.
- Preserve published and Treasury revision handshake. Do not assume the GitHub snapshot is newer than the live database.

## Feature inventory and acceptance gates
| Area | Atlas I reference | Atlas II status / acceptance |
|---|---|---|
| WebGL, relief, terrain textures, atmospheric effects | 299–302, 700–750, 1434–1448, 1473–1580 | Pending; retain visual detail, cloud/weather fallback, texture streaming, relief and adaptive render scaling. Canvas preview is not a substitute. |
| Automatic cinematic descent | 767–776, 843–899 | Pending exact lens port: start 1×, transition to 5.5×, local depression floor 35°, horizon easing through 7.5×; retain 200% default framing and manual angle. |
| Camera navigation | 779–843, 945–954, 1885–1932 | Partial orthographic prototype only; zoom anchoring, inertial/pinch coasting, omnidirectional tilt, roll/two-finger interaction, deep zoom up to legacy limit, adaptive damping and accurate perspective picking are gates. |
| Territory selection and survey | 1019–1094 | Original IDs/adjacency validated; picking prototype; brush, relief hit tests, display subdivisions, eligibility and export pending. |
| Political and province editing, publication | 1115–1204 | Canon data imported; import/export validation, transactional editing, province tools, role checks, publication and modular grid views pending. |
| Political, heraldic and province maps | 1271–1323 | Country colors in preview; heraldry, coast textures, province layers, stable country text and original geographic label anchoring pending. |
| Climate, time, weather | 1328–1469 | Climate data extracted, original formula preserved; time zones, dynamic weather and atmosphere not integrated. |
| Settlements, nested locations, local maps | 1590–1661 | Canon catalog imported; state/city entry points and first-level context preview; full hierarchy navigation, actual local map parity and marker artwork pending. |
| Destination windows, forums, topic registers | 1661–1688 | Existing URLs retained; preview links restricted to forum origin; live topic/register loading, breadcrumb navigation and full destination-card behavior pending. |
| Travel state and living player pins | 1716–1792 | Legacy ledger snapshot retained; actual state, ETA, player identity, travel position and locate actions pending. |
| Transport rendering and offices | 1795–1807, 1945–1975 | Original route record retained; animated rail/ship routes, terminals, port access, fare controls, walking/carriage options, travel effects and contextual office interactions pending. |
| Fixed labels and animated routes | 1979–2012 | New priority/collision module tested for UI labels; surface-anchored typography and exact route effects pending. |
| Settings and collapsible controls | 8–65, 285–287, 307–318 | Preview deliberately minimal; original settings, accessibility, animation and reduced-motion compatibility must be tested. Note original source's preference load/save functions need a runtime audit before claiming persistence. |
| Native Forumotion embedding | 274, 1873–1875, 2033–2055 | Pending, preserve parent origin/source checks, camera reporting and native forum experience. |
| Imperial Treasury | 2036–2052 | Pending, preserve RPC token correlation, server time, balance, availability, revision checks, idempotent ticket request, fare controls, arrival and permissions. No live writes in this milestone. |

## UX acceptance
Nation visibility is prioritized at global scale. Settlements appear progressively at closer zoom, with selected item priority. Require non-overlapping readable labels, stable surface anchors, no hidden clickable controls, unobstructed selection/dossier presentation, reduced-motion support and native mobile gestures. Layout prototype uses screen-space labels and is not the final surface text renderer.

## Test status
Canonical adapter: full sphere graph validation, all source ownership retained, no claimed cells classified as water by the original climate raster. 36 marker layout cases across zooms 1–10, 360×460 and 900×650: focused state visible, zero label rectangle overlap. Mock canvas/DOM: state selection and animated focus, city/child selection, state and city links, dossier close, zoom/reset. No real-browser visual or performance certification, no live forum/Treasury verification. Never deploy this prototype as a production replacement.


## Milestone: canonical cinematic rendering (Atlas II)
- Canonical GitHub snapshot remains the authoritative input for this prototype: Lumenaria 44 claimed cells, Nortfall 7, Karanthia 19; 8 provinces, 47 locations, one proposed Londra–Lumenor railway. No change to any original location, affiliation or world revision. Seed-generation lab is separate, never a migration source.
- `src/cinematic.mjs`: ports the original settled camera lens equations, 1×–5.5× local descent, 35° floor, 7.5× horizon easing, strength 200%, projection/inverse ray pairing and damped logarithmic zoom.
- `src/orientation.mjs`: arbitrary-axis trackball rotation, orthonormal basis and roll. `src/cinematic-app.mjs` integrates state focus, cursor/central anchoring, two-finger pan/pinch/roll, drag coasting, zoom coasting, reduced-motion option and reset.
- `src/renderer.mjs`: untextured WebGL prototype, single batched static mesh (61,440 triangles), exact same projection as markers and picking. NOT final relief/texture/cloud renderer.
- `src/markers.mjs`: marker priority, hysteresis, non-overlapping layout, reserved space for open dossier and zoom controls; low-opacity/hidden buttons cannot receive pointer or keyboard input. Names still screen-space labels rather than final engraved surface typography.
- Preview: `cinematic-preview.html` (offline bundle). Retain earlier Canvas preview independently. Rebuild with `node scripts/build-cinematic.mjs`; tests `node tests/cinematic.test.mjs`.
- Checks actually run: 3,934 projection/ray inverse samples across three viewport sizes, 240 focus tests, 2,000 rotation cases, 61,440 canonical triangles verified outward winding, simulated WebGL/DOM interactions across all three states, pinch, roll, drag, zoom, selection and reset. Actual Chromium GPU verification was blocked (WebGL unavailable in the sandbox; repository network retrieval also blocked). No real-browser performance or visual acceptance claim.
- Still pending exact legacy maximum zoom (preview capped at 12×), manual tilt UI, accurate relief picking and high-resolution terrain rendering, surface labels, transport/route animations, settlement hierarchy and full forum/administrative integration. Do not deploy to production.

## Visual branch — Carina and player interface
Branch `atlas-ii-visuals` is isolated from both `main` and `atlas-ii`. Canonical world and travel records unchanged.
- `carina-preview.html` is the served visual preview, not a production deployment. The original photo and dust WebP files from main/index.html lines 224–225 are stored as 10 and 6 binary parts. All 16 parts were independently compared in order against the original encoded images; exact byte content confirmed. Total original image payload 5,469,894 bytes. No recompression or replacement.
- Original photograph is static; exact legacy dust breathing (39s), masked regional glows/filament gloss (48s), 16 major stars and four seeded twinkle layers, rare meteors (45–90s interval). Hidden tabs pause CSS animation and meteor scheduling; reduced motion supported. GPU canvas is transparent outside the globe; sky and route layers do not receive pointer input.
- Packed geometry: 20 bytes per vertex, 61,440 triangles, 3,686,400 bytes vs 4,423,680 bytes before (16.7% reduction). Positions and base colors were compared across all vertices; coastal and political/province boundary types derive from unchanged canonical adjacency. Subtle surface pigment/relief coloration is not a replacement for the original high-resolution terrain textures. No measured FPS claim.
- Compact icon/label markers with visibility priority, hysteresis, reserved dossier area and immediate camera tracking via transforms. 72 layout scenarios across four viewport dimensions and six zoom levels, all three states; 197 placed markers checked for overlap, clipping and valid opacity. All 47 destination hierarchies validated. Proposed railway remains proposed; no fare, ticket or travel mutations.
- Regression test: `node tests/visuals.test.mjs`. Serve locally (`python -m http.server 8000`) and open `carina-preview.html`; GitHub source viewer is not a browser preview. `cinematic-preview.html` is the rebuilt standalone non-nebula fallback, not the main player experience.
- Remaining gates: real browser/device visual and WebGL shader acceptance, FPS/memory profiling, original detailed terrain and relief, surface-anchored geographic typography, full transport/destination interactions, full legacy zoom and native Forumotion integration. No production merge or deployment.

## Surface detail batch 01
- Carina preview renderer now uses a deterministic 128×128 repeatable mipmapped RGBA texture with continuous triplanar blending and zoom-dependent detail. Added texture payload including mip levels: 87,380 bytes (driver allocation may differ).
- Canonical elevation is averaged at shared land corners, water-contact corners use zero visual relief, and derivative-based shading changes visual normals only. Geometry positions, ownership, picking, camera, nebula, and underlying world data are unchanged. Devices without derivatives retain the ordinary shading path.
- Verified texture determinism, wrap continuity, canonical corner agreement, water relief and exact geometry coordinates; geometry remains 61,440 triangles and 3,686,400 bytes. Run `node tests/surface.test.mjs`.
- Not a replacement for the original regional material atlas or streamed base imagery. Full legacy texture restoration, visual comparison and GPU/device benchmarks remain pending. No production deployment.


## Terrain materials batch 02
- Carina served preview loads original 1024×512, 2048×1024, and 4096×2048 WebP overview imagery from `assets/overview/`. All three reconstructed data URLs were compared exactly with main/iae-assets-1.js original indices 0–2 (2664688 encoded characters); no re-encoding.
- `src/overview.mjs` validates the manifest and assembles image parts only when requested. The renderer starts with the existing procedural fallback, upgrades through available tiers after camera activity settles, uses one resident overview, retains the prior valid texture on failure, and preserves owner tint, political boundaries and the existing sphere geometry. Automatic 4K requires desktop-class pointer, known memory >=6 GB, highp support and GPU texture capacity; mobile is limited to 2K, known low memory and low precision to 1K. No new player controls.
- Checked 320 tier-selection combinations, exact asset reconstruction, malformed/truncated asset rejection and JavaScript syntax in isolated checks. Regression suite: `node tests/overview.test.mjs`. Real WebGL shader/visual/device profiling not run. The 4K tier can remain resident after zooming out; no regional tile streaming or original biome-material atlas restored yet. Existing standalone fallback is not rebuilt in this batch.
- World data, camera, background and production files unchanged. Continue with regional streaming/materials in a separate batch.


## Regional terrain streaming batch 03
- Restored the original 8K (8192×4096) geographic texture tiles from Atlas I main commit b81f3683dfff7ad1d0cd38869144e365e1982964. All 512 tiles independently matched their exact source Base64 strings and WebP dimensions (258×258 including one-pixel gutters); stored in 16 spatial packs of 32 tiles. No recompression or regenerated geography.
- The served Carina preview now requests regional imagery after zoom 3.2× and settled camera activity, blending it into the overview before the existing owner tint and lighting. Camera-ray sampling ranks visible tiles; a bounded texture atlas and lookup texture retain up to 16 mobile or 36 desktop tiles. Four CPU packs maximum; one image decode/upload at a time. Missing, invalid, low-precision or failed regional imagery retains the overview fallback. No full 8K texture allocation.
- Texture atlas plus lookup payload: 4,262,144 bytes mobile or 9,587,264 bytes desktop (actual driver allocation may differ). Existing overview, procedural material and mesh buffers are additional. No FPS claim.
- Both the vertex and fragment normal varyings now use the same precision macro as the world coordinate to reduce precision loss in derivative-based shading.
- Checks actually executed: 512 tile-address cases, 75 viewport/zoom/orientation cases, 16 pack-format checks, exact 512-tile legacy comparison and dimension checks; mocked cache loading, eviction, lookup uniqueness, visibility suspension, zoom-out fallback, failed-pack fallback, low-precision fallback and disposal. Syntax-checked regenerated offline cinematic bundle. Run `node tests/regions.test.mjs` to reproduce the regional address and mock-cache checks.
- This batch restores 8K imagery only. The original 16K tier, original biome-material atlas, atmospheric/relief effects and physical-device/WebGL visual and performance acceptance remain pending. The standalone non-nebula bundle intentionally uses its no-network fallback. Serve `carina-preview.html` from the branch to exercise imagery. Canonical data, political ownership, camera, background assets and production files remain unchanged. No production deployment.


## Baseline-first correction (supersedes the batch-by-batch restoration roadmap)

The existing Atlas I engine at main commit b81f3683dfff7ad1d0cd38869144e365e1982964 is the functional baseline. Atlas II remains a laboratory, not a deployment candidate. The 97-commit prototype branch before this audit introduced no changes outside atlas-ii/. Do not rebuild working legacy subsystems as separate milestones. Prefer incremental improvements to the full legacy engine on an isolated candidate branch; reuse Atlas II modules only when an isolated comparison shows a benefit and integration preserves behavior. No merge or live deployment is authorized by this audit.

| System | Verified legacy source | Candidate decision |
|---|---|---|
| Texture streaming | index.html 296, 970–1008: 2,560 tile entries, 512 at 8K and 2,048 at 16K; 1,735 external array references and 825 inline tile data URLs; two-tier fallback, cache, prefetch, fade, deferred upload | Keep mature engine; evaluate lazy asset transport as one integrated change, not a separate reimplementation for each tier |
| Relief and terrain LOD | 297, 736–749: 61,442 relief vertices, 122,880 base triangles, indexed mesh and dynamic refinement | Keep original displaced terrain and picking; derivative shading alone is not equivalent |
| Adaptive rendering and camera | 767–954, 1885–1895 | Preserve zoom, manual tilt, relief anchors, quality scaling and coasting; compare before changing |
| Atmospheric rendering | 701–734, 1434–1448 | Retain original weather, materials, night lights and fallback |
| Territorial tools and labels | 1019–1204, 1271–1323, 1979–2012 | Preserve existing behavior and authoritative cell IDs |
| Transport and Treasury | 1945–1975, 2036–2052 | Preserve existing revision handshake and ticket semantics; no live mutations in testing |
| Preferences | 309–318 | Source audit found load/save functions restore defaults/update labels only; do not claim persistent preferences without acceptance testing |

### Repeatable evidence and release gates

- Run `node atlas-ii/scripts/audit-baseline.mjs` in a full checkout of this branch. This source guard checks original tile count, relief constants, key functions and untouched baseline files. It does not certify runtime behavior.
- Run `node atlas-ii/scripts/compare-browser.mjs` with Playwright installed to obtain desktop/mobile-sized screenshots, WebGL draw/context counters, page errors, local asset failures and callback samples at orbital/intermediate/close zoom. Browser contexts are standalone, disposable and block external origins. The two previews use approximate zoom targets and different starting camera orientations; screenshots are diagnostic evidence, not pixel-perfect comparisons. Pointer-drag samples in software WebGL are not hardware or touch-performance certification.
- Development-only GitHub Actions workflow `.github/workflows/atlas-acceptance.yml` runs these checks and retains a report plus screenshots. It uses read-only repository permission, no credentials persisted in checkout, no deployment, no live services. Real-device acceptance, exact geography-matched comparisons and full functional acceptance are separate gates.
- Next engineering work should be one integrated, measurable improvement of the complete legacy engine (preferably deferred asset delivery, subject to measured loading and visual evidence). Compare cold-start transfer and load time, peak decoded/GPU memory where measurable, close-zoom visual quality, input smoothness, and functional regression before replacing anything.
- Known limitation: the current assistant sandbox lacks network access to GitHub and a Playwright Chromium executable; the CI runner is the first available attempt at browser smoke testing, not a completed browser pass.


## Baseline improvement 01 — original renderer, on-demand binary images

This is a candidate built from the complete pinned Atlas I engine, not a port into the incomplete Atlas II prototype. Run `node atlas-ii/scripts/build-legacy-candidate.mjs` from a checkout (requires the pinned baseline commit in local history). The generator writes only `atlas-ii/generated-candidate/`, refuses to overwrite an existing candidate, and copies the pinned world and travel snapshots unchanged. Remove only that generated directory before regenerating; do not commit generated output. Serve the repository and open `/atlas-ii/generated-candidate/index.html`. The existing legacy index and asset scripts stay unchanged.

- Reuses all original camera, relief mesh, terrain/material/biome, 8K and 16K streaming, GPU page table, political, destination, weather, and native integration logic. Only seven original HTML source lines change (290–292, 296, 699, 1271, 1576): three eager asset-script tags removed, and image references replaced with same-origin binary URLs. No alteration to rendering, tile ordering, world IDs or ticket semantics.
- Actual source transformation checked against the pinned GitHub content: 2,560 ordered regional tiles (512 8K, 2,048 16K), 825 inline tile images, 1,744 original external images including overview and auxiliary artwork; 2,569 binary assets in total. All 2,569 passed base64 padding and PNG/WebP header/length checks; decoded payload totals 26,603,093 bytes. No re-encoding. Build validates exact base64 round trips and produces SHA-256 inventory for all emitted assets and copied world/travel snapshots.
- Original eagerly transferred HTML + three asset scripts: 49,501,130 raw source bytes. Candidate HTML: 13,928,222 bytes (71.86% reduction in this initial source payload, excluding images requested by the candidate, compression, and caching). This is not a measured 71.86% faster startup or reduction in total transfer.
- Comparative browser workflow now includes the original and candidate with identical camera/zoom controls plus the existing Atlas II diagnostic prototype, two viewport profiles each. Records response-body bytes, first observed draw after load, screenshots and smoke errors; external services blocked. The workflow is development-only. No production release or performance claim until browser and device evidence is available.
