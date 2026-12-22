import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBuild } from "../src/randomBuild.ts";
import { check } from "../src/check.ts";
test("Successive demos change case and pass all checks", () => {
  let last;
  for (let i = 0; i < 100; i++) {
    const pc = randomBuild(last),
      report = check(pc);
    assert.notEqual(pc.cases.name, last?.cases.name);
    assert(report.ok && pc.psus.specs.output >= report.recommended);
    assert.deepEqual(report.warnings, []);
    last = pc;
  }
});
