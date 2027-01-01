import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Box3, Raycaster, Vector3 } from "three";
import { catalog, showroom } from "../src/catalog.ts";
import { check } from "../src/check.ts";
import { sceneMM, rearY, roofZ, roofX, roofSpan, chassisProfiles } from "../src/chassis.ts";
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
    if (p.category === catalog.cases[0].category) {
      // Probe a patch rather than the hub or an individual grille wire.
      function checkVent(label, center, normal, axis, across, distance) {
        let clear = 0;
        for (let i = -8; i <= 8; i++) {
          for (let j = -8; j <= 8; j++) {
            const start = new Vector3(...center);
            // Stagger the samples to avoid lining up with the grille pitch.
            start[axis] += (i + j / 17) * 0.043;
            start[across] += (j - i / 17) * 0.043;
            const ray = new Raycaster(start, new Vector3(...normal), 0, distance);
            if (!ray.intersectObject(scene, true).length) clear++;
          }
        }
        assert(clear > 144, p.name + " blocked " + label + " (" + clear + "/289 clear)");
      }
      if (chassisProfiles[p.name].vertical) {
        checkVent("bottom", [-1.77,1.07,0.07], [1,0,0], "y","z",0.24);
        for (const x of [-0.75,0.50])
          checkVent("rear", [x,2.21,-0.16], [0,-1,0], "x","z",0.32);
      } else {
      const left = -(sceneMM(chassisProfiles[p.name])[0] / 100 - 0.46) / 2;
      checkVent("rear", [left - 0.2, rearY, 0.304], [1,0,0], "y", "z", 0.4);
      const profile = chassisProfiles[p.name];
      const span = roofSpan(profile);
      for (let i = 0; i < Math.round(span / 1.2); i++)
        checkVent("roof", [roofX(span) - span/2 + 0.6 + i*1.2, 2.5, roofZ], [0,-1,0], "x", "z", 0.45);
      for (const [dx, y] of [[2.7, 1.04], [0.65, 2.024]]) {
        const ray = new Raycaster(new Vector3(left + dx, y, -0.8), new Vector3(0,0,-1), 0, 0.155);
        assert.equal(ray.intersectObject(scene, true).length, 0, p.name + " cable pass-through");
      }
      if (p.name === "Sky Two") {
        for (const y of [1.412, 0.162])
          checkVent("side", [1.6, y, -1.3], [0,0,1], "x", "y", 0.6);
        checkVent("lower front", [2.6, -1.74, 0], [-1,0,0], "y", "z", 1.8);
        checkVent("shroud", [0.78, -1.5, 0.22], [0,1,0], "x", "z", 0.5);
      }
      }
    }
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
test("case envelopes cover all twelve chassis families", () => {
  const sizes = new Set(catalog.cases.map((p) => models[p.model].mm.join("x")));
  assert.equal(sizes.size, 12);
});
