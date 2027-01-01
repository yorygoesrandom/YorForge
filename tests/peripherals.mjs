import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {defaults, accessoryBundles, minimumQuote, recommend} from "../src/recommend.ts";
import desk from "../src/data/desk.json" with {type:"json"};

test("every accessory has a unique listing, local photo and reachable bundle",()=>{
  const reachable=new Set();
  for(const separateInputs of [true,false]) {
    for(const Headset of ["",...desk.filter(p=>p.type==="Headset").map(p=>p.name)]) {
      const bundles=accessoryBundles({...defaults,peripherals:true,separateInputs,accessories:{Headset}});
      for(const {items} of bundles){
        assert.equal(items.length,2+Number(separateInputs)+Number(!!Headset));
        assert(items.filter(p=>p.includesHeadset||p.type==="Headset").length<=1);
        items.forEach(p=>reachable.add(p.source));
      }
    }
  }
  assert.equal(reachable.size,desk.length);
  for(const p of desk){
    assert(existsSync("public"+p.image));
    assert(p.image.includes(new URL(p.source).searchParams.get("variant")));
  }
});

test("selected peripherals reserve their exact cost before tower selection",()=>{
  const accessories={Monitor:"MSI MAG 275QF E20",Keyboard:"Logitech K120",Mouse:"Logitech G304 Lightspeed",Headset:"Logitech H111"};
  const q={...defaults,peripherals:true,separateInputs:true,accessories};
  const price=11540+445+1610+445;
  const quote=minimumQuote(q);
  assert.equal(quote.accessories,price);
  assert.equal(quote.tower,minimumQuote(defaults).tower);
  assert.equal(recommend({...q,budget:quote.total-1}).results.length,0);
  const {results}=recommend(q);
  assert(results.length);
  for(const r of results){
    assert.deepEqual(r.extras.map(p=>p.name),Object.values(accessories));
    assert.equal(r.combined,r.report.total+price);
    assert(r.combined<=q.budget);
  }
  assert.equal(minimumQuote({...q,peripherals:false}).accessories,0);
});
