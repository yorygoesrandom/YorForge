import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog, keys, demo } from "../src/catalog.ts";
import { check } from "../src/check.ts";
import { existsSync } from "node:fs";
test("catalog IDs, photos, listings, prices and power values", () => {
  const ids = new Set();
  for (const k of keys)
    for (const part of catalog[k]) {
      assert(!ids.has(part.id), part.id);
      ids.add(part.id);
      assert(
        part.id && part.brand.trim() && part.name.trim() && part.color,
        part.id,
      );
      assert(
        Number.isFinite(part.price) &&
          part.price > 0 &&
          Number.isFinite(part.watts) &&
          part.watts >= 0,
        part.id,
      );
      assert.equal(new URL(part.source).protocol, "https:");
      for (const asset of [part.image, part.texture].filter(Boolean))
        assert(existsSync("public" + asset), asset);
      assert.deepEqual(check({ [k]: part }).errors, [], part.name);
    }
});
test("all case pairs enforce listed GPU lengths and cooling limits", () => {
  for (const cases of catalog.cases) {
    for (const gpus of catalog.gpus)
      assert.equal(
        check({ cases, gpus }).errors.length === 0,
        gpus.specs.length <= cases.specs.gpuMM &&
          (cases.name !== "CH170 Digital" || (gpus.specs.width <= 138 && gpus.specs.thickness <= 65)),
        gpus.name + " / " + cases.name,
      );
    for (const coolers of catalog.coolers) {
      const f = coolers.specs;
      assert.equal(
        check({ cases, coolers }).errors.length === 0,
        f.type === "Air"
          ? f.height <= cases.specs.coolerMM
          : (cases.specs.sideRadiators ?? cases.specs.topRadiators).includes(f.radiator),
        cases.name + " / " + coolers.name,
      );
    }
  }
});
test("all processor, board and memory pairings obey catalog limits", () => {
  for (const motherboards of catalog.motherboards) {
    const m = motherboards.specs;
    for (const cpus of catalog.cpus)
      assert.equal(
        !check({ cpus, motherboards }).errors.length,
        m.socket === cpus.specs.socket &&
          m.families.includes(cpus.specs.family),
      );
    for (const ram of catalog.ram)
      assert.equal(
        !check({ ram, motherboards }).errors.length,
        m.DDR === ram.specs.DDR &&
          ram.specs.sticks <= m.slots &&
          ram.specs.sticks * ram.specs.GB <= m.maxGB,
      );
  }
});
test("MAG CoreLiquid A13 240 accepts an AM4 processor", () => {
  const coolers = catalog.coolers.find(
    (c) => c.name === "MAG CoreLiquid A13 240",
  );
  const cpus = catalog.cpus.find((c) => c.specs.socket === "AM4");
  assert(cpus && coolers);
  assert.deepEqual(check({ cpus, coolers }).errors, []);
});
test("blank support lists and invalid power estimates cannot pass", () => {
  for (const [key, field] of [
    ["cases", "formats"],
    ["coolers", "sockets"],
    ["motherboards", "families"],
  ]) {
    const p = demo[key];
    assert(
      check({ [key]: { ...p, specs: { ...p.specs, [field]: [] } } }).errors
        .length,
    );
  }
  assert(!check({ ...demo, cpus: { ...demo.cpus, watts: -105 } }).ok);
});

test("all processor and cooler pairs respect listed mounting sockets", () => {
  for (const cpus of catalog.cpus)
    for (const coolers of catalog.coolers) {
      const compatible = coolers.specs.sockets.includes(cpus.specs.socket);
      assert.equal(
        check({ cpus, coolers }).errors.length === 0,
        compatible,
        cpus.name + " / " + coolers.name,
      );
    }
});
test("graphics and PSU pairings respect minimum power and recommendations", () => {
  for (const gpus of catalog.gpus)
    for (const psus of catalog.psus) {
      const report = check({ gpus, psus });
      assert.equal(
        report.errors.length > 0,
        psus.specs.output < Math.max(gpus.specs.minimumPSU, report.watts),
      );
      assert.equal(
        report.recommended,
        Math.max(gpus.specs.recommendedPSU, Math.ceil(report.watts * 1.25)),
      );
    }
});
test("SE-214 XT V2 variants use the 152 mm height and current socket list", () => {
  const variants = catalog.coolers.filter((p) =>
    p.name.startsWith("SE-214 XT V2"),
  );
  assert(variants.length >= 3);
  for (const coolers of variants) {
    assert.equal(coolers.specs.height, 152);
    for (const socket of ["AM4", "AM5", "LGA1700", "LGA1851"])
      assert(coolers.specs.sockets.includes(socket));
    const cases = {
      ...demo.cases,
      specs: { ...demo.cases.specs, coolerMM: 151 },
    };
    assert(check({ cases, coolers }).errors.some((t) => t.includes("1 mm")));
  }
});
