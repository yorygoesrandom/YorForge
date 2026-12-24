import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../src/catalog.ts";
import { benchmark, simulate } from "../src/benchmarks.ts";
test("GPU references match model and VRAM or explicitly lack measurements", () => {
  const missing=catalog.gpus.filter(p=>!benchmark(p));
  assert.deepEqual(missing.map(p=>p.name),["GT 1030 AERO ITX 4GD4 OC 4GB DDR4","RTX 3050 WINDFORCE OC V2 6GB"]);
  const refs = catalog.gpus.map(benchmark).filter(Boolean);
  assert.equal(new Set(refs.map((b) => b.model)).size, 10);
  for (const ref of refs)
    for (const row of [ref.raster, ref.rt]) {
      assert.equal(row.length, 3);
      assert(row[0] > row[1] && row[1] > row[2] && row[2] > 0);
    }
  assert.equal(benchmark(catalog.gpus[4]).raster[1], 116.8);
  assert.equal(benchmark(catalog.gpus[0]).rt[1], 51.5);
});
test("Unsupported memory and chip variants never inherit FPS", () => {
  const p = catalog.gpus[0];
  assert.equal(benchmark({ ...p, specs: { ...p.specs, GB: 8 } }), undefined);
  assert.equal(benchmark({ ...p, name: "RTX 5070 SUPER" }), undefined);
});
test("Cap limits the reference without raising slow frames", () => {
  assert.equal(simulate(96.4, 60).rate, 60);
  assert.equal(simulate(40, 60).frameMs, 25);
  assert.equal(simulate(40, 0).rate, 40);
});
