# Continental Passage

Build with `python continental/build.py` from the root of `atlas-continental-preview`. Open the resulting Imperial-Atlas-Continental.html directly from disk. The file includes all three image bundles. Both file:// and Android content:// top-level documents run the preview. An embedded page or a web server disables the mock traveller.

## Keep the world and the renderer together

Use the pinned Transit 2.5.1 source, the literal interface changes in atlas-test.yml and the additions here. The build stops on a source hash mismatch so another Atlas revision can be reviewed deliberately. This preview uses rf-world-1879-continental-r4-transit25. The live Atlas I world has a different revision. Never send these sample positions or fares to the live ledger.

The older Carina Passage and Horizon builds provide functional references for passageForecast, passageUpdate, livingCoords, trPin, geoClock, geoClimate, regionalUniforms and lodFrame. These routines remain in the Transit source. Reuse them when changing the interface.

## Checks for future revisions

Run `python continental/check.py` after installing Playwright and Chromium. Inspect screens/status.json and the screenshots at both viewport widths. A visible control alone gives no evidence that the underlying system works.

| Area | Expected behaviour |
| --- | --- |
| Globe | The three realms and 481 registered services remain available. The world rotates at overview scale after the interaction pause. Day and night follow the real clock. |
| Grid | The default overview displays 2,562 cells. Zoom beyond 3.8× to see 10,242, then below 3× to return. Visual resolution never renumbers the canonical world. |
| Terrain | Automatic mode changes from heraldry to physical geography above 4.6× and returns below 3.6×. Inspect the actual terrain triangle count after settling. Survey and map overlays pause local subdivision. |
| Sea | Confirm materialReady and increasing waterMs while stationary at a coast. Check on a real phone before making FPS claims. The mobile renderer can pause wave detail during motion. |
| Observatory | Confirm clock, weather, wind, climate mean, map layers and manual controls. The location report follows the traveller. |
| Travel | Check the ticket office, route planner, harbour popup, quoted weather adjustment, moving marker, percentage, countdown and arrival. Try both directions. Drag to leave follow mode and tap the location button to resume. |
| Account boundary | The local preview starts in Lumenor. A preview from another departure moves the test traveller there. A reload clears the trip. Real account identity, signed fares, deductions, evidence and persistent arrival require separate forum validation. |

The browser check accelerates the final arrival clock after recording movement. It does not measure real-device frame rate or certify the live forum. Test road, rail and portal journeys in addition to the automated ship journey before considering a release.

## Android and harbour regression checks

- The Android download manager can open a content URI. Run the protocol check in check.py before trusting a file-only desktop screenshot. World and the traveller button should both be visible.
- Keep the original bronze and blue station and harbour artwork in the legacy source. The staging workflow's office_style override replaces it with a uniform panel.
- Count every shipping endpoint. The 22 registered ports must each have at least one sailing. Valenthir docks is also an access point for terminal 48.
- Exercise overlapping rail and shipping services beside a border label. The markers share no upload throttle with terrain. A leader should point back to the terminal when its button shifts. The terminal test uses a 390 × 844 browser with touch emulation. Validate motion on physical Android separately.
- World defaults to 4% elevation. The Height control changes elevation and Geometry changes the terrain refinement budget. The sunlight preview changes the light direction only. Real-time weather, clocks and travel durations stay independent.
- The 7 × 7 atlas packs 258-pixel padded tiles into an 1806-pixel square. Keep all six texture lookups aligned. The offline file remains self-contained. The separate atlas-ii-visuals on-demand build needs an HTTP server.
