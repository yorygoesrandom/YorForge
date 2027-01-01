import test from "node:test";
import assert from "node:assert/strict";
import {catalog,showroom} from "../src/catalog.ts";
import {toggleOwned,owned,ownershipLabel} from "../src/ownership.ts";
import {packDrives,withPick} from "../src/drives.ts";
import {packMemory} from "../src/memory.ts";
import {encodeParts,decodeParts,change} from "../src/buildSession.ts";
import {check} from "../src/check.ts";
import {completeBuild} from "../src/recommend.ts";

test("owning a CPU only removes its cost and can be undone",()=>{
  const original=showroom.cpus;
  const pc={...showroom,cpus:toggleOwned(original)};
  assert.equal(check(pc).total,check(showroom).total-original.price);
  assert.equal(check(pc).watts,check(showroom).watts);
  assert.deepEqual(check(pc).errors,check(showroom).errors);
  assert.deepEqual(toggleOwned(pc.cpus),original);
  const history=change({past:[],future:[],now:{pc:showroom,name:"PC"}},{pc,name:"PC"});
  assert.equal(change(history,"undo").now.pc.cpus,original);
  assert.equal(owned(withPick(pc,"cpus",catalog.cpus[1]).cpus),false);
});

test("local saves distinguish identical units while shared links keep catalog prices",()=>{
  const d=catalog.storage[0],k=catalog.ram[0];
  const pc={storage:packDrives([toggleOwned(d),d]),ram:packMemory([k,toggleOwned(k)])};
  const local=encodeParts(pc,true);
  assert.deepEqual(decodeParts(local,true),pc);
  assert.equal(decodeParts(local),null);
  assert.equal(ownershipLabel(pc.storage),"1 of 2 owned");
  assert.equal(check(pc).total,d.price+k.price);
  assert.equal(check(decodeParts(encodeParts(pc))).total,2*(d.price+k.price));
});

test("auto completion preserves ownership and spends only on missing parts",()=>{
  const cpus=catalog.cpus[0];
  const total=completeBuild({cpus},0).total-cpus.price;
  const result=completeBuild({cpus:toggleOwned(cpus)},total);
  assert.equal(result.total,total);
  assert.ok(owned(result.pc.cpus));
});

test("purchase total deducts only owned units, including mixed packs and fully owned PCs",()=>{
  const drive=catalog.storage[0], kit=catalog.ram[0];
  const mixed={storage:packDrives([toggleOwned(drive),drive]),ram:packMemory([kit,toggleOwned(kit)])};
  const report=check(mixed);
  assert.equal(report.catalogTotal,2*(drive.price+kit.price));
  assert.equal(report.ownedValue,drive.price+kit.price);
  assert.equal(report.total,report.catalogTotal-report.ownedValue);
  const all=Object.fromEntries(Object.entries(showroom).map(([k,p])=>[k,toggleOwned(p)]));
  assert.equal(check(all).total,0);
  assert.equal(check(all).ownedValue,check(showroom).total);
  assert.equal(check(showroom).ownedValue,0);
});
