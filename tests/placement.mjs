import { test } from "node:test";
import assert from "node:assert/strict";
import { check, fixes } from "../src/check.ts";
import { catalog, demo, showroom } from "../src/catalog.ts";

test("DIMMs use the correct modeled sockets for each board and kit", () => {
  for (const motherboards of catalog.motherboards)
    for (const ram of catalog.ram) {
      const { plan } = check({ motherboards, ram });
      assert.deepEqual(
        plan.dimms,
        (motherboards.specs.slots === 4 ? [1, 3] : [0, 1]).slice(
          0,
          ram.specs.sticks,
        ),
      );
      assert.equal(plan.dimmOffsets.length, ram.specs.sticks);
    }
});
test("Card top stays seated at primary PCIe slot across thicknesses", () => {
  for (const gpus of catalog.gpus) {
    const { plan } = check({ ...demo, gpus });
    assert(Math.abs(plan.gpuY + gpus.specs.thickness / 200 - 0.056) < 1e-8);
  }
});
test("Missing GPU thickness blocks simulation", () => {
  assert(
    !check({
      ...demo,
      gpus: {
        ...demo.gpus,
        specs: { ...demo.gpus.specs, thickness: undefined },
      },
    }).ok,
  );
});
test("Case fan kit replaces stock positions", () => {
  assert.equal(check(demo).plan.fanCount, 4);
  assert.equal(check({ ...demo, cases: catalog.cases[5] }).plan.fanCount, 1);
  assert.match(
    check({ ...showroom, cases: catalog.cases[2] }).plan.notes.fans,
    /2 side \+ 1 rear/,
  );
});
test("Suggested swaps reduce conflicts and leave original selections untouched", () => {
  for (const build of [
    { ...demo, gpus: catalog.gpus[28] },
    { ...showroom, cases: catalog.cases[4] },
    { ...demo, ram: catalog.ram[11], gpus: catalog.gpus[28] },
  ]) {
    const original = structuredClone(build),
      before = check(build).errors,
      options = fixes(build);
    assert(options.length);
    for (const { next, delta } of options) {
      const after = check(next);
      assert(
        after.errors.length < before.length &&
          after.errors.every((e) => before.includes(e)),
      );
      assert.equal(after.total - check(build).total, delta);
    }
    assert.deepEqual(build, original);
  }
  assert.deepEqual(fixes(demo), []);
});
