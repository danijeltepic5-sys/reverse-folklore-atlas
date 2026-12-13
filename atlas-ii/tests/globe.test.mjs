import assert from "node:assert/strict";
import { buildGlobe, validateGlobe } from "../src/globe.mjs";

for (let level=0; level<=5; level++) {
  const summary=validateGlobe(buildGlobe(level));
  assert.equal(summary.cells,10*4**level+2);
  assert.equal(summary.pentagons,12);
  console.log(JSON.stringify(summary));
}
assert.deepEqual(buildGlobe(),buildGlobe());
for (const invalid of [-1,6,1.5,NaN]) {
  assert.throws(()=>buildGlobe(invalid),RangeError);
}
console.log("Atlas II topology checks passed.");
