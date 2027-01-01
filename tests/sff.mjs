import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../src/catalog.ts";
import { check } from "../src/check.ts";
import { defaults, recommend } from "../src/recommend.ts";
import { supplyFits } from "../src/hardware.ts";

const cases = catalog.cases.find(p => p.name === "CH170 Digital");
const sfx = catalog.psus.find(p => p.specs.format === "SFX");
const atx = catalog.psus.find(p => p.specs.format === "ATX" && p.specs.depthMM === 140);
const card = (length, width = 138, thickness = 65) => ({
  ...catalog.gpus[0], specs: {...catalog.gpus[0].specs, length, width, thickness}
});

test("CH170 shares GPU clearance with the power supply", () => {
  for (const [psu, limit] of [[sfx,305],[atx,230]]) {
    assert(supplyFits(cases.specs, psu, card(limit)));
    assert(!supplyFits(cases.specs, psu, card(limit+1)));
  }
  for (const depthMM of [141,undefined])
    assert(!supplyFits(cases.specs,{...atx,specs:{...atx.specs,depthMM}}));
  for (const gpus of [card(300,139),card(300,138,66)])
    assert(check({cases,gpus}).errors.some(e=>e.includes("CH170")));
  const motherboards = catalog.motherboards.find(p=>p.specs.format==="ATX");
  assert(check({cases,motherboards}).errors.some(e=>e.includes("cannot mount")));
});

for (const cooling of ["Air","Liquid AIO"]) {
  test("Mini-ITX recommendations fit " + cooling, () => {
    const {results} = recommend({...defaults,size:"Mini-ITX",cooling});
    assert.equal(results.length,10);
    for (const {pc} of results) {
      assert.equal(pc.cases.id,cases.id);
      assert.equal(pc.motherboards.layout.width,170);
      assert(check(pc).ok);
      assert.equal(pc.coolers.specs.radiator || 0,cooling==="Air" ? 0 : 240);
    }
  });
}
