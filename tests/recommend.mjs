import { test } from "node:test";
import assert from "node:assert/strict";
import { recommend, defaults, workloads } from "../src/recommend.ts";
import { check } from "../src/check.ts";
import { keys, catalog } from "../src/catalog.ts";
for (const use of Object.keys(workloads))
  test("Automatic build · " + use, () => {
    const { results } = recommend({ ...defaults, use });
    assert.equal(results.length, 3);
    assert.equal(
      new Set(results.map((r) => keys.map((k) => r.pc[k].id).join())).size,
      3,
    );
    for (const { pc, why } of results) {
      const r = check(pc);
      assert(
        r.ok &&
          r.total <= defaults.budget &&
          pc.psus.specs.output >= r.recommended,
      );
      for (const k of keys) assert(why[k] && catalog[k].includes(pc[k]));
    }
  });
test("Honors hard constraints even at the budget boundary", () => {
  const q = {
    ...defaults,
    budget: 1,
    cpu: "Intel",
    gpu: "AMD",
    size: "Compact",
    cooling: "Liquid AIO",
  };
  const { results, minimum } = recommend(q);
  assert.equal(results.length, 0);
  assert(Number.isFinite(minimum));
  const match = recommend({ ...q, budget: minimum }).results;
  assert(match.length);
  for (const { pc, report } of match) {
    assert.equal(report.total, minimum);
    assert.equal(pc.cpus.brand, "Intel");
    assert(pc.gpus.name.includes("RX"));
    assert(!pc.cases.specs.formats.includes("ATX"));
    assert.equal(pc.coolers.specs.type, "Liquid AIO");
  }
});
