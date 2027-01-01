import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalog, keys, colorVariants } from "../src/catalog.ts";
import models from "../src/three/models.json" with { type: "json" };

test("finish switches use independent photos, listings and colored models", () => {
  for (const key of keys) for (const part of catalog[key]) {
    for (const other of colorVariants(key, part)) {
      if (part.id === other.id) continue;
      assert.notEqual(other.color, part.color);
      assert.notEqual(other.source, part.source);
      assert.notEqual(models[other.model].file, models[part.model].file);
      assert(!readFileSync("public" + other.image).equals(readFileSync("public" + part.image)));
      assert(colorVariants(key, other).includes(part));
    }
  }
});

test("ICE pairs preserve wattage and single fans stay separate from packs", () => {
  for (const [key, prefix] of [["psus","P550SS"],["psus","P650SS"],["psus","MAG A850GL"],["coolers","MAG CoreLiquid A13"],["fans","TL-M12-S ARGB ×1"],["fans","TL-M12Q ARGB ×1"],["fans","TL-M12R-S Reverse"]]) {
    const part = catalog[key].find(p => p.name.startsWith(prefix));
    const pair = colorVariants(key, part);
    assert.deepEqual(pair.map(p=>p.color).sort(),["Black","White"]);
    assert.deepEqual(pair[0].specs, pair[1].specs);
  }
});
