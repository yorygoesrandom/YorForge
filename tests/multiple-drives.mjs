import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog, showroom } from "../src/catalog.ts";
import { storageRoom, driveSummary, packDrives, resolveStorage, withPick } from "../src/drives.ts";
import { encodeParts, decodeParts, change } from "../src/buildSession.ts";
import { check } from "../src/check.ts";
import { defaults, minimumQuote, recommend } from "../src/recommend.ts";

const nvme = catalog.storage[0];
const ssd = catalog.storage.find(d=>d.specs.interface==="SATA SSD");
const hdd = catalog.storage.find(d=>d.specs.interface==="SATA HDD");
const storage = packDrives([nvme,ssd,ssd,hdd]);
const pc = {...showroom,storage};

test("Mixed drives count repeated units in capacity, price and power",()=>{
  assert.deepEqual(check(pc).errors,[]);
  assert.equal(storage.specs.capacity,"3024GB");
  assert.equal(check(pc).total,check(showroom).total+ssd.price*2+hdd.price);
  assert.equal(check(pc).watts,check(showroom).watts+ssd.watts*2+hdd.watts);
  assert(!check(pc).warnings.some(w=>w.includes("system and opens")));
  const next = withPick(pc,"storage",hdd,1);
  assert.deepEqual(next.storage.drives,[nvme,hdd,ssd,hdd]);
  assert.equal(storage.drives[1],ssd);
});
test("Shared links, library IDs and undo preserve drive order and duplicates",()=>{
  assert.deepEqual(decodeParts(encodeParts(pc)),pc);
  assert.deepEqual(resolveStorage(storage.id),storage);
  assert.equal(packDrives([ssd]),ssd);
  assert.equal(packDrives([]),undefined);
  assert.equal(decodeParts(ssd.id+"."+ssd.id),null);
  assert.equal(decodeParts(ssd.id+"~invalid"),null);
  assert.equal(decodeParts(ssd.id+"~"+showroom.cpus.id),null);
  assert.equal(decodeParts(Array(11).fill(ssd.id).join("~")),null);
  const h = change({now:{pc:showroom,name:"a"},past:[],future:[]},{pc,name:"b"});
  assert.deepEqual(change(change(h,"undo"),"redo").now.pc,pc);
});
test("M.2 and SATA limits are independent and shared bays cannot be counted twice",()=>{
  const motherboards=catalog.motherboards.find(m=>m.name==="Prime A520M-K");
  const cases=catalog.cases.find(c=>c.name==="3200D RS");
  const fit=(...ds)=>check({motherboards,cases,storage:packDrives(ds)}).errors;
  assert.deepEqual(fit(nvme,ssd,ssd,hdd),[]);
  assert.deepEqual(fit(ssd,ssd,ssd),[]);
  assert.match(fit(ssd,ssd,ssd,hdd).join(),/case bays/);
  assert.match(fit(nvme,nvme).join(),/M.2/);
  assert.match(fit(ssd,ssd,ssd,ssd,hdd).join(),/SATA ports/);
});
test("Auto Builder quotes and locks a full drive set",()=>{
  const q={...defaults,use:"Office & school",gpu:"Integrated",locks:{storage:storage.id}};
  const budget=minimumQuote(q).total;
  assert(Number.isFinite(budget));
  const {results}=recommend({...q,budget});
  assert(results.length);
  for (const r of results) {
    assert.deepEqual(r.pc.storage,storage);
    assert.equal(check(r.pc).total,budget);
    assert(check(r.pc).ok);
  }
});

test("two SSDs and two hard drives share one build and preserve boot order",()=>{
  const list=[nvme,ssd,hdd,hdd];
  const build={...showroom,storage:packDrives(list)};
  assert.deepEqual(check(build).errors,[]);
  assert.deepEqual(decodeParts(encodeParts(build)).storage.drives,list);
  assert.match(driveSummary(list),/2 SSDs .*2 HDDs .*4,000 GB/);
  for(const [type,count] of Object.entries(storageRoom(build))){
    const drive=list.find(d=>d.specs.interface===type);
    const add=n=>check({...build,storage:packDrives([...list,...Array(n).fill(drive)])}).errors;
    assert.deepEqual(add(count),[]);
    assert(add(count+1).length);
  }
});
