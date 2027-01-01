import { test } from "node:test";
import assert from "node:assert/strict";
import { check } from "../src/check.ts";
import { catalog, demo } from "../src/catalog.ts";
test("complete build", () => {
  assert(check(demo).ok);
  assert.equal(check(demo).watts, 422);
});
test("missing", () => assert.equal(check({}).missing.length, 9));
test("unknown", () =>
  assert(!check({ ...demo, ram: { ...demo.ram, specs: {} } }).ok));
for (const [k, i] of Object.entries({
  cases: 9,
  cpus: 1,
  ram: 11,
  gpus: 28,
}))
  test(k, () => assert(!check({ ...demo, [k]: catalog[k][i] }).ok));
test("headroom", () =>
  assert(
    check({ ...demo, gpus: catalog.gpus[4], cpus: catalog.cpus[6] }).warnings
      .length,
  ));
test("overload", () =>
  assert(
    !check({
      ...demo,
      cpus: catalog.cpus[2],
      gpus: catalog.gpus[28],
      cases: catalog.cases[2],
      psus: catalog.psus[1],
    }).ok,
  ));
test("cooler height", () =>
  assert(
    !check({
      ...demo,
      coolers: {
        ...demo.coolers,
        specs: { ...demo.coolers.specs, height: 180 },
      },
    }).ok,
  ));
test("Intel system", () =>
  assert(
    check({
      ...demo,
      cpus: catalog.cpus[1],
      motherboards: catalog.motherboards[4],
      ram: catalog.ram[11],
      cases: catalog.cases[1],
    }).ok,
  ));
test("GPU clearance 357.6 mm vs 330 mm", () =>
  assert(
    check({
      ...demo,
      gpus: catalog.gpus[28],
      cases: catalog.cases[4],
    }).errors.some((t) => t.includes("27.6 mm")),
  ));
test("all catalog items have local product photos", async () => {
  const { existsSync } = await import("node:fs");
  for (const p of Object.values(catalog).flat())
    assert(existsSync("public" + p.image));
});

test("every product has a retail variant, image and unique ID", async () => {
  const { existsSync } = await import("node:fs");
  const all = Object.values(catalog).flat();
  assert(new Set(all.map((p) => p.id)).size === all.length);
  for (const p of all) {
    const url = new URL(p.source);
    const variant = p.id.startsWith("rakk-")
      ? url.hostname === "rakk.ph" && url.searchParams.get("attribute_color") === p.color
      : p.id === "nc-b570-cl-10go"
        ? url.hostname === "netcodex.ph" && url.pathname.endsWith("b570-cl-10go/")
        : p.source.endsWith(p.id.slice(3));
    assert(p.price > 0 && p.color && variant, p.name);
    if (p.texture) assert(existsSync("public" + p.texture));
  }
});
test("case and GPU finishes have separate photos", () => {
  for (const k of ["cases", "gpus"]) {
    const [black, white] = catalog[k];
    assert.equal(black.name, white.name);
    assert.notEqual(black.color, white.color);
    assert.notEqual(black.image, white.image);
  }
});
for (const cooler of catalog.coolers.filter((c) => c.specs.radiator)) {
  test(cooler.name + " " + cooler.color + " radiator fit", () => {
    for (const chassis of catalog.cases) {
      const expected =
        chassis.name !== "CH170 Digital" && chassis.name !== "Masid" && (cooler.specs.radiator === 240 || !/Forge|205M|Neo M2|Timber M/.test(chassis.name));
      assert.equal(
        check({
          ...demo,
          motherboards: catalog.motherboards[3],
          coolers: cooler,
          cases: chassis,
        }).ok,
        expected,
        chassis.name,
      );
    }
  });
}
test("liquid cooling requires verified radiator and case data", () => {
  const liquid = catalog.coolers.find((c) => c.specs.radiator);
  assert(
    !check({
      ...demo,
      coolers: { ...liquid, specs: { ...liquid.specs, radiator: null } },
    }).ok,
  );
  assert(
    !check({
      ...demo,
      coolers: liquid,
      cases: {
        ...demo.cases,
        specs: { ...demo.cases.specs, topRadiators: [] },
      },
    }).ok,
  );
});
test("AIO socket still matters", () => {
  const msi = catalog.coolers.find((c) => c.brand === "MSI");
  assert(
    check({
      cpus: catalog.cpus.find((p) => p.specs.socket === "AM4"),
      coolers: { ...msi, specs: { ...msi.specs, sockets: ["AM5"] } },
    }).errors.some((e) => e.includes("AM4")),
  );
});
