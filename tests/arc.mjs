import {test} from "node:test";
import assert from "node:assert/strict";
import {arcPreviews, catalog, availableCatalog, gpuFamily, showroom} from "../src/catalog.ts";
import {check} from "../src/check.ts";
import {benchmark} from "../src/benchmarks.ts";
import {recommend, minimumQuote, defaults} from "../src/recommend.ts";
import {encodeParts,decodeParts} from "../src/buildSession.ts";

test("Intel Arc preview cards keep retail identity, measurements and stock status",()=>{
  assert.equal(arcPreviews.length,4);
  for (const gpus of arcPreviews) {
    assert.equal(gpuFamily(gpus),"Intel Arc");
    assert(!availableCatalog.gpus.includes(gpus));
    assert.equal(decodeParts(encodeParts({gpus})).gpus.id,gpus.id);
    const report=check({...showroom,gpus});
    assert(report.ok);
    assert(report.warnings.some(w=>w.includes("Out of stock")));
    assert(report.plan.manual.some(t=>t.includes("Resizable BAR")));
    assert.equal(gpus.specs.pcie8Pin,gpus.name.includes("Steel Legend")?2:1);
    const ref=benchmark(gpus);
    assert.equal(ref.model,gpus.name.slice(0,8));
    assert.equal(ref.raster[1],gpus.specs.GB===12?50.7:44.3);
    assert.equal(benchmark({...gpus,specs:{...gpus.specs,GB:8}}),undefined);
  }
});
test("Arc distinguishes unsupported processors from reduced bandwidth",()=>{
  const gpus=arcPreviews[0];
  const report=name=>check({gpus,cpus:catalog.cpus.find(c=>c.name.endsWith(name))});
  for(const model of ["3200G","3400G"]) assert.match(report(model).errors.join(),/3000G/);
  assert.match(report("8500G").warnings.join(),/four PCIe lanes/);
});
test("Arc is opt-in and locked variants remain eligible at the exact minimum",()=>{
  const req={...defaults,gpu:"Intel Arc"};
  for(const card of arcPreviews){
    const q={...req,locks:{gpus:card.id}};
    const budget=minimumQuote(q).total;
    assert(Number.isFinite(budget));
    const {results}=recommend({...q,budget});
    assert(results.length);
    assert(results.every(r=>r.pc.gpus.id===card.id && r.combined===budget));
  }
  const picks=recommend(req).results;
  assert(picks.length && picks.every(r=>gpuFamily(r.pc.gpus)==="Intel Arc" && Number.isFinite(r.performance)));
  for(const gpu of ["Any","NVIDIA","AMD"]) {
    const options=recommend({...defaults,gpu}).results;
    assert(options.length && options.every(r=>!r.pc.gpus.previewOnly));
  }
});
