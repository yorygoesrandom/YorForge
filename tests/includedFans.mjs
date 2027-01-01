import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog, specs } from "../src/catalog.ts";
import { mountPlan, includedFans } from "../src/chassis.ts";

test("Each case variant lists only its factory fan sizes and locations", () => {
  const standard = ["Front120", "Front120", "Front120", "Rear120"];
  const expected = {
    "MPG Velox 100R": standard,
    "MPG Gungnir 300R": standard,
    "Timber M Ash": standard,
    "Titan M": standard,
    "Sky Two": ["Side120", "Side120", "Rear120", "Shroud120"],
    "MAG Forge 120A Airflow": [...standard, "Roof120", "Roof120"],
    "3200D RS": standard.slice(0, 3),
    "3200D RS ARGB": standard.slice(0, 3),
    "6500D Airflow": [],
    "Lancool 205M Mesh": ["Front140", "Front140"],
    "CH170 Digital": [],
    "Masid": [],
    "Neo M2 Steel": ["Front120", "Front120", "Rear120"],
    "Neo M2 Omni": ["Front140", "Front140", "Rear120"],
  };
  for (const p of catalog.cases) {
    const mounts = mountPlan(p.name, 0, false);
    assert.deepEqual(mounts.map(m => m.face + m.size), expected[p.name], p.name);
    assert(mounts.every(m => m.stock));
    assert(specs(p).includes(p.specs.includedFans));
    if (mounts.length) assert(p.specs.includedFans.startsWith(mounts.length + " fans included"));
  }
});

test("Unconfirmed bundles differ from bare cases and conflicting sizes are flagged", () => {
  assert.match(includedFans("Masid"), /unconfirmed/);
  assert.match(includedFans("6500D Airflow"), /No fans included/);
  for (const name of ["Neo M2 Steel", "Lancool 205M Mesh"])
    assert.match(includedFans(name), /verify front size/);
  assert.match(includedFans("Neo M2 Omni"), /2 × 140 mm front, 1 × 120 mm rear/);
});

test("A kit and radiator change the mounted count without rewriting the box contents", () => {
  const name = "MAG Forge 120A Airflow";
  assert.equal(mountPlan(name, 3, true).filter(m => m.stock).length, 1);
  assert.match(includedFans(name), /6 fans included: .*2 × 120 mm roof/);
  assert.match(includedFans("Sky Two"), /2 × 120 mm side, 1 × 120 mm rear, 1 × 120 mm PSU shroud/);
});
