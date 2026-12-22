import { test } from "node:test";
import assert from "node:assert/strict";
import { recommend, defaults, workloads } from "../src/recommend.ts";
import { check } from "../src/check.ts";
import { keys, catalog } from "../src/catalog.ts";
for (const use of Object.keys(workloads))
  test("Automatic build · " + use, () => {
    const { results } = recommend({ ...defaults, use });
    assert.equal(results.length, 10);
    assert.equal(
      new Set(results.map((r) => keys.map((k) => r.pc[k]?.id).join())).size,
      10,
    );
    for (const { pc, why } of results) {
      const r = check(pc);
      assert(
        r.ok &&
          r.total <= defaults.budget &&
          pc.psus.specs.output >= r.recommended,
      );
      for (const k of Object.keys(pc)) assert(why[k] && catalog[k].includes(pc[k]));
    }
  });
test("Honors hard constraints even at the budget boundary", () => {
  const q = {
    ...defaults,
    budget: 1,
    cpu: "Intel",
    gpu: "AMD",
    size: "Compact",
    cooling: "Liquid AIO",
  };
  const { results, minimum } = recommend(q);
  assert.equal(results.length, 0);
  assert(Number.isFinite(minimum));
  const match = recommend({ ...q, budget: minimum }).results;
  assert(match.length);
  for (const { pc, report } of match) {
    assert.equal(report.total, minimum);
    assert.equal(pc.cpus.brand, "Intel");
    assert(pc.gpus.name.includes("RX"));
    assert(!pc.cases.specs.formats.includes("ATX"));
    assert.equal(pc.coolers.specs.type, "Liquid AIO");
  }
});

test("Integrated PCs skip only the card and respect the accessory budget", () => {
  const q = {...defaults, budget: 30000, peripherals:true, gpu:"Integrated", use:"Office & school"};
  const {results,minimum} = recommend(q);
  assert.equal(results.length,10);
  assert.equal(recommend({...q,budget:minimum-1}).results.length,0);
  for(const r of results) {
    assert.equal(r.extras.length,2);
    assert(!r.pc.gpus && check(r.pc).ok);
    assert.equal(r.combined,r.report.total+r.extras.reduce((sum,p)=>sum+p.price,0));
    assert(r.combined<=q.budget);
  }
  const cpus=catalog.cpus.find(p=>p.name==="Ryzen 5 5500");
  assert(check({...results[0].pc,cpus}).missing.includes("gpus"));
  assert.equal(recommend({...q,gpu:"NVIDIA"}).results.length,0);
});

test("Budget results do not pad the minimum or use cards for basic office needs",()=>{
  const q={...defaults,use:"Office & school"};
  const {minimum,results}=recommend(q);
  assert(!results[0].pc.gpus);
  const exact=recommend({...q,budget:minimum}).results;
  assert(exact.length && exact.every(x=>x.report.total===minimum));
  assert.equal(new Set(exact.map(x=>JSON.stringify(x.pc))).size,exact.length);
  assert.equal(recommend({...defaults,gpu:"Integrated",render:"Ray tracing"}).results.length,0);
});
