import test from "node:test";
import assert from "node:assert/strict";
import {catalog} from "../src/catalog.ts";
import {factoryFans,syncFans} from "../src/factoryFans.ts";
import {check} from "../src/check.ts";
import {defaults,minimumQuote,recommend} from "../src/recommend.ts";
import {encodeParts,decodeParts} from "../src/buildSession.ts";

const box=name=>catalog.cases.find(c=>c.name===name);
const cases=box("MAG Forge 120A Airflow");
const fans=factoryFans(cases);

test("skip keeps factory airflow and charges no kit, even with roof radiator",()=>{
  const coolers=catalog.coolers.find(c=>c.specs.radiator===240);
  const b={cases,fans,coolers};
  const r=check(b);
  assert.equal(r.plan.fanCount,4);
  assert(!r.missing.includes("fans"));
  assert.equal(r.total,cases.price+coolers.price);
  assert.equal(decodeParts(encodeParts(b)).fans.id,fans.id);
  assert.equal(check({cases,fans}).plan.fanCount,6);
});

test("changing case rechecks intake and exhaust, retaining a separately purchased kit",()=>{
  for(const name of ["Masid","CH170 Digital","6500D Airflow","Lancool 205M Mesh","3200D RS"]){
    const c=box(name);
    assert(c);
    assert(!factoryFans(c));
    assert(check({cases:c,fans}).errors.length);
    assert(!syncFans({cases:c,fans}).fans);
    assert.equal(syncFans({cases:c,fans:catalog.fans[0]}).fans,catalog.fans[0]);
  }
  assert.equal(syncFans({cases:box("Sky Two"),fans}).fans,factoryFans(box("Sky Two")));
});

test("automatic builds respect factory-only, separate kit and locked case choices",()=>{
  const q={...defaults,caseFans:"Factory only"};
  const {results}=recommend(q);
  assert(results.length);
  for(const {pc} of results) assert.equal(pc.fans,factoryFans(pc.cases));
  assert.equal(minimumQuote({...q,locks:{cases:box("CH170 Digital").id}}).total,Infinity);
  const locks={cases:cases.id};
  assert.equal(minimumQuote({...q,locks}).total+Math.min(...catalog.fans.map(f=>f.price)),minimumQuote({...q,locks,caseFans:"Extra kit"}).total);
});