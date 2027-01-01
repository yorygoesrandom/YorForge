import test from "node:test";
import assert from "node:assert/strict";
import {catalog} from "../src/catalog.ts";
import desk from "../src/data/desk.json" with {type:"json"};
import snapshot from "../src/data/retailers.json" with {type:"json"};
import {offersFor, rankOffers} from "../src/retailers.ts";

test("retailer groups resolve to a catalog item and unique store variants",()=>{
  const parts = [...Object.values(catalog).flat(),...desk];
  const seen = new Set();
  for(const group of snapshot.listings){
    assert(parts.some(p=>p.source===group[0].url));
    const rows = offersFor(group[0].url);
    assert(rows.length>=2);
    assert.equal(new Set(rows.map(o=>o.store)).size,rows.length);
    for(const row of rows){
      const url=new URL(row.url);
      assert(row.store && url.protocol==="https:" && url.pathname.startsWith("/products/"));
      assert(/^\d+$/.test(url.searchParams.get("variant")));
      assert(!seen.has(row.url));
      seen.add(row.url);
      assert(Number.isFinite(row.price)&&row.price>0);
      assert.equal(typeof row.available,"boolean");
    }
  }
  assert.equal(offersFor("unknown"),undefined);
});

test("stock takes priority and ties share the lowest price badge",()=>{
  const row={url:"https://pcx.com.ph/products/test",price:200,available:true};
  const unavailable={...row,price:100,available:false};
  assert.deepEqual(rankOffers([unavailable,row,row]).map(r=>r.lowest),[true,true,false]);
  assert(!rankOffers([unavailable,row]).some(r=>r.lowest));
  assert(!rankOffers([unavailable,unavailable]).some(r=>r.lowest));
});

test("white and black A13 offers use distinct variants",()=>{
  const pair=catalog.coolers.filter(p=>p.name==="MAG CoreLiquid A13 240");
  const links=pair.map(p=>offersFor(p.source).find(r=>r.store==="DataBlitz").url);
  assert.equal(new Set(links).size,2);
});
