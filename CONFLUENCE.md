# Imperial Atlas II · Confluence

Open the generated Imperial-Atlas-II-Confluence.html in a WebGL browser. The preview works locally. Explicit forum links require a connection. The build packages its assets and does not fetch account information, publish state, charge balances or create travel events.

## Build and verify

Use Node 22 or newer from the repository root.

```sh
node --test atlas-ii/tests/*.mjs
node atlas-ii/confluence/test.mjs
node atlas-ii/confluence/build.mjs
python atlas-ii/confluence/browser.py
```

The last step uses Playwright 1.51 and Chromium. The branch workflow exercises three viewports, including reduced motion. The build output is intentionally separate from index.html. Use a local copy to test the offline preview.

## Source boundaries

- Atlas II base f009389f, visual branch 6137e659. The camera, packed renderer, mesh, marker layout, native location links, original Carina photo and illuminated dust, 1K through 4K overviews and destination relationships come from this line. The builder applies the tested normal precision adjustment to the generated shaders. The original modules remain available for comparison.
- Map revision rf-world-1879-grid32-2cd91d474ccf1da4. Keep its 10,242 cells, 70 ownership assignments and 47 location records together. The dashed Londra–Lumenor line is the legacy proposed railway.
- Transport revision rf-world-1879-continental-r4-transit25, staging commit 20a8e728. network.json is a read-only projection of the 179 parentless RF2_WORLD locations and 481 RF2_ROUTES rows. Columns are origin ID, destination ID, mode, minutes, Shillings and kilometres. Connections are treated as bidirectional. No path geometry, ownership, player records, inferred wait times or Treasury events are imported.
- Only the 23 shared root records that match by both ID and name can open from the timetable on the globe. The map shows their original positions. The timetable describes a separate network. For Valenthir docks, the travel office uses the staging maritime terminal at site 48.
- The planner orders totals by minutes then fare then legs, fare then minutes then legs, or legs then minutes then fare. Test coverage includes all 95,586 ordered pairs across the three objectives. No monetary exchange or real-time movement is implemented.

## Before a live integration

Reconcile published world and Treasury revisions with the owners of the roleplay geography. The two saved surveys place Nortfall and Karanthia differently. Do not transfer polygon ownership, route polylines or balances across them without a verified mapping. Validate device performance, keyboard and touch navigation, native session permissions and live register loading independently. Keep the existing player build available during testing.
