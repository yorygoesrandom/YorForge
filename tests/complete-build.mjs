import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../src/catalog.ts";
import { completeBuild } from "../src/recommend.ts";

test("completion respects integrated graphics, existing CPU and exact budget", () => {
  const cpus = catalog.cpus.find(p => p.name.includes("5600GT"));
  assert.ok(cpus);
  const start = Object.freeze({cpus});
  const result = completeBuild(start, 0);
  assert.equal(result.pc.cpus, cpus);
  assert.equal(result.pc.gpus, undefined);
  assert.equal(result.extra, result.total - cpus.price);
  assert.equal(completeBuild(start, result.total).total, result.total);
  assert.match(completeBuild(start, result.total - 1).error, /budget/);
});

test("fills only the missing power supply and keeps every selected part", () => {
  const {psus, ...partial} = completeBuild({cpus:catalog.cpus[0]}, 0).pc;
  const result = completeBuild(partial, 0);
  assert.deepEqual(result.added, ["psus"]);
  for (const [key,part] of Object.entries(partial)) assert.equal(result.pc[key],part);
  assert.match(completeBuild(result.pc, 0).error, /already/);
});

test("incompatible selections are never replaced", () => {
  const cpus = catalog.cpus[0];
  const motherboards = catalog.motherboards.find(p => p.specs.socket !== cpus.specs.socket);
  assert.ok(motherboards);
  assert.ok(completeBuild({cpus,motherboards}, 0).error);
});
