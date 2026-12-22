import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Box3 } from "three";
import { catalog, showroom } from "../src/catalog.ts";
import { check } from "../src/check.ts";
import models from "../src/three/models.json" with { type: "json" };
test("showroom parts pass compatibility", () => assert(check(showroom).ok));
test("all SKU references resolve to readable meshes with finite bounds", async () => {
  const seen = new Set(),
    loader = new GLTFLoader();
  for (const p of Object.values(catalog).flat()) {
    const asset = models[p.model];
    assert(asset, p.name);
    if (seen.has(asset.file)) continue;
    const bytes = await readFile("public" + asset.file);
    const { scene } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
    const bounds = new Box3().setFromObject(scene);
    assert(
      !bounds.isEmpty() &&
        [...bounds.min.toArray(), ...bounds.max.toArray()].every(
          Number.isFinite,
        ),
      p.id,
    );
    seen.add(asset.file);
  }
});
test("case envelopes cover all seven chassis families", () => {
  const sizes = new Set(catalog.cases.map((p) => models[p.model].mm.join("x")));
  assert.equal(sizes.size, 7);
});
