import test from "node:test";
import assert from "node:assert/strict";
import {availableCatalog as catalog,keys} from "../src/catalog.ts";
import {fields,matchesTechnical,optionsFor} from "../src/technicalFilters.ts";
import {includedCooler} from "../src/includedCoolers.ts";

const filter=(key,filters)=>catalog[key].filter(p=>matchesTechnical(p,key,filters));
test("each technical filter offers catalog values and clears without hiding parts",()=>{
  for(const key of keys){
    assert.deepEqual(filter(key,{}),catalog[key]);
    assert.ok(fields[key].length>=2);
    for(const f of fields[key]){
      const options=optionsFor(catalog[key],f);
      assert.ok(options.length);
      for(const {value} of options) assert.ok(filter(key,{[f.id]:value}).length);
    }
  }
});
test("numeric minimums and maximums combine and exclude unknown dimensions",()=>{
  const cards=filter("gpus",{GB:"8",length:"303"});
  assert.ok(cards.length);
  assert.deepEqual(cards,catalog.gpus.filter(p=>p.specs.GB>=8 && p.specs.length<=303));
  assert.deepEqual(filter("psus",{depthMM:"140"}),catalog.psus.filter(p=>p.specs.depthMM>0 && p.specs.depthMM<=140));
  assert.deepEqual(filter("cpus",{bundle:"Confirmed included"}),catalog.cpus.filter(includedCooler));
});
test("kit capacity counts all sticks and storage thresholds compare GB with TB",()=>{
  assert.deepEqual(filter("ram",{kitGB:"32"}),catalog.ram.filter(p=>p.specs.GB*p.specs.sticks===32));
  assert.deepEqual(filter("storage",{driveGB:"1000"}),catalog.storage.filter(p=>p.specs.capacity.endsWith("TB")));
});
test("socket and case support filters check individual entries in arrays",()=>{
  assert.deepEqual(filter("coolers",{sockets:"AM5",radiator:"240"}),catalog.coolers.filter(p=>p.specs.sockets.includes("AM5") && p.specs.radiator===240));
  assert.deepEqual(filter("cases",{formats:"ATX",topRadiators:"360"}),catalog.cases.filter(p=>p.specs.formats.includes("ATX") && p.specs.topRadiators.includes(360)));
});
