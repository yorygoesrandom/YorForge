import { factoryFans, factoryOptions, isFactory } from "./factoryFans.ts";
import { includedCooler, bundledCoolers, isIncluded } from "./includedCoolers.ts";
import { gpuLimit, supplyFits } from "./hardware.ts";
import { cpuMemory, memoryGB, resolveMemory } from "./memory.ts";
import { resolveStorage } from "./drives.ts";
import { profiles } from "./profiles.ts";
import { accessoryId, isCurrentCandidate } from "./lifecycle.ts";
import desk from "./data/desk.json" with {type:"json"};
import { balance } from "./balance.ts";
import { benchmark, resolutions, referenceLeader } from "./benchmarks.ts";
import { availableCatalog as catalog, gpuFamily, arcPreviews, hasGraphics, keys, type Key, type Build, type Part } from "./catalog.ts";
import { check } from "./check.ts";

export const workloads = {
  Gaming: [10, 22, 5, 6, 16, 1000],
  Programming: [19, 2, 12, 8, 32, 1000],
  "Video editing": [15, 9, 13, 12, 32, 2000],
  "3D rendering": [14, 16, 14, 6, 32, 1000],
  Streaming: [15, 14, 9, 7, 32, 1000],
  "Office & school": [6, 0, 8, 6, 16, 500],
  "AI & ML": [7, 8, 24, 6, 32, 1000],
} as const;
// YorForge entry-level planning floors. Workload scoring targets can be higher.
const minimums = {
  Gaming:            { cores: 4, ram: 16, storage: 500, vram: 0 },
  Programming:       { cores: 4, ram: 16, storage: 500, vram: 0 },
  "Video editing":   { cores: 6, ram: 32, storage: 1000, vram: 8 },
  "3D rendering":    { cores: 6, ram: 32, storage: 500, vram: 8 },
  Streaming:         { cores: 6, ram: 16, storage: 500, vram: 6 },
  "Office & school": { cores: 2, ram: 8, storage: 250, vram: 0 },
  "AI & ML":         { cores: 4, ram: 32, storage: 500, vram: 12 },
} satisfies Record<keyof typeof workloads, Record<"cores"|"ram"|"storage"|"vram",number>>;

export function activeProfile(q: Preferences) {
  return profiles.find(p=>p.use===q.use && p.name===q.profile);
}

export function requirements(q: Preferences) {
  const floor = activeProfile(q)?.floor ?? minimums[q.use];
  return q.use === "Gaming" && q.render === "Ray tracing" ? {...floor, vram: 8} : floor;
}

export const priorities = {
  Balanced: "Weigh performance, value and workload fit together.",
  Performance: "Favor the highest reference FPS or estimated workload score.",
  Looks: "Match visible parts to your finish and lighting. Mixed follows the case color. Any lighting favors a consistent style.",
  Efficiency: "Maximize performance per estimated tower watt. Actual power use varies.",
  Price: "Choose the lowest qualifying total, including any selected accessories.",
};
export const defaults = {
  profile: "",
  priority: "Balanced" as keyof typeof priorities,
  locks: {} as Partial<Record<Key,string>>,
  budget: 100000,
  peripherals: false,
  separateInputs: false,
  accessories: {} as Partial<Record<AccessoryType, string>>,
  resolution: "1440p",
  render: "Raster",
  use: "Gaming" as keyof typeof workloads,
  cpu: "Any",
  gpu: "Any",
  cooling: "Any",
  caseFans: "Any",
  size: "Any",
  finish: "Mixed",
  lighting: "Any",
  brand: "Any",
};
export type Preferences = typeof defaults;
// Planning targets for the CPU + dedicated GPU subtotal only. These are
// preferences, not hardware requirements or measured performance figures.
export function spendingPlan(q: Preferences) {
  const integrated = q.gpu === "Integrated" ||
    (q.gpu === "Any" && !requirements(q).vram && (q.use === "Programming" || q.use === "Office & school"));
  const targets = {
    Gaming: (q.resolution === "1080p" ? 32 : q.resolution === "4K" ? 18 : 24)
      - (q.render === "Ray tracing" ? 4 : 0),
    Programming: 65,
    "Video editing": 45,
    "3D rendering": 30,
    Streaming: 35,
    "Office & school": 55,
    "AI & ML": 16,
  };
  const cpu = integrated ? 100 : targets[q.use] + (activeProfile(q)?.cpuOffset ?? 0);
  return { cpu, gpu: 100 - cpu, integrated };
}

import {wireless} from "./adapters.ts";
type PC = Omit<Required<Pick<Build,Key>>, "gpus"> & Pick<Build, "gpus">;
const tiers = {
  "B570": 0.9,
  "B580": 1.1,
  "1030": 0.1,
  "3050": 0.65,
  "5050": 1,
  "5060": 2,
  "5060 Ti": 3,
  "9060 XT": 3,
  "5070": 4,
  "9070 XT": 5,
  "5070 Ti": 5,
  "5080": 6,
  "5090": 7,
};
const size = (p: PC["storage"]) =>
  parseFloat(p.specs.capacity) * (p.specs.capacity.includes("TB") ? 1000 : 1);
const storageTier = (p: PC["storage"]) => Math.round(Math.log2(size(p)) * 4);
const memory = memoryGB;
const cheap = (a: Part, b: Part) => a.price - b.price;
export type AccessoryType = "Monitor" | "Keyboard + mouse" | "Keyboard" | "Mouse" | "Headset";
export function accessoryOptions(type: AccessoryType) {
  return desk.filter(p => p.type === type && isCurrentCandidate({id:accessoryId(p.source)})).sort((a,b) => a.price-b.price);
}

export function accessoryBundles(q: Preferences) {
  if (!q.peripherals) return [];
  const types: AccessoryType[] = q.separateInputs
    ? ["Monitor","Keyboard","Mouse"] : ["Monitor","Keyboard + mouse"];
  if (q.accessories.Headset) types.push("Headset");
  let sets: (typeof desk)[] = [[]];
  for (const type of types) {
    const selected = q.accessories[type];
    const choices = accessoryOptions(type).filter(p =>
      (!selected || p.name === selected) &&
      !(q.accessories.Headset && p.includesHeadset));
    sets = sets.flatMap(items => choices.map(p => [...items,p]));
  }
  return sets.map(items => ({items,price:items.reduce((sum,p)=>sum+p.price,0)}))
    .sort((a,b)=>a.price-b.price);
}

function findSeeds(request: Preferences, manual?: Build) {
  const bundles = accessoryBundles(request);
  const reserve = request.peripherals ? (bundles[0]?.price ?? Infinity) : 0;
  const q = {...request,budget:request.budget-reserve};
  const match = (choice: string, value: string) =>
    choice === "Any" || choice === value;

  // Restrict every candidate pool before checking compatibility or price.
  // A missing or unavailable locked ID must never fall back to another part.
  const pool = Object.fromEntries(keys.map(key=>[key,
    catalog[key].filter(p=>q.locks[key] === undefined || q.locks[key] === p.id)
  ])) as typeof catalog;
  // Historical Arc prices are opt-in, including when the user locks a preview.
  if (q.gpu === "Intel Arc" || arcPreviews.some(p => p.id === q.locks.gpus))
    pool.gpus = arcPreviews.filter(p => !q.locks.gpus || p.id === q.locks.gpus);
  if (q.locks.ram?.includes("~")) {
    const locked=resolveMemory(q.locks.ram);
    pool.ram=locked?.kits?.every(k=>catalog.ram.includes(k)) ? [locked] : [];
  }
  if (q.locks.storage?.includes("~")) {
    const locked = resolveStorage(q.locks.storage);
    pool.storage = locked ? [locked] : [];
  }
  // A manual build has no workload target. Keep exact items, including saved
  // bundles and historical listings, but only source new parts from the active pool.
  if (manual) {
    for (const key of keys)
      if (manual[key]) Object.assign(pool,{[key]:[manual[key]]});
  }
  const floor = requirements(q);
  const processors = pool.cpus.filter((p) => p.specs.cores >= floor.cores && match(q.cpu, p.brand));
  const cards = pool.gpus.filter((p) =>
    (!p.name.startsWith("GT 1030") || (["Office & school","Programming"].includes(q.use) && !floor.vram)) &&
    p.specs.GB >= floor.vram && match(q.gpu, gpuFamily(p)),
  );
  const cases = pool.cases.filter((p) =>
    q.size === "Mini-ITX" ? !!p.specs.maxPsuMM : match(q.size, p.specs.formats.includes("ATX") ? "ATX" : "Compact"),
  );
  const coolers = pool.coolers.filter((p) => match(q.cooling, p.specs.type));
  const ram = pool.ram.filter(p => memory(p) >= floor.ram).sort(cheap),
    storage = pool.storage.filter(p => !!manual?.storage || size(p) >= floor.storage && (p.specs.interface !== "SATA HDD" || q.locks.storage === p.id)).sort(cheap),
    fans = q.caseFans === "Factory only" ? [] : [...pool.fans].sort(cheap),
    power = [...pool.psus].sort(cheap);
  const base: PC[] = [];
  let minimum = Infinity;
  // Cache compatible board, memory and enclosure combinations shared by CPU families.
  type Platform = Pick<PC, "motherboards" | "ram" | "cases" | "coolers">;
  const cache = new Map<string, Platform[]>();
  for (const cpus of storage.length ? processors : []) {
    const c = cpus.specs;
    const bundled = includedCooler(cpus);
    const stock = bundled && ["Any","Air","Included"].includes(q.cooling) &&
      (!q.locks.coolers || q.locks.coolers === bundled.id) ? bundled : undefined;
    const cacheKey = c.family + (stock?.id ?? "");
    if (!cache.has(cacheKey)) {
      const platforms: Platform[] = [];
      for (const motherboards of pool.motherboards) {
        const m = motherboards.specs;
        if (m.socket !== c.socket || !m.families.includes(c.family)) continue;
        const kit = ram.find(
          (p) =>
            p.specs.DDR === m.DDR &&
            memory(p) <= Math.min(m.maxGB,cpuMemory(cpus) ?? Infinity) &&
            p.specs.sticks <= m.slots,
        );
        if (!kit) continue;
        for (const box of cases) {
          if (!box.specs.formats.includes(m.format)) continue;
          const cooler = (stock ? [stock,...coolers] : coolers)
            .filter(
              (p) =>
                p.specs.sockets.includes(c.socket) &&
                (p.specs.radiator
                  ? (box.specs.sideRadiators ?? box.specs.topRadiators).includes(p.specs.radiator)
                  : p.specs.height! <= box.specs.coolerMM),
            )
            .sort(cheap)[0];
          if (cooler)
            platforms.push({
              motherboards,
              ram: kit,
              cases: box,
              coolers: cooler,
            });
        }
      }
      cache.set(cacheKey, platforms);
    }
    const allowIntegrated = !q.locks.gpus && hasGraphics(cpus) && ["Any","Integrated"].includes(q.gpu) &&
      floor.vram === 0;
    for (const gpus of allowIntegrated ? [undefined,...cards] : cards) {
      let lowest = Infinity,
        seed: PC | undefined;
      for (const platform of cache.get(cacheKey)!) {
        if (gpus && platform.cases.specs.gpuMM < gpus.specs.length) continue;
        const stockFans = factoryFans(platform.cases);
        const fanChoice = stockFans && q.caseFans !== "Extra kit" &&
          (!q.locks.fans || q.locks.fans === stockFans.id) ? stockFans : fans[0];
        if (!fanChoice) continue;
        const parts = {
          ...platform,
          ...(manual ? wireless(manual) : {}),
          ...(manual?.desk ? {desk:manual.desk} : {}),
          cpus,
          ...(gpus ? {gpus} : {}),
          storage: storage[0],
          fans: fanChoice,
        };
        const watts = Object.values(parts).reduce((s, p) => s + p.watts, 0);
        const psus = power.find(
          (p) =>
            supplyFits(platform.cases.specs,p,gpus) &&
            p.specs.output >= Math.max(gpus?.specs.recommendedPSU ?? 0, watts * 1.25),
        );
        if (!psus) continue;
        const cost = Object.values(parts).reduce(
          (s, p) => s + p.price,
          psus.price,
        );
        if (cost < lowest && check({...parts,psus}).ok) {
          lowest = cost;
          seed = { ...parts, psus };
        }
      }
      if (seed) {
        minimum = Math.min(minimum, lowest);
        if (lowest <= q.budget) base.push(seed);
      }
    }
  }
  return {motherboards:pool.motherboards, q, bundles, reserve, base, minimum, ram, storage, fans, cases, coolers, power};
}

export function completeBuild(current:Build, limit:number) {
  const report=check(current);
  if(report.errors.length) return {error:report.errors[0]};
  if(report.ok) return {error:"All required parts are already selected."};
  const locks=Object.fromEntries(keys.filter(k=>current[k]).map(k=>[k,current[k]!.id]));
  const {base,minimum}=findSeeds({
    ...defaults,locks,use:"Office & school",budget:limit || Infinity,
    gpu:!current.gpus && hasGraphics(current.cpus) ? "Integrated" : "Any"
  },current);
  if(!Number.isFinite(minimum))
    return {error:"No compatible completion found with these parts and the recommended power headroom. Review compatibility or change a selection."};
  if(limit && minimum>limit)
    return {error:"The lowest compatible total found is ₱"+minimum.toLocaleString("en-PH")+
      ". Increase the budget by ₱"+(minimum-limit).toLocaleString("en-PH")+" or choose cheaper parts."};
  const candidates=base.map(pc=>({pc,report:check(pc)}))
    .sort((a,b)=>a.report.total-b.report.total || a.report.warnings.length-b.report.warnings.length);
  const best=candidates.find(({pc,report})=>report.ok && (!limit || report.total<=limit) &&
    keys.every(k=>!current[k] || current[k]?.id===pc[k]?.id));
  if(!best) return {error:"Could not preserve every selection. Your build is unchanged."};
  return {pc:best.pc,added:keys.filter(k=>!current[k] && best.pc[k]),total:best.report.total,
    extra:best.report.total-report.total,warnings:best.report.warnings};
}

export function minimumQuote(request: Preferences) {
  const {minimum,reserve}=findSeeds({...request,budget:0});
  return {tower:minimum,accessories:reserve,total:minimum+reserve};
}

type Option = { label: string; changes: Partial<Preferences>; price: number };
function alternatives(request: Preferences, minimum: number, reserve: number) {
  const options: Option[] = [];
  function offer(label: string, changes: Partial<Preferences>, price?: number) {
    if (price === undefined) {
      const found = findSeeds({...request,...changes});
      price = found.minimum + found.reserve;
    }
    if (price < minimum && Number.isFinite(price)) options.push({label,changes,price});
  }
  if (reserve) offer("Tower only", {peripherals:false}, minimum - reserve);
  if (request.use === "Gaming" && request.render === "Ray tracing")
    offer("Switch to Raster", {render:"Raster"});
  const filters = {gpu:"Any",cpu:"Any",size:"Any",cooling:"Any"};
  const active = (Object.keys(filters) as (keyof typeof filters)[]).filter(k=>request[k]!=="Any");
  for (const k of active) offer("Allow any " + ({gpu:"graphics",cpu:"processor",size:"case size",cooling:"cooling"}[k]),{[k]:"Any"});
  if (active.length > 1) offer("Allow any processor, graphics, case and cooling",filters);
  if (!options.some(o=>o.price <= request.budget) && request.use !== "Office & school") {
    if (!["Gaming","Programming"].includes(request.use))
      offer("Programming · unrestricted parts", {...filters,profile:"",use:"Programming"});
    offer("Office & school · unrestricted parts", {...filters,profile:"",use:"Office & school"});
  }
  return options.sort((a,b)=>Number(b.price<=request.budget)-Number(a.price<=request.budget));
}

// Planning score for a complete tower. Check actual catalog swaps instead
// of assigning points for socket age or assuming future CPU support.
export function upgradePotential(pc: PC) {
  const board = pc.motherboards.specs;
  const freeSlots = Math.max(0, board.slots - pc.ram.specs.sticks);
  const capacityLeft = Math.max(0, Math.min(board.maxGB,cpuMemory(pc.cpus) ?? Infinity) - memory(pc.ram));
  const memoryPoints = capacityLeft === 0 ? 0 : Math.min(30, freeSlots * 15);
  const margin = pc.psus.specs.output - check(pc).recommended;
  const powerPoints = Math.min(30, Math.max(0, Math.floor(margin / 5)));
  const candidates = catalog.cpus.filter(cpu => {
    if (cpu.specs.cores <= pc.cpus.specs.cores || cpu.specs.socket !== board.socket ||
        !board.families.includes(cpu.specs.family) || (!pc.gpus && !hasGraphics(cpu))) return false;
    const next = check({...pc,cpus:cpu});
    return next.ok && pc.psus.specs.output >= next.recommended;
  });
  const paths = new Set(candidates.map(cpu=>cpu.name)).size;
  const families = [...new Set(candidates.map(cpu=>cpu.specs.family))];
  const platformPoints = Math.min(40, paths * 20);
  const score = memoryPoints + powerPoints + platformPoints;
  return {score, label:score >= 70 ? "High" : score >= 40 ? "Moderate" : "Limited",
    freeSlots, capacityLeft, margin, paths, families, memoryPoints, powerPoints, platformPoints};
}

const cpuTasks = {
  Gaming: "game logic and background tasks",
  Programming: "parallel builds and development tools",
  "Video editing": "decoding and CPU-based exports",
  "3D rendering": "scene preparation and CPU rendering",
  Streaming: "running the game and streaming software together",
  "Office & school": "documents, calls and browser tabs",
  "AI & ML": "data loading and preprocessing",
};

function explainParts(pc: PC, q: Preferences, report: ReturnType<typeof check>): Record<Key,string> {
  const floor = requirements(q);
  const [, , , , ramTarget, storageTarget] = activeProfile(q)?.weights ?? workloads[q.use];
  const cpu = pc.cpus.specs, board = pc.motherboards.specs;
  const ram = pc.ram.specs, gpu = pc.gpus, cooler = pc.coolers.specs;
  const spare = board.slots - ram.sticks;
  const headroom = pc.psus.specs.output - report.recommended;
  const ref = benchmark(gpu)?.[q.render === "Raster" ? "raster" : "rt"][resolutions.findIndex(r=>r===q.resolution)];
  const capacity = (actual:number,target:number) => actual < target
    ? "Meets the minimum but falls " + (target-actual) + " GB short of the " + target + " GB target."
    : actual === target ? "Meets the " + target + " GB target." :
      "Provides " + (actual-target) + " GB beyond the " + target + " GB target.";
  const why: Record<Key,string> = {
    cpus: cpu.cores + " cores for " + cpuTasks[q.use] + ". " + q.use + " requires at least " + floor.cores + " cores here." +
      (!gpu ? " Built-in graphics avoid a separate card purchase." : ""),
    gpus: gpu?.name.startsWith("GT 1030") ? "Low-power display card for desktop work. No ray tracing or gaming FPS estimate." : !gpu ? "The CPU handles display output at no extra cost. Connect the monitor to the motherboard." +
      (q.use === "Gaming" ? " Suited to light games only." : "") :
      (q.use === "Gaming" && ref !== undefined ?
        ref + " reference FPS at " + q.resolution + " Ultra (" + q.render + ") contributes to its gaming rank. " :
        q.use === "Gaming" ? "No matching FPS benchmark, so the ranking uses GPU tier and memory. " :
        q.gpu !== "Any" ? "Matches your " + q.gpu + " graphics choice. " : "Provides dedicated graphics for " + q.use.toLowerCase() + ". ") +
      (gpuFamily(gpu) === "Intel Arc" ? "Planning only. Verify Resizable BAR and application support. " : "") +
      gpu.specs.GB + " GB VRAM" + (floor.vram ? " meets the " + floor.vram + " GB minimum." : " provides dedicated space for textures and other graphics data."),
    motherboards: "Supports this CPU family on socket " + cpu.socket + " and DDR" + ram.DDR + " memory. " +
      (spare ? spare + " of " + board.slots + " memory slots remain free." : "All memory slots are occupied, so adding RAM requires replacing modules."),
    ram: memory(pc.ram) + " GB across " + ram.sticks + (ram.sticks === 1 ? " module" : " modules") +
      " for active applications. " + capacity(memory(pc.ram),ramTarget),
    storage: pc.storage.specs.capacity + " " + pc.storage.specs.interface + " for " + (q.use === "Gaming" ? "games and updates" : q.use === "Video editing" ? "footage and project files" : "applications and local files") +
      ". " + capacity(size(pc.storage),storageTarget),
    cases: "Fits the " + board.format + " board" + (gpu ? " with " +
      Number((gpuLimit(pc.cases.specs,pc.psus)-gpu.specs.length).toFixed(1)) + " mm to spare along the GPU length" : " and the selected cooling layout") + "." +
      (q.finish === pc.cases.color ? " Matches your " + q.finish.toLowerCase() + " finish." : ""),
    coolers: isIncluded(pc.coolers) ? "Included with this CPU at no extra cost for stock settings. " + report.plan.notes.coolers : "Mounts on " + cpu.socket + (cooler.type === "Air" ? " without needing radiator space. " :
      pc.cases.specs.sideRadiators ? " and fits the side radiator mount. " : " and fits the case's top radiator mount. ") + report.plan.notes.coolers +
      (q.cooling !== "Any" ? ". Matches your cooling choice." : ""),
    psus: pc.psus.specs.output + " W " + (headroom ? "leaves " + headroom + " W above" : "matches") +
      " the " + report.recommended + " W recommendation for this configuration.",
    fans: isFactory(pc.fans) ? "No extra fan kit needed. " + report.plan.notes.fans : "Fits the case's airflow layout alongside the CPU cooler. " + report.plan.notes.fans + " · " + (pc.fans.specs.lighting === "None" ? "No fan lighting." : pc.fans.specs.lighting + " lighting."),
  };
  for (const key of keys) {
    const part = pc[key];
    if (part && ["coolers","fans","ram"].includes(key) && q.lighting !== "Any") {
      const lit = /RGB/i.test(part.name) || ("lighting" in part.specs && part.specs.lighting === "ARGB");
      if (lit === (q.lighting === "RGB")) why[key] += " Matches your " + q.lighting + " lighting preference.";
    }
    if (part && part.brand === q.brand) why[key] += " Matches your preferred brand, " + q.brand + ".";
  }
  return why;
}

// Quote one change at a time so each gain has a reproducible cost.
export function stretchOptions(q: Preferences, pc: PC, combined: number) {
  const limit = Math.min(5000, Math.floor(q.budget / 10));
  const baseline = check(pc);
  const options: {key:Key; next:PC; total:number; extra:number; delta:number; gain:string}[] = [];
  const column = resolutions.findIndex(r=>r===q.resolution);
  const fps = (p:PC)=>benchmark(p.gpus)?.[q.render==="Raster"?"raster":"rt"][column];
  for (const key of ["ram","storage","cpus","gpus"] as const) {
    const old = pc[key];
    if (!old || q.locks[key]) continue;
    const candidates = [];
    for (const part of catalog[key]) {
      const total = combined + part.price - old.price;
      if (total > q.budget + limit) continue;
      const next = {...pc,[key]:part};
      let before:number, after:number, unit:string;
      if (key==="ram") {
        before=memory(pc.ram); after=memory(next.ram); unit="GB RAM";
      } else if (key==="storage") {
        if (next.storage.specs.interface === "SATA HDD") continue;
        before=size(pc.storage); after=size(next.storage); unit="GB SSD";
      } else if (key==="cpus") {
        if (q.cpu!=="Any" && part.brand!==q.cpu) continue;
        before=pc.cpus.specs.cores; after=next.cpus.specs.cores; unit="CPU cores";
      } else {
        if (q.gpu!=="Any" && gpuFamily(part)!==q.gpu) continue;
        if (next.gpus!.specs.GB<pc.gpus!.specs.GB) continue;
        if (q.use==="Gaming") {
          before=fps(pc)??0; after=fps(next)??0;
          if (!before || after<before*1.1) continue;
          unit="reference FPS at "+q.resolution+" Ultra · "+q.render;
        } else {
          const current = workloadFactors(pc,q);
          const proposed = workloadFactors(next,q);
          if (proposed.some((factor,i)=>factor.actual<current[i].actual)) continue;
          before=pc.gpus!.specs.GB; after=next.gpus!.specs.GB; unit="GB VRAM";
        }
      }
      if (after<=before || (key==="storage" && after<before*1.5)) continue;
      const report=check(next);
      if (!report.ok || next.psus.specs.output<report.recommended ||
        report.warnings.some(w=>!baseline.warnings.includes(w))) continue;
      candidates.push({key,next,total,extra:total-q.budget,delta:total-combined,
        gain:before+" → "+after+" "+unit,after});
    }
    // A gain already affordable with this tower does not justify raising the limit.
    const affordable=Math.max(0,...candidates.filter(c=>c.extra<=0).map(c=>c.after));
    const pick=candidates.filter(c=>c.extra>0 && c.after>affordable)
      .sort((a,b)=>a.total-b.total || b.after-a.after)[0];
    if (pick) options.push(pick);
  }
  return {limit,options:options.sort((a,b)=>a.extra-b.extra)};
}

function appearance(pc: PC,q: Preferences) {
  const finish = q.finish==="Mixed" ? pc.cases.color : q.finish;
  const visible = [pc.cases,pc.cases,pc.motherboards,pc.coolers,pc.ram,pc.fans,...(pc.gpus?[pc.gpus]:[])];
  const matching=visible.filter(p=>p.color===finish).length;
  const lit = [pc.ram,pc.coolers,pc.fans].filter(p=>/RGB/i.test(p.name) ||
    ("lighting" in p.specs && p.specs.lighting==="ARGB")).length;
  const lighting=q.lighting==="Any"?Math.max(lit,3-lit):q.lighting==="RGB"?lit:3-lit;
  return Math.round(70*matching/visible.length + 30*lighting/3);
}

export function recommend(request: Preferences) {
  if (activeProfile(request)?.name==="VALORANT" && request.render!=="Raster") request={...request,render:"Raster"};
  const {motherboards,q,bundles,reserve,base,minimum,ram,storage,fans,cases,coolers,power} = findSeeds(request);
  const plan = spendingPlan(q);
  const [
    cpuWeight,
    gpuWeight,
    vramWeight,
    diskWeight,
    ramTarget,
    storageTarget,
  ] = activeProfile(q)?.weights ?? workloads[q.use];
  const results: {
    title: string;
    extras: typeof desk;
    combined: number;
    pc: PC;
    report: ReturnType<typeof check>;
    why: Record<Key, string>;
  }[] = [];
  // Treat different board partners, finishes and accessory bundles as the same build.
  const pair = (p: PC) => [p.cpus.name, benchmark(p.gpus)?.model ?? p.gpus?.name, p.gpus?.specs.GB].join("/");
  const profile = (p: PC) => [pair(p), memory(p.ram), storageTier(p.storage), p.coolers.specs.type].join("/");
  const used = new Set<string>();
  const candidates = new Map<string,PC>();
  for (const [index, title] of [
    q.priority==="Price" ? "Lowest price" : "Balanced", "Budget pick", "Premium", ...Array.from({length:7},(_,i)=>"Alternative "+(i+1)),
  ].entries()) {
    const premium = index === 2;
    const penalty = q.priority==="Price" ? 0.002 : q.priority==="Performance" ? 0.00005 : index === 1 ? 0.00145 : premium ? 0.00009 : 0.00035;
    const score = new Map<string, number>();
    // Include explicitly selected preview GPUs and composite storage lock IDs.
    const scoring = { ...catalog, ram, fans:[...catalog.fans,...factoryOptions], coolers:[...catalog.coolers,...bundledCoolers], gpus: [...catalog.gpus, ...arcPreviews], storage };
    for (const key of keys)
      for (const p of scoring[key]) {
        let points =
          (q.brand === p.brand ? 8 : 0) +
          (p.color === q.finish ? (key === "cases" ? 16 : 4) : 0);
        if (["coolers", "ram", "fans"].includes(key) && q.lighting !== "Any") {
          const lit =
            /RGB/i.test(p.name) ||
            ("lighting" in p.specs && p.specs.lighting === "ARGB");
          if (lit === (q.lighting === "RGB")) points += 4;
        }
        if(q.priority==="Efficiency") points-=p.watts*0.12;
        if(q.priority==="Looks" && p.color===q.finish) points+=10;
        const s = p.specs;
        if ("cores" in s)
          points +=
            cpuWeight *
              Math.log2(
                Math.min(
                  s.cores,
                  q.use === "Office & school" ? 6 : q.use === "Gaming" ? 8 : 16,
                ) / 4,
              ) +
            (q.use === "Gaming" && p.name.includes("X3D") ? 9 : 0);
        if ("minimumPSU" in s) {
          const tier = p.name.startsWith("RTX 3050") && s.GB===6 ? 0.45 :
            tiers[
              p.name.match(/B5[78]0|\d{4}(?: Ti| XT)?/)?.[0] as keyof typeof tiers
            ] ?? 1;
          const fps = benchmark(p as PC["gpus"])?.[
            q.render === "Raster" ? "raster" : "rt"
          ][resolutions.findIndex((r) => r === q.resolution)];
          const graphics =
            q.use === "Gaming" && fps
              ? 2.5 * Math.log2(fps / 45)
              : q.use==="Gaming" && p.name.startsWith("RTX 3050") ? -2.5 : (tier - 1) * 0.63;
          points += gpuWeight * graphics + vramWeight * Math.log2(s.GB / 8);
        }
        if ("sticks" in s)
          points +=
            (q.use === "Gaming" ? 10 : 14) *
              Math.log2(
                Math.min(memory(p as PC["ram"]), ramTarget * (premium ? 2 : 1)) / 8,
              ) +
            (s.sticks === 2 ? 3 : 0);
        if ("capacity" in s)
          points +=
            diskWeight *
            Math.log2(
              Math.min(
                size(p as PC["storage"]),
                premium ? 2000 : storageTarget,
              ) / 250,
            );
        if ("slots" in s)
          points +=
            (s.slots === 4 ? 2 : 0) + (s.DDR === 5 ? (premium ? 7 : 2) : 0);
        if ("count" in s) points += s.count === 3 ? (premium ? 3 : 1) : 0;
        if ("sockets" in s) points += premium ? s.fans : 0;
        if ("output" in s)
          points += premium ? Math.min(s.output, 1000) / 110 : 0;
        score.set(p.id, points - penalty * p.price);
      }
    if (index !== 1)
      for (const p of [...ram, ...storage]) {
        const ratio =
          "capacity" in p.specs
            ? size(p as PC["storage"]) / storageTarget
            : memory(p as PC["ram"]) / ramTarget;
        score.set(
          p.id,
          score.get(p.id)! + Math.min(1, ratio) * (premium ? 24 : 18),
        );
      }
    const value = (p: Part) => score.get(p.id)!;
    const scores = new Map<PC,number>();
    const rank = (pc: PC) => {
      const saved = scores.get(pc);
      if (saved !== undefined) return saved;
      let points = Object.values(pc).reduce((s,p)=>s+value(p),0);
      if(q.priority==="Looks") points+=appearance(pc,q)*0.65;
      const cpu = pc.cpus;
      if (pc.gpus) {
        const cpuShare = 100 * cpu.price / (cpu.price + pc.gpus.price);
        // Ignore small deviations caused by discrete catalog prices. Bound the
        // penalty so rare combinations remain eligible at tight budgets.
        const deviation = Math.max(0, Math.abs(cpuShare - plan.cpu) - 5);
        points -= Math.min(18, deviation * 0.8);
      }
      if (!pc.gpus) {
        if (q.use === "Office & school" || q.use === "Programming") points += 24;
        else points -= q.use === "Gaming" ? 120 : 45;
        if (q.use !== "Office & school") points += /8700G/.test(cpu.name) ? 16 : /8500G|5700G/.test(cpu.name) ? 12 : /GT$|3400G/.test(cpu.name) ? 8 : /3200G/.test(cpu.name) ? 5 : 0;
      }
      if (cpu.specs.family === "Ryzen 3000G") points -= 7;
      if (q.use === "Gaming") {
        // Avoid trading a six-core CPU for accessories on dedicated builds.
        if (pc.gpus && cpu.specs.cores < 6) points -= 14;
        if (balance(pc,q.resolution,q.use).cpuRisk) points -= q.resolution === "1080p" ? 18 : 10;
        if (cpu.specs.socket === "AM5") points += 5;
        if (cpu.name === "Ryzen 5 5500") points -= 4;
        if (pc.gpus && cpu.name.includes("X3D") && (benchmark(pc.gpus)?.raster[1] ?? 0) < 80) points -= 11;
        if (pc.gpus && size(pc.storage) < 500) points -= 5;
      }
      if (memory(pc.ram)<16 && q.use !== "Office & school") points -= 17;
      scores.set(pc,points);
      return points;
    };
    const choices = {
      ...catalog,
      motherboards,
      ram,
      storage,
      fans,
      cases,
      coolers,
      psus: power,
    };
    const pool: PC[] = [];
    // Refine the highest ranked seeds using the full fit checker after each substitution.
    // Never let one platform's starting memory capacity crowd out cheaper
    // CPU/GPU pairs before they have had a chance to upgrade their RAM.
    const seeds = new Set<PC>();
    if (index < 3) {
      const ordered = [...base].sort((a,b)=>rank(b)-rank(a));
      const groups = new Set<string>();
      for (const p of ordered) {
        const group = [p.cpus.specs.socket, benchmark(p.gpus)?.model, p.cpus.specs.cores].join("/");
        if (!groups.has(group) || seeds.size < 50) seeds.add(p);
        groups.add(group);
      }
    }
    for (const seed of seeds) {
      let pc = seed;
      for (const k of [
        "ram",
        "storage",
        "cases",
        "motherboards",
        "coolers",
        "fans",
        "psus",
      ] as const) {
        const options = choices[k]
          .filter((p) => value(p) > value(pc[k]))
          .sort((a, b) => value(b) - value(a));
        for (const p of options) {
          const next = { ...pc, [k]: p };
          const r = check(next);
          if (
            r.ok &&
            r.total <= q.budget &&
            next.psus.specs.output >= r.recommended
          ) {
            pc = next;
            break;
          }
        }
      }
      pool.push(pc, seed);
      const remaining = q.budget - check(pc).total;
      if (base.length < 15)
        for (const key of ["fans", "storage", "psus", "cases","ram","coolers","motherboards"] as const) {
          const options = choices[key].filter(
            (p) => p.id !== pc[key].id && p.price <= remaining + pc[key].price,
          );
          for (const alt of options.slice(0,12)) {
            const other = { ...pc, [key]: alt },
              v = check(other);
            if (
              v.ok &&
              v.total <= q.budget &&
              other.psus.specs.output >= v.recommended
            )
              pool.push(other);
          }
        }
    }
    const id = (pc: PC) => keys.map((k) => pc[k]?.id).join("/");
    if(index < 3) for(const p of pool) candidates.set(id(p),p);
    // Try complete, checked substitutions on strong builds, including builds
    // already shown. A cheaper seed should not eliminate an affordable AIO.
    if (index === 3) {
      const anchors = [...candidates.values()].sort((a,b) => rank(b)-rank(a));
      for (const pc of new Set([...anchors.slice(0, 36), ...base.slice(0, 15)])) {
        const spare = q.budget - check(pc).total;
        for (const key of ["cases", "coolers", "fans", "ram", "storage", "motherboards", "psus"] as const) {
          const variants = choices[key].filter(p => p.id !== pc[key].id &&
            p.price <= spare + pc[key].price && value(p) >= value(pc[key])-6)
            .sort((a,b) => value(b)-value(a));
          const capacity = (p: Part) => key === "ram" ? memory(p as PC["ram"]) :
            key === "storage" ? storageTier(p as PC["storage"]) : undefined;
          const types = new Set<string>();
          if (capacity(pc[key]) !== undefined) types.add(String(capacity(pc[key])));
          for (const part of variants) {
            const group = key === "coolers" && "type" in part.specs
              ? String(part.specs.type) : String(capacity(part) ?? key);
            if (types.has(group)) continue;
            const next = {...pc, [key]: part};
            const report = check(next);
            if (!report.ok || report.total > q.budget ||
                next.psus.specs.output < report.recommended) continue;
            types.add(group);
            candidates.set(id(next), next);
            if (key !== "ram" && key !== "storage" && (key !== "coolers" || types.size === 2)) break;
          }
        }
      }
    }
    // Small pools can afford two upgrades together even if the initial
    // single-part swaps produce fewer than ten different configurations.
    if (index === 3 && new Set([...candidates.values()].map(profile)).size < 10) {
      for (const pc of [...candidates.values()]) {
        const spare = q.budget - check(pc).total;
        for (const drive of storage) {
          if (drive.price > spare + pc.storage.price) break;
          if (storageTier(drive) <= storageTier(pc.storage)) continue;
          const next = {...pc, storage: drive};
          const report = check(next);
          if (report.ok && report.total <= q.budget && next.psus.specs.output >= report.recommended)
            candidates.set(id(next), next);
        }
      }
    }
    const sorted = [...candidates.values()]
      .sort((a, b) => rank(b) - rank(a))
      .filter((pc) => !used.has(profile(pc)));
    let pc =
      sorted.find(p => rank(p) >= rank(sorted[0])-6 && results.every(r => r.pc.cpus.name !== p.cpus.name || benchmark(r.pc.gpus)?.model !== benchmark(p.gpus)?.model)) ??
      sorted.find((p) => rank(p) >= rank(sorted[0])-9 &&
        results.every((r) =>
          ["cpus", "gpus", "ram", "storage"].some(
            (k) => p[k as Key]?.name !== r.pc[k as Key]?.name,
          ),
        ),
      ) ?? sorted[0];
    if (q.priority==="Price" && index===0 && base.length)
      pc=base.find(p=>check(p).total===minimum) ?? pc;
    if (!pc) continue;
    let label = title;
    if (index >= 3) {
      // Diversity is a tie-breaker within a narrow quality band. Reserve
      // extra room for an explicit brand, but never override hard filters.
      const close = sorted.filter(p => rank(p) >= rank(sorted[0])-10);
      const hasBrand = (p: PC) => Object.values(p).some(x => x.brand === q.brand);
      const favorite = q.brand !== "Any" && !results.some(r=>hasBrand(r.pc))
        ? sorted.find(p=>rank(p)>=rank(sorted[0])-12 && hasBrand(p)) : undefined;
      const otherCooling = q.cooling === "Any" && !["Office & school", "Programming"].includes(q.use)
        ? sorted.find(p => rank(p) >= rank(sorted[0])-10 && p.gpus && p.cpus.specs.cores >= 6 && memory(p.ram) >= ramTarget && results.every(r=>r.pc.coolers.specs.type !== p.coolers.specs.type))
        : undefined;
      const unseen = (p: PC, k: Key) => results.every(r=>r.pc[k]?.id !== p[k]?.id);
      const variety = (p: PC) => {
        const newPair = results.every(r => pair(r.pc) !== pair(p));
        const newGpu = results.every(r => benchmark(r.pc.gpus)?.model !== benchmark(p.gpus)?.model);
        return rank(p) + (newPair ? 12 : 0) + (newGpu ? 5 : 0) + (unseen(p,"cases") ? 4 : 0) +
          (unseen(p,"cpus") ? 2 : 0) +
          keys.reduce((sum,k) => sum + (unseen(p,k) ? 2 : 0),0);
      };
      pc = favorite ?? otherCooling ?? close.reduce((best,p) =>
        variety(p)>variety(best) ? p : best);
      if (favorite) label = "Brand pick";
      else if (otherCooling) label = pc.coolers.specs.type === "Liquid AIO" ? "Liquid cooled" : "Air cooled";
    }
    if (label.startsWith("Alternative")) label = "Alternative " + (1 + results.filter(r=>r.title.startsWith("Alternative")).length);
    used.add(profile(pc));
    const report = check(pc);
    const why = explainParts(pc,q,report);
    const affordable = bundles.filter(b=>b.price + report.total <= request.budget);
    const bundle = request.peripherals ? affordable[q.priority==="Price" ? 0 : index % affordable.length] : undefined;
    results.push({ title: label, pc, report, why, extras: bundle?.items ?? [], combined: report.total + (bundle?.price ?? 0) });
  }
  // Use a single unit throughout each shortlist. Never compare FPS with points.
  const column = resolutions.findIndex(r => r === q.resolution);
  const fps = (pc: PC) => benchmark(pc.gpus)?.[q.render === "Raster" ? "raster" : "rt"][column];
  const useFps = q.use === "Gaming" && results.length > 0 && results.every(r => fps(r.pc) !== undefined);
  const leader = useFps ? referenceLeader(q.resolution,q.render) : undefined;
  const ranked = results.map((result, originalIndex) => {
    const factors = useFps ? [] : workloadFactors(result.pc,q);
    const performance = useFps ? fps(result.pc)! :
      100 * factors.reduce((sum,f)=>sum + f.weight * Math.min(1,f.actual/f.target),0) /
      factors.reduce((sum,f)=>sum+f.weight,0);
    const performanceScore = leader ? 100 * performance / leader.fps : performance;
    return {
      ...result, originalIndex, performance, performanceScore, factors, upgrade: upgradePotential(result.pc),
      differences: [
        result.pc.cpus.name !== results[0].pc.cpus.name && result.pc.cpus.name,
        (benchmark(result.pc.gpus)?.model ?? result.pc.gpus?.name) !==
          (benchmark(results[0].pc.gpus)?.model ?? results[0].pc.gpus?.name) ||
          result.pc.gpus?.specs.GB !== results[0].pc.gpus?.specs.GB
          ? (result.pc.gpus ? (benchmark(result.pc.gpus)?.model ?? result.pc.gpus.name) + " " + result.pc.gpus.specs.GB + " GB" : "Integrated graphics") : false,
        memory(result.pc.ram) !== memory(results[0].pc.ram) && memory(result.pc.ram) + " GB RAM",
        storageTier(result.pc.storage) !== storageTier(results[0].pc.storage) && result.pc.storage.specs.capacity + " " + result.pc.storage.specs.interface,
        result.pc.coolers.specs.type !== results[0].pc.coolers.specs.type && result.pc.coolers.specs.type + " cooling",
      ].filter(Boolean).join(" · "),
      cpuShare: Math.round(100 * result.pc.cpus.price /
        (result.pc.cpus.price + (result.pc.gpus?.price ?? 0))),
      appearance: appearance(result.pc,q), perWatt: performance / result.report.watts,
      perThousand: performance * 1000 / result.combined,
    };
  }).sort((a,b) => b.perThousand - a.perThousand ||
    b.performance - a.performance || a.originalIndex - b.originalIndex);
  const options = results.length ? [] : alternatives(request, minimum + reserve, reserve);
  const target = q.use === "Gaming" ? results.filter(r => (fps(r.pc) ?? 0) >= 60).length : undefined;
  // Compare relative performance and value within this shortlist. Capacity
  // credit stops at the workload targets so surplus parts can't buy the win.
  const peak = Math.max(...ranked.map(r=>r.performance));
  const fit = (pc: PC) => (
    Math.min(1,memory(pc.ram)/ramTarget) +
    Math.min(1,size(pc.storage)/storageTarget) +
    (q.use === "Gaming" && pc.gpus && !balance(pc,q.resolution,q.use).cpuRisk ? 1 : 0)
  ) / (q.use === "Gaming" ? 3 : 2);
  const score = (r: typeof ranked[number]) =>
    50 * r.performance / peak + 30 * r.perThousand / ranked[0].perThousand + 20 * fit(r.pc);
  function priorityScore(r:typeof ranked[number]) {
    switch(q.priority){
      case "Price": return -r.combined;
      case "Performance": return r.performance;
      case "Efficiency": return r.perWatt;
      case "Looks": return r.appearance;
      default: return score(r);
    }
  }
  const preferred=[...ranked].sort((a,b)=>priorityScore(b)-priorityScore(a) ||
    (q.priority==="Balanced" ? 0 : score(b)-score(a)) || a.combined-b.combined);
  const winner=preferred[0];
  const fastest = [...ranked].sort((a,b)=>b.performance-a.performance)[0];
  const cheapest = [...ranked].sort((a,b)=>a.combined-b.combined)[0];
  function tradeoff() {
    const gap = fastest.performance - winner.performance;
    if (q.use==="Gaming" && !winner.pc.gpus) return "Integrated graphics are suitable for light gaming. Performance at "+q.resolution+" Ultra is unverified.";
    if (gap >= 0.1)
      return "Trails " + fastest.title + " by " + gap.toFixed(1) +
        (useFps ? " reference FPS." : " estimated workload points.");
    if (winner.combined > cheapest.combined)
      return "Costs ₱" + (winner.combined-cheapest.combined).toLocaleString("en-US") + " more than " + cheapest.title + ".";
    const pc = winner.pc;
    if (!pc.gpus) return "Integrated graphics share system memory and limit demanding 3D work.";
    const moreRam = ranked.find(r=>memory(r.pc.ram)>memory(pc.ram));
    if (moreRam) return memory(pc.ram) + " GB RAM versus " + memory(moreRam.pc.ram) + " GB in " + moreRam.title + ".";
    const larger = ranked.find(r=>size(r.pc.storage)>size(pc.storage));
    if (larger) return pc.storage.specs.capacity + " storage versus " + larger.pc.storage.specs.capacity + " in " + larger.title + ".";
    return balance(pc,q.resolution,q.use,q.render).reasons[0] ??
      (ranked.length === 1 ? "Only one build qualifies at these settings." : "No clear price or performance compromise among these picks.");
  }
  const overall = winner ? {
    title: winner.title, combined: winner.combined,
    performance: winner.performance, valueRank: ranked.indexOf(winner)+1,
    tradeoff: tradeoff(),
  } : undefined;
  const stretch = winner ? stretchOptions(request,winner.pc,winner.combined) : undefined;
  return { stretch, leader, overall, options, target, reserve, minimum: minimum + reserve, results: ranked.map((build,i)=>({...build,valueRank:i+1,priorityRank:preferred.indexOf(build)+1})), useFps };
}

// A capacity heuristic for workloads without a common benchmark.
// Exclude price, brand, lighting and finish from the numerator.
function workloadFactors(pc: PC, q: Preferences) {
  const use=q.use;
  const [cpuWeight, gpuWeight, vramWeight, diskWeight, ramTarget, storageTarget] = activeProfile(q)?.weights ?? workloads[use];
  const cpuTarget = use === "Office & school" ? 6 : use === "Gaming" ? 8 : 16;
  const model = pc.gpus?.name.match(/B5[78]0|\d{4}(?: Ti| XT)?/)?.[0] as keyof typeof tiers;
  return [
    {label:"CPU cores",actual:pc.cpus.specs.cores,target:cpuTarget,weight:cpuWeight},
    {label:"GPU tier",actual:pc.gpus ? (model==="3050" && pc.gpus.specs.GB===6 ? 0.45 : tiers[model] ?? 1) : 0,target:7,weight:gpuWeight},
    {label:"VRAM (GB)",actual:pc.gpus?.specs.GB ?? 0,target:16,weight:vramWeight},
    {label:"RAM (GB)",actual:memory(pc.ram),target:ramTarget,weight:use === "Gaming" ? 10 : 14},
    {label:pc.storage.drives ? "Storage (GB)" : pc.storage.specs.interface === "SATA HDD" ? "HDD (GB)" : "SSD (GB)",actual:size(pc.storage),target:storageTarget,weight:diskWeight},
  ];
}
