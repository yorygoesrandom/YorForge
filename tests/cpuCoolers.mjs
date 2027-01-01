import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog, specs } from "../src/catalog.ts";

const cpu = name => catalog.cpus.find(p => p.name === name);

test("Every CPU separates the offered package from the boxed cooler", () => {
  for (const p of catalog.cpus) {
    const { packageType, stockCooler, boxedCooler } = p.specs;
    assert(["Boxed", "Tray", "MPK", "Unspecified"].includes(packageType), p.name);
    assert(stockCooler && boxedCooler, p.name);
    if (packageType === "Boxed")
      assert.equal(stockCooler, boxedCooler === "None" ? "Not included" : "Includes " + boxedCooler);
  }
});

test("Retail boxes with and without a stock cooler are searchable", () => {
  assert.match(specs(cpu("Ryzen 7 7700")), /Boxed · Includes Wraith Prism/);
  for (const name of ["Ryzen 5 5500GT", "Ryzen 5 5600GT"])
    assert.match(specs(cpu(name)), /Boxed · Includes Wraith Stealth/);
  for (const name of ["Ryzen 5 7600X", "Ryzen 9 7900X"])
    assert.match(specs(cpu(name)), /Boxed · No cooler included/);
});

test("Tray, bulk and unspecified listings never inherit the boxed cooler", () => {
  for (const name of ["Ryzen 5 8500G", "Ryzen 5 7600", "Core Ultra 9 285"]) {
    const p = cpu(name);
    assert.match(specs(p), /Cooler unconfirmed/);
    assert(!specs(p).includes(p.specs.boxedCooler));
  }
  assert.equal(cpu("Ryzen 5 8500G").specs.packageType, "MPK");
  assert.equal(cpu("Ryzen 7 8700G").specs.boxedCooler, "Wraith Spire");
  assert.match(specs(cpu("Ryzen 7 8700G")), /Tray · Includes Wraith Stealth/);
  assert.match(specs(cpu("Core Ultra 5 225")), /Includes Laminar RM2/);
});
