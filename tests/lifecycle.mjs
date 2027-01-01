import test from "node:test";
import assert from "node:assert/strict";
import {catalog, eligibleCatalog, colorVariants, availability, arcPreviews} from "../src/catalog.ts";
import records from "../src/data/manufacturer-status.json" with {type:"json"};
import desk from "../src/data/desk.json" with {type:"json"};
import {manufacturerStatus, accessoryId, isCurrentCandidate} from "../src/lifecycle.ts";
import {accessoryOptions} from "../src/recommend.ts";
import {packDrives} from "../src/drives.ts";
import {check} from "../src/check.ts";
import {encodeParts,decodeParts} from "../src/buildSession.ts";

test("each reviewed model has dated manufacturer evidence",()=>{
  const parts = [...Object.values(catalog).flat(),...desk.map(p=>({...p,id:accessoryId(p.source)}))];
  for(const [id,record] of Object.entries(records)){
    const p=parts.find(p=>p.id===id);
    assert.equal(p.name,record.model);
    assert.match(record.status,/^(Launched|Discontinued)$/);
    const url=new URL(record.source);
    assert.equal(url.protocol,"https:");
    if(p.brand==="Intel") assert.equal(url.hostname,"www.intel.com");
    assert.equal(new Date(record.checked).toISOString().slice(0,10),record.checked);
  }
});

test("an unavailable store listing alone never marks a model discontinued",()=>{
  const card=arcPreviews[0];
  assert(availability[card.id]);
  assert(isCurrentCandidate(card,{}));
  assert.equal(manufacturerStatus(card.id,{}),"Unverified");
  assert(!eligibleCatalog().gpus.includes(card));
});

test("confirmed discontinuations exclude new picks but preserve saved hardware and individual drive warnings",()=>{
  const cooler=catalog.coolers.find(p=>p.name==="MAG CoreLiquid A13 240" && p.color==="White");
  const black=catalog.coolers.find(p=>p.name===cooler.name && p.color==="Black");
  const [first,second]=catalog.storage;
  const mouse=desk.find(p=>p.type==="Mouse");
  const ids=[cooler.id,second.id,accessoryId(mouse.source)];
  const originals={...records};
  const saved=encodeParts({coolers:cooler,storage:packDrives([first,second])});
  try{
    for(const id of ids) records[id]={status:"Discontinued"};
    assert(!eligibleCatalog().coolers.includes(cooler));
    assert(eligibleCatalog().coolers.includes(black));
    assert(!colorVariants("coolers",black).includes(cooler));
    assert(!accessoryOptions("Mouse").includes(mouse));
    assert.equal(availability[cooler.id],undefined);
    const build=decodeParts(saved);
    assert.equal(build.coolers.id,cooler.id);
    const warnings=check(build).warnings.filter(w=>w.includes("Discontinued"));
    assert(warnings.some(w=>w.includes(second.name)));
    assert(warnings.some(w=>w.includes(cooler.name)));
    assert(!warnings.some(w=>w.includes(first.name)));
  } finally {
    for(const id of ids) delete records[id];
    Object.assign(records,originals);
  }
});
