import {test} from "node:test";
import assert from "node:assert/strict";
import {catalog, hasGraphics} from "../src/catalog.ts";
import {balance} from "../src/balance.ts";
test("Integrated and discrete CPU variants remain distinct",()=>{
  for(const [model,expected] of [["Ryzen 5 5500GT",true],["Ryzen 5 5500",false],["Ryzen 5 7500F",false],["Core i5-12400F",false],["Core i5-12400",true],["Core Ultra 5 245KF",false],["Ryzen 7 9700X",true]])
    assert.equal(hasGraphics(catalog.cpus.find(p=>p.name===model)),expected,model);
});
test("Bottleneck advice responds to workload and resolution",()=>{
  const cpus=catalog.cpus.find(p=>p.name==="Ryzen 5 5600");
  const gpus=catalog.gpus.find(p=>p.name.includes("RTX 5070 "));
  assert(balance({cpus,gpus},"1080p").cpuRisk);
  assert(!balance({cpus,gpus},"4K").cpuRisk);
  assert(!balance({cpus,gpus},"1080p","Office & school").cpuRisk);
  assert(balance({cpus:catalog.cpus[0]}).reasons.some(s=>s.includes("Integrated")));
});
