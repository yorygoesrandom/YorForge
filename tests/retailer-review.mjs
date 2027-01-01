import test from "node:test";
import assert from "node:assert/strict";
import { collect, endpoint, prepare, report } from "../scripts/retailer-review.mjs";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import snapshot from "../src/data/retailers.json" with { type:"json" };

const url = "https://dynaquestpc.com/products/test?variant=";
const base = {checked:"2025-01-01",listings:[1,2].map(id=>[{url:url+id,price:100,available:true}])};
const variants = [{id:2,price:10000,available:true},{id:1,price:7550,available:false}];
const load = async ()=>({handle:"test",variants});

test("only supported storefront variant URLs are requested",()=>{
  for (const row of snapshot.listings.flat()) assert(endpoint(row.url).endsWith(".js"));
  for (const bad of ["http://dynaquestpc.com/products/test?variant=1","https://example.org/products/test?variant=1",url,url+"1&foo=1"])
    assert.throws(()=>endpoint(bad));
});

test("checks a product once, matches exact IDs and flags large changes",async()=>{
  let calls=0;
  const proposal=await collect(base,async()=>{calls++;return load()},0);
  assert.equal(calls,1);
  const next=prepare(base,proposal);
  assert.equal(next.listings[0][0].price,75.5);
  assert.equal(next.listings[0][0].available,false);
  assert.deepEqual(next.listings[1],base.listings[1]);
  assert.match(report(base,proposal),/20% or more/);
  assert.equal(base.listings[0][0].price,100);
});

test("network errors, missing variants, bad stock and price data block updates",async()=>{
  for(const get of [async()=>{throw Error("offline")},...[
    {handle:"different",variants},{handle:"test",variants:[]},
    ...[{price:0},{price:null},{available:"false"}].map(change=>({handle:"test",variants:[variants[0],{...variants[1],...change}]}))
  ].map(p=>async()=>p)]){
    const review=await collect(base,get,0);
    assert.throws(()=>prepare(base,review),/Incomplete/);
    assert.match(report(base,review),/Blocked/);
  }
});

test("rejects outdated checks, changed catalogs and substituted URLs",async()=>{
  const p=await collect(base,load,0);
  assert.throws(()=>prepare(base,p,p.time+86400001),/Expired/);
  assert.throws(()=>prepare({...base,checked:"2025-01-02"},p),/Catalog changed/);
  p.updates.reverse();
  assert.throws(()=>prepare(base,p),/mismatch/);
});

test("only the reviewed proposal can replace a local test snapshot",async()=>{
  const cwd=await mkdtemp(resolve("review-test-"));
  try {
    const run=(...args)=>spawnSync(process.execPath,[resolve("scripts/retailer-review.mjs"),...args],{cwd,encoding:"utf8"});
    await mkdir(cwd+"/src/data",{recursive:true});
    await mkdir(cwd+"/retailer-review.local");
    const file=cwd+"/src/data/retailers.json";
    const proposal=cwd+"/retailer-review.local/proposal.json";
    const p=await collect(base,load,0);
    await writeFile(file,JSON.stringify(base));
    await writeFile(proposal,JSON.stringify(p));
    const code=run("review").stdout.match(/apply -- ([a-f0-9]+)/)[1];
    assert.equal(run("apply").status,1);
    await writeFile(proposal,JSON.stringify({...p,updates:p.updates.map(r=>({...r,price:42}))}));
    assert.equal(run("apply",code).status,1);
    assert.deepEqual(JSON.parse(await readFile(file)),base);
    await writeFile(proposal,JSON.stringify(p));
    assert.equal(run("apply",code).status,0);
    assert.deepEqual(JSON.parse(await readFile(file)),prepare(base,p));
    assert.equal(run("apply",code).status,1);
  } finally {
    await rm(cwd,{recursive:true,force:true});
  }
});
