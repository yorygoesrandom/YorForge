import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog, demo, showroom, availableCatalog } from "../src/catalog.ts";
import { change, encodeParts, decodeParts } from "../src/buildSession.ts";
test("Links only accept unique catalog categories, including older parts", () => {
  for (const pc of [demo, showroom, {psus: catalog.psus[1]}, {fans: catalog.fans.at(-1)}])
    assert.deepEqual(decodeParts(encodeParts(pc)),pc);
  for (const value of ["", "bogus", "constructor", "a".repeat(900), catalog.cpus.slice(0,2).map(p=>p.id).join(".")])
    assert.equal(decodeParts(value),null);
  assert(!availableCatalog.psus.includes(catalog.psus[1]));
});
test("Undo and redo restore previous snapshots and discard a replaced branch", () => {
  const state = {now:{name:"A",pc:demo},past:[],future:[]};
  const edited = change(state,{name:"B",pc:showroom});
  const undo = change(edited,"undo");
  assert.equal(undo.now.name,"A");
  assert.deepEqual(change(undo,"redo"),edited);
  assert.equal(change(undo,{name:"C",pc:{}}).future.length,0);
});
