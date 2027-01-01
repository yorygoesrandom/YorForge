import {withPick} from "../src/drives.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {catalog,showroom,arcPreviews} from "../src/catalog.ts";
import {cheaperParts,previewParts,suggestParts} from "../src/suggestions.ts";
import {check} from "../src/check.ts";
import {includedCooler} from "../src/includedCoolers.ts";

test("suggestions credit replacements and exclude incompatible CPUs and current choice",()=>{
  const preview=previewParts(showroom,"cpus");
  const [candidate]=suggestParts(catalog.cpus,preview,300000,showroom.cpus);
  const limit=check(showroom).total-showroom.cpus.price+candidate.price;
  const options=[candidate,showroom.cpus,catalog.cpus.find(c=>c.brand==="Intel")];
  assert.deepEqual(suggestParts(options,preview,limit,showroom.cpus),[candidate]);
  assert.deepEqual(suggestParts(options,preview,limit-1,showroom.cpus),[]);
  assert.deepEqual(suggestParts(options,preview,0),[]);
});

test("suggestions count extra drives and exclude unavailable graphics previews",()=>{
  const drive=showroom.storage;
  const next=previewParts(showroom,"storage",1);
  const limit=check(showroom).total+drive.price;
  assert.deepEqual(suggestParts([drive],next,limit-1),[]);
  assert.deepEqual(suggestParts([drive],next,limit),[drive]);
  assert.deepEqual(suggestParts(arcPreviews,previewParts({},"gpus"),300000),[]);
});

test("zero-cost bundles remain possible at the exact limit and choices are distinct",()=>{
  const cpus=catalog.cpus.find(c=>includedCooler(c));
  const cooler=includedCooler(cpus);
  const preview=previewParts({cpus},"coolers");
  assert.deepEqual(suggestParts([cooler,...catalog.coolers],preview,cpus.price),[cooler]);
  const picks=suggestParts(catalog.coolers,preview,300000);
  assert.equal(picks.length,3);
  assert.equal(new Set(picks.map(p=>p.brand+p.name)).size,3);
  assert(picks.every((p,i)=>!i||p.price>=picks[i-1].price));
});
test("cheaper alternatives save money without introducing new required parts",()=>{
  const cpus=catalog.cpus[0];
  const pc={cpus};
  const preview=previewParts(pc,"cpus");
  const options=cheaperParts(catalog.cpus,preview,pc,cpus);
  assert.ok(options.length);
  for(const p of options){
    assert.ok(p.price<cpus.price);
    assert.ok(!preview(p).missing.includes("gpus"));
  }
  assert.deepEqual(cheaperParts([cpus],preview,pc,cpus),[]);
});

test("drive savings apply only to the chosen slot",()=>{
  const sorted=[...catalog.storage].sort((a,b)=>b.price-a.price);
  const [first,second]=sorted;
  const pc=withPick({storage:first},"storage",second,1);
  const preview=previewParts(pc,"storage",1);
  const options=cheaperParts(sorted,preview,pc,second);
  assert.ok(options.length);
  for(const p of options) assert.equal(preview(p).total,first.price+p.price);
});
