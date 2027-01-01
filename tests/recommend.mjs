import {factoryFans} from "../src/factoryFans.ts";
import {includedCooler} from "../src/includedCoolers.ts";
import {profiles} from "../src/profiles.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { recommend, defaults, workloads, requirements, minimumQuote, stretchOptions, upgradePotential, spendingPlan } from "../src/recommend.ts";
import { benchmark } from "../src/benchmarks.ts";
import { check } from "../src/check.ts";
import { keys, catalog } from "../src/catalog.ts";
for (const use of Object.keys(workloads))
  test("Automatic build · " + use, () => {
    const { results, overall } = recommend({ ...defaults, use });
    assert.equal(results.filter(r=>r.title===overall.title).length,1);
    const pick=results[overall.valueRank-1];
    assert.equal(pick.title,overall.title);
    assert.equal(pick.combined,overall.combined);
    assert.equal(pick.performance,overall.performance);
    assert.ok(overall.tradeoff.length);
    assert.equal(results.length, 10);
    assert.equal(
      new Set(results.map((r) => keys.map((k) => r.pc[k]?.id).join())).size,
      10,
    );
    const pairs = results.map(({pc})=>[pc.cpus.name,benchmark(pc.gpus)?.model ?? pc.gpus?.name,pc.gpus?.specs.GB].join("/"));
    assert.ok(new Set(pairs).size >= 5);
    assert.equal(new Set(results.map(({pc},i)=>[pairs[i],pc.ram.specs.GB*pc.ram.specs.sticks,
      pc.storage.specs.capacity,pc.coolers.specs.type].join("/"))).size,10);
    for (const { pc, why, differences, title } of results) {
      assert.equal(Boolean(differences),title !== "Balanced");
      const floor = requirements({...defaults,use});
      assert.ok(pc.cpus.specs.cores >= floor.cores);
      assert.ok(pc.ram.specs.sticks * pc.ram.specs.GB >= floor.ram);
      const capacity = pc.storage.specs.capacity;
      assert.ok(parseFloat(capacity)*(capacity.includes("TB")?1000:1) >= floor.storage);
      assert.ok((pc.gpus?.specs.GB ?? 0) >= floor.vram);
      const r = check(pc);
      assert.ok(why.cpus.includes(pc.cpus.specs.cores+" cores"));
      assert.ok(why.motherboards.includes("DDR"+pc.ram.specs.DDR));
      assert.ok(why.ram.includes(pc.ram.specs.GB*pc.ram.specs.sticks+" GB"));
      assert.ok(why.storage.includes(capacity));
      assert.ok(why.cases.includes(pc.motherboards.specs.format));
      assert.ok(why.coolers.includes(r.plan.notes.coolers));
      assert.ok(why.fans.includes(r.plan.notes.fans));
      assert.ok(why.psus.includes(r.recommended+" W"));
      assert.ok(why.gpus.includes(pc.gpus ? pc.gpus.specs.GB+" GB VRAM" : "motherboard"));
      for (const reason of Object.values(why)) assert.doesNotMatch(reason,/undefined|NaN|null/);
      assert(
        r.ok &&
          r.total <= defaults.budget &&
          pc.psus.specs.output >= r.recommended,
      );
      for (const k of Object.keys(pc)) {
        assert(why[k]);
        if (k === "coolers" && pc[k].price === 0)
          assert.equal(pc[k], includedCooler(pc.cpus));
        else if (k === "fans" && pc[k].price === 0) assert.equal(pc[k],factoryFans(pc.cases));
        else assert(catalog[k].includes(pc[k]));
      }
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
  assert.ok(exact.length < 10);
  assert(exact.length && exact.every(x=>x.report.total===minimum));
  assert.equal(new Set(exact.map(x=>JSON.stringify(x.pc))).size,exact.length);
  assert.equal(recommend({...defaults,gpu:"Integrated",render:"Ray tracing"}).results.length,0);
});

test("Flexible cooling offers an affordable AIO without replacing the value pick", () => {
  for (const budget of [100000, 150000, 250000]) {
    const {results} = recommend({...defaults,budget});
    const liquid = results.find(r=>r.pc.coolers.specs.type==="Liquid AIO");
    assert.ok(liquid && liquid.pc.cpus.specs.cores>=6);
    assert.ok(results.some(r=>r.pc.coolers.specs.type==="Air"));
    assert.ok(results.every(r=>r.combined<=budget && check(r.pc).ok));
    assert.equal(new Set(results.map(r=>r.title)).size,results.length);
  }
});
test("Alternative parts honor filters, accessory costs and user priorities",()=>{
  for(const cooling of ["Air","Liquid AIO"]){
    const {results}=recommend({...defaults,budget:150000,cooling,cpu:"Intel",gpu:"NVIDIA",size:"Compact",peripherals:true});
    assert.equal(results.length,10);
    for(const {pc,combined} of results){
      assert.equal(pc.coolers.specs.type,cooling);
      assert.equal(pc.cpus.brand,"Intel");
      assert.ok(pc.gpus.name.includes("RTX") && !pc.cases.specs.formats.includes("ATX"));
      assert.ok(check(pc).ok && combined<=150000);
    }
  }
  const white=recommend({...defaults,finish:"White"}).results;
  assert.ok(white.some(r=>r.pc.cases.color==="White"));
  const preferred=recommend({...defaults,brand:"Samsung"}).results;
  assert.ok(preferred.some(r=>r.pc.storage.brand==="Samsung"));
});

test("Value ranking uses the chosen GPU reference and full package price", async () => {
  const { benchmark, resolutions } = await import("../src/benchmarks.ts");
  for (const [resolution, render, peripherals] of [
    ["1440p", "Raster", false], ["4K", "Ray tracing", true],
  ]) {
    const {results, useFps, leader} = recommend({...defaults, gpu:"NVIDIA", resolution, render, peripherals});
    assert.ok(useFps && results.length === 10);
    results.forEach((r, i) => {
      const fps = benchmark(r.pc.gpus)[render === "Raster" ? "raster" : "rt"][resolutions.indexOf(resolution)];
      const total = r.report.total + r.extras.reduce((sum,p)=>sum+p.price,0);
      assert.equal(r.performance, fps);
      assert.equal(leader.model,"RTX 5090");
      assert.equal(leader.fps,render==="Raster"?167.3:64.1);
      assert.equal(r.performanceScore,100*fps/leader.fps);
      assert.equal(r.factors.length,0);
      assert.equal(r.perThousand, fps * 1000 / total);
      assert.equal(r.valueRank,i+1);
      assert.ok(i === 0 || results[i-1].perThousand >= r.perThousand);
    });
  }
});

test("Unbenchmarked builds use comparable workload estimates within each shortlist", () => {
  for (const use of ["Gaming", "Programming", "Office & school"]) {
    const {results,useFps} = recommend({...defaults,use,gpu:"Integrated"});
    assert.ok(!useFps && results.length > 1);
    results.forEach((r,i) => {
      assert.equal(r.performanceScore,r.performance);
      assert.equal(r.factors.length,5);
      assert.equal(r.factors.find(f=>f.label==="GPU tier").actual,0);
      assert.ok(r.performance > 0 && r.performance <= 100);
      assert.equal(r.perThousand,r.performance * 1000 / r.combined);
      assert.ok(!i || r.perThousand <= results[i-1].perThousand);
    });
  }
});

test("CPU and GPU targets respond to workload, resolution and explicit graphics",()=>{
  const plan = settings => spendingPlan({...defaults,...settings});
  assert.ok(plan({resolution:"1080p"}).gpu < plan({resolution:"4K"}).gpu);
  assert.ok(plan({render:"Ray tracing"}).gpu > plan({}).gpu);
  assert.ok(plan({use:"Video editing"}).cpu > plan({use:"3D rendering"}).cpu);
  assert.ok(plan({use:"3D rendering"}).cpu > plan({use:"AI & ML"}).cpu);
  assert.equal(plan({use:"Programming"}).gpu,0);
  assert.equal(plan({gpu:"Integrated"}).gpu,0);
  assert.ok(plan({use:"Office & school",gpu:"NVIDIA"}).gpu>0);
});
test("Shortlists shift CPU spend and show the actual two-part split",()=>{
  const average = use => {
    const {results}=recommend({...defaults,use,peripherals:true});
    assert.equal(results.length,10);
    for(const {pc,cpuShare,combined} of results){
      assert.equal(cpuShare, Math.round(100*pc.cpus.price/(pc.cpus.price+(pc.gpus?.price??0))));
      assert.ok(combined<=defaults.budget);
    }
    return results.reduce((sum,r)=>sum+r.cpuShare,0)/results.length;
  };
  assert.ok(average("Video editing") > average("AI & ML"));
  assert.equal(average("Programming"),100);
});

test("Workload minimum budgets and graphics conflicts",()=>{
  for(const use of Object.keys(workloads)){
    const q={...defaults,use,budget:1,peripherals:true};
    const {minimum}=recommend(q);
    assert.ok(Number.isFinite(minimum));
    assert.equal(recommend({...q,budget:minimum-1}).results.length,0);
    assert.ok(recommend({...q,budget:minimum}).results.length);
    if(["Video editing","3D rendering","Streaming","AI & ML"].includes(use)){
      const blocked=recommend({...q,budget:250000,gpu:"Integrated"});
      assert.equal(blocked.results.length,0);
      assert.equal(blocked.minimum,Infinity);
    }
  }
});

test("Budget guidance quotes checked alternatives without changing the request",()=>{
  for(const input of [
    {use:"AI & ML",budget:35000},
    {gpu:"Integrated",render:"Ray tracing"},
    {budget:10000,peripherals:true},
  ]){
    const q=Object.freeze({...defaults,...input});
    const {results,options,reserve}=recommend(q);
    assert.equal(results.length,0);
    assert.ok(options.length);
    assert.equal(reserve>0,q.peripherals);
    for(const option of options){
      const changed={...q,...option.changes};
      const result=recommend({...changed,budget:option.price});
      assert.equal(result.minimum,option.price);
      assert.ok(result.results.some(r=>r.combined===option.price));
    }
    if(q.budget===10000) assert.ok(options.every(o=>o.price>q.budget));
    else assert.ok(options.some(o=>o.price<=q.budget));
  }
});

test("Gaming guidance uses the selected render mode and excludes unknown FPS",async()=>{
  const {benchmark}=await import("../src/benchmarks.ts");
  const {balance}=await import("../src/balance.ts");
  const {results,target}=recommend({...defaults,resolution:"4K",render:"Ray tracing"});
  assert.ok(results.length);
  assert.equal(target,results.filter(r=>benchmark(r.pc.gpus)?.rt[2]>=60).length);
  for(const {pc} of results)
    assert.equal(balance(pc,"4K","Gaming","Ray tracing").reasons.some(r=>r.includes("60 FPS")),benchmark(pc.gpus)?.rt[2]<60);
  assert.equal(recommend({...defaults,gpu:"Integrated"}).target,0);
  assert.equal(recommend({...defaults,use:"Programming"}).target,undefined);
});

test("Best Overall explains the price or performance compromise and handles sparse results",()=>{
  const {overall,results,minimum}=recommend(defaults);
  assert.equal(results[overall.valueRank - 1].title, overall.title);
  const cheapest=results.reduce((a,b)=>a.combined<b.combined?a:b);
  assert.ok(overall.tradeoff.includes(cheapest.title));
  assert.ok(overall.tradeoff.includes((overall.combined-cheapest.combined).toLocaleString("en-US")));
  const office=recommend({...defaults,use:"Office & school"});
  const peak=Math.max(...office.results.map(r=>r.performance));
  if (peak > office.overall.performance)
    assert.ok(office.overall.tradeoff.includes((peak-office.overall.performance).toFixed(1)));
  else {
    const winner=office.results[office.overall.valueRank-1];
    assert(!winner.pc.gpus);
    assert.equal(winner.combined,Math.min(...office.results.map(r=>r.combined)));
    assert.match(office.overall.tradeoff,/Integrated graphics share system memory/);
  }
  assert.equal(recommend({...defaults,budget:minimum-1}).overall,undefined);
  const tight=recommend({...defaults,budget:minimum});
  assert.equal(tight.overall.combined,minimum);
  assert.ok(tight.overall.tradeoff);
});

test("Regeneration preserves exact part IDs through seed and upgrade passes",()=>{
  const q={...defaults,peripherals:true,budget:150000};
  const {pc,report}=recommend(q).results.find(r=>r.pc.coolers.specs.type==="Liquid AIO");
  const all=Object.fromEntries(keys.map(k=>[k,pc[k].id]));
  for(const group of [...keys.map(k=>[k]),["cpus","gpus","coolers"],keys]){
    const locks=Object.freeze(Object.fromEntries(group.map(k=>[k,all[k]])));
    const {results}=recommend({...q,locks});
    assert.ok(results.length>0);
    if(group.length===keys.length) assert.equal(results.length,1);
    if(group.length===1) assert.ok(results.length>1);
    for(const r of results){
      assert.ok(check(r.pc).ok && r.combined<=q.budget);
      for(const k of group) assert.equal(r.pc[k]?.id,locks[k]);
    }
  }
  const {minimum,reserve}=recommend({...q,locks:all,budget:1});
  assert.equal(minimum,report.total+reserve);
  assert.equal(recommend({...q,locks:all,budget:minimum-1}).results.length,0);
  assert.equal(recommend({...q,locks:all,budget:minimum}).results.length,1);
  for(const changes of [{gpu:"Integrated"},{cooling:"Air"},{locks:{fans:"unavailable"}}]){
    const blocked=recommend({...q,locks:all,...changes});
    assert.equal(blocked.results.length,0);
    assert.equal(blocked.minimum,Infinity);
  }
});

test("Upgrade potential respects RAM limits, PSU reserve and supported CPU swaps",()=>{
  // The value leader can already have the highest core count on its platform.
  // Use a known six-core starting point with an eight-core upgrade path.
  const cpu=catalog.cpus.find(p=>p.name==="Ryzen 5 5600");
  const {pc,upgrade,report}=recommend({...defaults,locks:{cpus:cpu.id}}).results[0];
  const board=pc.motherboards.specs;
  const installed=pc.ram.specs.sticks*pc.ram.specs.GB;
  const rate=(slots,maxGB,margin,cores=pc.cpus.specs.cores)=>upgradePotential({
    ...pc,
    motherboards:{...pc.motherboards,specs:{...board,slots,maxGB}},
    psus:{...pc.psus,specs:{...pc.psus.specs,output:report.recommended+margin}},
    cpus:{...pc.cpus,specs:{...pc.cpus.specs,cores}},
  });
  assert.deepEqual(upgrade,upgradePotential(pc));
  const used=pc.ram.specs.sticks;
  assert.equal(rate(used,installed+32,0,999).score,0);
  assert.equal(rate(used+2,installed,0).memoryPoints,0);
  assert.equal(rate(used+1,installed+32,75).memoryPoints,15);
  assert.equal(rate(used+2,installed+32,75).powerPoints,15);
  assert.equal(rate(used+2,installed+32,300).powerPoints,30);
  assert.equal(rate(used+2,installed+32,300).memoryPoints,30);
  assert.equal(rate(used,installed,300,999).paths,0);
  assert.ok(rate(used,installed,300).paths>0);
  for(const {pc,upgrade:u} of recommend({...defaults,use:"Programming",gpu:"Integrated"}).results){
    assert.ok(u.families.every(f=>pc.motherboards.specs.families.includes(f)));
    assert.equal(u.score,u.memoryPoints+u.powerPoints+u.platformPoints);
    assert.ok(u.score>=0 && u.score<=100);
  }
});

test("Stretch previews keep the package and charge only the budget shortfall",()=>{
  let seen=0;
  for (const budget of [40000,60000,80000,100000]){
    const q={...defaults,budget};
    const {results,overall,stretch}=recommend(q);
    const winner=results[overall.valueRank-1];
    assert.equal(stretch.limit,Math.min(5000,budget/10));
    for (const o of stretch.options){
      seen++;
      assert.ok(o.extra>0 && o.extra<=stretch.limit);
      assert.equal(o.total,budget+o.extra);
      assert.equal(o.total,overall.combined+o.delta);
      assert.deepEqual(keys.filter(k=>winner.pc[k]?.id!==o.next[k]?.id),[o.key]);
      const report=check(o.next);
      assert.ok(report.ok && o.next.psus.specs.output>=report.recommended);
      assert.equal(report.total,o.total);
      assert.ok(!stretchOptions({...q,locks:{[o.key]:winner.pc[o.key].id}},winner.pc,winner.combined)
        .options.some(x=>x.key===o.key));
      const withDesk=stretchOptions({...q,peripherals:true,budget:budget+4000},winner.pc,winner.combined+4000);
      const same=withDesk.options.find(x=>x.key===o.key);
      assert.equal(same.total,o.total+4000);
      assert.equal(same.extra,o.extra);
    }
    assert.equal(stretchOptions({...q,locks:Object.fromEntries(keys.map(k=>[k,winner.pc[k]?.id]))},winner.pc,winner.combined).options.length,0);
  }
  assert.ok(seen>0);
  assert.equal(recommend({...defaults,budget:1}).stretch,undefined);
});

test("Priorities change the overall pick while keeping value ranks and constraints",()=>{
  for(const priority of ["Performance","Looks","Efficiency","Price"]){
    const q={...defaults,priority,peripherals:true,budget:120000,finish:"White",lighting:"RGB"};
    const {results,overall,minimum}=recommend(q);
    const pick=results.find(r=>r.priorityRank===1);
    assert.equal(pick.title,overall.title);
    assert.equal(new Set(results.map(r=>r.priorityRank)).size,results.length);
    if(priority==="Price") assert.equal(pick.combined,minimum);
    if(priority==="Looks") assert.equal(pick.pc.cases.color,"White");
    for(const [i,r] of results.entries()){
      assert.equal(r.valueRank,i+1);
      assert.ok(r.combined<=q.budget && check(r.pc).ok);
      assert.ok(r.appearance>=0 && r.appearance<=100);
      assert.equal(r.perWatt,r.performance/r.report.watts);
      if(priority==="Efficiency") assert.ok(pick.perWatt>=r.perWatt);
      if(priority==="Looks") assert.ok(pick.appearance>=r.appearance);
      if(priority==="Performance") assert.ok(pick.performance>=r.performance);
    }
    const locked=recommend({...q,locks:{cpus:pick.pc.cpus.id}});
    assert.ok(locked.results.length && locked.results.every(r=>r.pc.cpus.id===pick.pc.cpus.id));
  }
});

test("Named presets apply hardware floors, targets and conflicts to every suggestion",()=>{
  for(const p of profiles){
    const q={...defaults,use:p.use,profile:p.name,budget:150000};
    const {results}=recommend(q);
    assert.ok(results.length,p.name);
    assert.equal(new URL(p.source).protocol,"https:");
    for(const {pc,combined,why} of results){
      assert.ok(pc.cpus.specs.cores>=p.floor.cores);
      assert.ok((pc.gpus?.specs.GB??0)>=p.floor.vram);
      assert.ok(pc.ram.specs.sticks*pc.ram.specs.GB>=p.floor.ram);
      assert.ok(why.ram.includes(p.weights[4]+" GB target"));
      assert.ok(why.storage.includes(p.weights[5]+" GB target"));
      assert.ok(combined<=q.budget && check(pc).ok);
    }
    if(p.floor.vram) assert.equal(recommend({...q,gpu:"Integrated"}).results.length,0);
  }
  assert.equal(spendingPlan({...defaults,use:"Programming",profile:"Android Studio + Emulator"}).integrated,false);
  assert.deepEqual(requirements({...defaults,profile:"Android Studio + Emulator"}),requirements(defaults));
});

test("Live minimum agrees with generated prices regardless of budget",()=>{
  for(const input of [{},{profile:"Cyberpunk 2077",peripherals:true},{use:"Programming",cpu:"Intel"},{use:"AI & ML",gpu:"Integrated"}]){
    const q={...defaults,...input,budget:1};
    const price=minimumQuote(q);
    assert.equal(price.total,price.tower+price.accessories);
    assert.equal(price.total,recommend(q).minimum);
    if(Number.isFinite(price.total)) assert.ok(recommend({...q,budget:price.total}).results.some(r=>r.combined===price.total));
  }
});

test("Affordable AM5 CPUs keep distinct graphics requirements",()=>{
  for(const [name,integrated] of [["Ryzen 5 7400",true],["Ryzen 5 8400F",false]]){
    const cpu=catalog.cpus.find(p=>p.name===name);
    assert.ok(cpu.price<9000 && cpu.specs.cores===6);
    const q={...defaults,locks:{cpus:cpu.id},use:"Programming"};
    const igpu=recommend({...q,gpu:"Integrated"});
    assert.equal(igpu.results.length>0,integrated);
    const dedicated=recommend({...q,gpu:"NVIDIA"});
    assert.ok(dedicated.results.length);
    for(const {pc} of [...igpu.results,...dedicated.results]){
      assert.equal(pc.cpus.id,cpu.id);
      assert.equal(pc.motherboards.specs.socket,"AM5");
      assert.ok(check(pc).ok);
      assert.ok(pc.gpus || integrated);
    }
  }
});

test("Entry NVIDIA cards respect workload, VRAM, brand and exact budget",()=>{
  for(const [use,model] of [["Office & school","GT 1030"],["Gaming","RTX 3050"]]){
    const q={...defaults,use,gpu:"NVIDIA"};
    const budget=minimumQuote(q).total;
    const {results}=recommend({...q,budget});
    assert.ok(results.length);
    for(const r of results){
      assert.ok(r.pc.gpus.name.startsWith(model));
      assert.equal(r.combined,budget);
      assert.ok(check(r.pc).ok);
      assert.equal(benchmark(r.pc.gpus),undefined);
      const locks={gpus:r.pc.gpus.id};
      assert.equal(minimumQuote({...q,locks,gpu:"AMD"}).total,Infinity);
      assert.equal(minimumQuote({...defaults,locks,render:"Ray tracing"}).total,Infinity);
    }
  }
});
