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
