import { test } from "node:test";
import assert from "node:assert/strict";
import { check, fixes } from "../src/check.ts";
import { catalog, demo, showroom } from "../src/catalog.ts";
import { mountPlan, chassisProfiles } from "../src/chassis.ts";
import { boardSize, radiatorSize, clearances, coolingEstimate } from "../src/hardware.ts";
import { availableCatalog, availability } from "../src/catalog.ts";

test("Manufacturer dimensions and side panel interference", () => {
  assert.equal(boardSize(catalog.motherboards.find(p => p.name === "B650M Gaming WiFi")).width, 226);
  const rad = radiatorSize(catalog.coolers.find(p => p.name.includes("A13")));
  assert.deepEqual([rad.length, rad.width, rad.thickness, rad.hose], [277,119.6,27.2,390]);
  const card = {...demo.gpus, specs: {...demo.gpus.specs, width: 170}};
  assert(clearances({...demo, gpus: card}).some(message => message.includes("glass")));
});

test("Fan balance responds to kit direction, speed and radiator fans", () => {
  const pc = {...demo, cases: catalog.cases.find(p=>p.name === "6500D Airflow"),
    fans: catalog.fans.find(p => p.specs.count === 1),
    coolers: catalog.coolers.find(p => p.name.includes("A13"))};
  const normal = coolingEstimate(pc,0,false,100,50,false);
  const reversed = coolingEstimate(pc,0,true,100,50,false);
  assert.equal(normal.intake, 1);
  assert.equal(normal.exhaust, 1);
  assert.equal(reversed.intake, 0);
  assert.equal(reversed.exhaust, 2);
  assert.equal(coolingEstimate(pc,0,true,0,0,false).balance, "Case fans stopped");
});

test("Unavailable parts remain readable only in the full catalog", () => {
  for (const id of Object.keys(availability)) {
    assert(Object.values(catalog).flat().some(p => p.id === id));
    assert(!Object.values(availableCatalog).flat().some(p => p.id === id));
  }
});
test("Factory mounts, kit rotation and roof replacement", () => {
  const forge = "MAG Forge 120A Airflow";
  assert.equal(mountPlan(forge, 1, false).length, 6);
  assert.equal(mountPlan(forge, 3, true).length, 4);
  assert.equal(mountPlan("Lancool 205M Mesh", 1, false)[1].size, 140);
  assert.equal(mountPlan("6500D Airflow", 0, false).length, 0);
  assert.deepEqual(mountPlan("Sky Two", 0, false).map(m => m.face), ["Side", "Side", "Rear", "Shroud"]);
  for (const item of catalog.cases) {
    assert(chassisProfiles[item.name]);
    for (const kit of [1, 3]) for (const liquid of [true, false]) {
      const plan = mountPlan(item.name, kit, liquid);
      for (let i = 0; i < plan.length; i++) {
        const rotated = mountPlan(item.name, kit, liquid, i);
        assert.equal(rotated.filter(m => !m.stock).length, kit);
        assert(!rotated[i].stock);
        assert(!liquid || !rotated.some(m => m.face === "Roof"));
      }
    }
  }
});
test("GPU envelopes reject a blocked shroud fan or front fan", () => {
  const card = (length, thickness) => ({ ...demo.gpus, specs: { ...demo.gpus.specs, length, thickness } });
  const sky = catalog.cases.find(p => p.name === "Sky Two");
  assert(check({ cases: sky, gpus: card(280, 110) }).errors.some(s => s.includes("shroud fan")));
  const forge = catalog.cases.find(p => p.name.includes("Forge"));
  const cases = { ...forge, specs: { ...forge.specs, gpuMM: 500 } };
  assert(check({ cases, fans: demo.fans, gpus: card(390, 45) }).errors.some(s => s.includes("front fan")));
});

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

test("Budget cases keep the glass front clear and model distinct factory fan kits", () => {
  assert.deepEqual(mountPlan("Masid", 0, false), []);
  assert.deepEqual(mountPlan("Masid", 3, false).map(m => m.face), ["Rear", "Roof", "Roof"]);
  assert.deepEqual(mountPlan("Neo M2 Steel", 0, false).map(m => m.size), [120, 120, 120]);
  assert.deepEqual(mountPlan("Neo M2 Omni", 0, false).map(m => m.size), [140, 140, 120]);
  for (const name of ["Timber M Ash", "Titan M"])
    assert.deepEqual(mountPlan(name, 0, false).map(m => m.size), [120, 120, 120, 120]);
});
