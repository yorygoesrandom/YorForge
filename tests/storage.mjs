import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog, showroom } from "../src/catalog.ts";
import { check } from "../src/check.ts";
import { defaults, recommend, minimumQuote } from "../src/recommend.ts";
import { encodeParts, decodeParts } from "../src/buildSession.ts";

for (const kind of ["SATA SSD", "SATA HDD"]) {
  const drives = catalog.storage.filter(d => d.specs.interface === kind);
  test(kind + " drive fit, power, shared IDs and missing connectors", () => {
    assert(drives.length > 0);
    for (const storage of drives) {
      const pc = { ...showroom, storage };
      const report = check(pc);
      assert(report.ok, report.errors.join());
      assert.equal(report.watts, check(showroom).watts - showroom.storage.watts + storage.watts);
      assert.equal(decodeParts(encodeParts(pc)).storage.id, storage.id);
      assert.match(report.plan.notes.storage, /SATA/);
      assert.match(storage.specs.bay, kind === "SATA HDD" ? /^3.5/ : /^2.5/);
      const m = pc.motherboards, c = pc.cases;
      assert(!check({...pc, motherboards:{...m, specs:{...m.specs,sataPorts:0}}}).ok);
      assert(!check({...pc, cases:{...c, specs:{...c.specs,driveBays:c.specs.driveBays.filter(b=>b!==storage.specs.bay)}}}).ok);
    }
  });
  test(kind + " can be locked and appears by type in build explanations", () => {
    const q = {...defaults,use:"Office & school",gpu:"Integrated",locks:{storage:drives[0].id}};
    const {results} = recommend({...q,budget:minimumQuote(q).total});
    assert(results.length);
    for (const {pc,why} of results) {
      assert.equal(pc.storage.id,drives[0].id);
      assert(why.storage.includes(kind));
    }
  });
}
test("Unlocked system drives are SSDs and M.2 is independent of SATA", () => {
  const m = showroom.motherboards;
  assert(check({...showroom,motherboards:{...m,specs:{...m.specs,sataPorts:0}}}).ok);
  assert(recommend(defaults).results.every(r=>r.pc.storage.specs.interface!=="SATA HDD"));
});
