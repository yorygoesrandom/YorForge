import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {catalog} from "../src/catalog.ts";
import {bundledCoolers,includedCooler,syncIncluded} from "../src/includedCoolers.ts";
import {defaults,recommend,minimumQuote} from "../src/recommend.ts";
import {check} from "../src/check.ts";
import {encodeParts,decodeParts} from "../src/buildSession.ts";
import {withPick} from "../src/drives.ts";
import models from "../src/three/models.json" with {type:"json"};

const cpu=name=>catalog.cpus.find(p=>p.name===name);
const cpus=cpu("Ryzen 5 5600GT");
const coolers=includedCooler(cpus);

test("only a named included cooler on the exact CPU listing is free",()=>{
  assert.equal(bundledCoolers.length,6);
  for(const c of catalog.cpus){
    const part=includedCooler(c);
    if(!part){assert(!c.specs.stockCooler.startsWith("Includes "));continue}
    assert.equal(part.price,0);
    assert.equal(part.source,c.source);
    assert(existsSync("public"+part.image));
    assert(existsSync("public"+models[part.model].file));
    assert.deepEqual(check({cpus:c,coolers:part}).errors,[]);
    assert.deepEqual(decodeParts(encodeParts({cpus:c,coolers:part})),{cpus:c,coolers:part});
  }
  assert(check({cpus:cpu("Ryzen 5 5500GT"),coolers}).errors.length);
  const cases={...catalog.cases[0],specs:{...catalog.cases[0].specs,coolerMM:40}};
  assert(check({cpus,coolers,cases}).errors.some(e=>e.includes("clearance")));
});

test("CPU swaps replace or remove bundled coolers, retaining aftermarket choices",()=>{
  const b={cpus,coolers};
  assert.equal(withPick(b,"cpus",cpu("Ryzen 7 7700")).coolers.model,"included-prism");
  assert(!withPick(b,"cpus",cpu("Ryzen 5 5500")).coolers);
  assert(!syncIncluded({coolers}).coolers);
  assert.equal(withPick({cpus,coolers:catalog.coolers[0]},"cpus",cpu("Ryzen 5 5500")).coolers,catalog.coolers[0]);
});

test("quotes, cooler locks and liquid preferences respect the CPU bundle",()=>{
  const q={...defaults,locks:{cpus:cpus.id},cooling:"Included"};
  const min=minimumQuote(q).total;
  const {results}=recommend({...q,budget:min});
  assert(results.length);
  assert(results.every(r=>r.pc.coolers===coolers && r.combined===min));
  const paid=catalog.coolers[0];
  const pc=results[0].pc;
  assert.equal(check({...pc,coolers:paid}).total,min+paid.price);
  assert.equal(minimumQuote({...q,cooling:"Air",locks:{...q.locks,coolers:paid.id}}).total,min+paid.price);
  assert.equal(minimumQuote({...q,locks:{cpus:cpu("Ryzen 5 5500").id}}).total,Infinity);
  assert.equal(minimumQuote({...q,cooling:"Liquid AIO",locks:{coolers:coolers.id}}).total,Infinity);
  assert(recommend({...q,cooling:"Liquid AIO"}).results[0].pc.coolers.specs.radiator);
});
