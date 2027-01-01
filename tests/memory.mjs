import test from "node:test";
import assert from "node:assert/strict";
import {catalog} from "../src/catalog.ts";
import {memoryGB,packMemory,resolveMemory,cpuMemory} from "../src/memory.ts";
import {check} from "../src/check.ts";
import {defaults,recommend} from "../src/recommend.ts";
import {encodeParts,decodeParts} from "../src/buildSession.ts";

const [large,small]=catalog.ram;
const d4=catalog.ram.find(k=>k.specs.DDR===4);
const cpu=name=>catalog.cpus.find(p=>p.name===name);
const motherboards=catalog.motherboards[0];
test("multiple kits preserve order, totals, distinct capacities and duplicate IDs",()=>{
  const ram=packMemory([large,small]);
  assert.equal(memoryGB(ram),96);
  assert.equal(ram.specs.sticks,4);
  assert.deepEqual(decodeParts(encodeParts({ram})).ram,ram);
  assert.equal(check({ram}).total,large.price+small.price);
  assert.equal(ram.watts,large.watts+small.watts);
  assert.deepEqual(resolveMemory(large.id+"~"+large.id).kits,[large,large]);
  assert(!resolveMemory(large.id+"~unknown"));
  assert(!resolveMemory(Array(5).fill(large.id).join("~")));
});
test("slot, CPU and DDR constraints are independent",()=>{
  const ram=packMemory([large,large]);
  const cpus=cpu("Ryzen 7 7700");
  assert(catalog.cpus.every(p=>cpuMemory(p)>0));
  assert.deepEqual(check({cpus,motherboards,ram}).errors,[]);
  assert(check({ram}).warnings.some(w=>w.includes("stability")));
  assert(check({cpus,ram:packMemory([large,large,large])}).errors.some(e=>e.includes("128 GB")));
  assert(check({ram,motherboards:catalog.motherboards.find(m=>m.specs.slots===2)}).errors.some(e=>e.includes("slots")));
  assert(check({ram:packMemory([large,d4])}).errors.some(e=>e.includes("mix DDR")));
  assert(check({cpus,ram:d4}).errors.length);
});
test("locked kits survive Auto Builder and need enough slots",()=>{
  const ram=packMemory([small,small]);
  const q={...defaults,budget:250000,locks:{ram:ram.id}};
  const {results}=recommend(q);
  assert(results.length);
  assert(results.every(r=>r.pc.ram.id===ram.id && r.pc.motherboards.specs.slots===4));
  assert.equal(recommend({...q,size:"Mini-ITX"}).results.length,0);
});