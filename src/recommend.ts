import desk from "./data/desk.json" with {type:"json"};
import { balance } from "./balance.ts";
import { benchmark, resolutions } from "./benchmarks.ts";
import { availableCatalog as catalog, hasGraphics, keys, type Key, type Build, type Part } from "./catalog.ts";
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
export const defaults = {
  budget: 100000,
  peripherals: false,
  resolution: "1440p",
  render: "Raster",
  use: "Gaming" as keyof typeof workloads,
  cpu: "Any",
  gpu: "Any",
  cooling: "Any",
  size: "Any",
  finish: "Mixed",
  lighting: "Any",
  brand: "Any",
};
export type Preferences = typeof defaults;
type PC = Omit<Required<Build>, "gpus"> & Pick<Build, "gpus">;
const tiers = {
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
const memory = (p: PC["ram"]) => p.specs.GB * p.specs.sticks;
const cheap = (a: Part, b: Part) => a.price - b.price;
export function recommend(request: Preferences) {
  const bundles = desk.filter(p=>p.type==="Monitor").flatMap(m=>desk.filter(p=>p.type!=="Monitor").map(k=>({items:[m,k],price:m.price+k.price}))).sort((a,b)=>a.price-b.price);
  const reserve = request.peripherals ? bundles[0].price : 0;
  const q = {...request,budget:request.budget-reserve};
  const [
    cpuWeight,
    gpuWeight,
    vramWeight,
    diskWeight,
    ramTarget,
    storageTarget,
  ] = workloads[q.use];
  const match = (choice: string, value: string) =>
    choice === "Any" || choice === value;
  const processors = catalog.cpus.filter((p) => match(q.cpu, p.brand));
  const cards = catalog.gpus.filter((p) =>
    match(q.gpu, p.name.includes("RTX") ? "NVIDIA" : "AMD"),
  );
  const cases = catalog.cases.filter((p) =>
    match(q.size, p.specs.formats.includes("ATX") ? "ATX" : "Compact"),
  );
  const coolers = catalog.coolers.filter((p) => match(q.cooling, p.specs.type));
  const ram = [...catalog.ram].sort(cheap),
    storage = [...catalog.storage].sort(cheap),
    fans = [...catalog.fans].sort(cheap),
    power = [...catalog.psus].sort(cheap);
  const base: PC[] = [];
  let minimum = Infinity;
  // Cache compatible board, memory and enclosure combinations shared by CPU families.
  type Platform = Pick<PC, "motherboards" | "ram" | "cases" | "coolers">;
  const cache = new Map<string, Platform[]>();
  for (const cpus of processors) {
    const c = cpus.specs;
    if (!cache.has(c.family)) {
      const platforms: Platform[] = [];
      for (const motherboards of catalog.motherboards) {
        const m = motherboards.specs;
        if (m.socket !== c.socket || !m.families.includes(c.family)) continue;
        const kit = ram.find(
          (p) =>
            p.specs.DDR === m.DDR &&
            memory(p) <= m.maxGB &&
            p.specs.sticks <= m.slots,
        );
        if (!kit) continue;
        for (const box of cases) {
          if (!box.specs.formats.includes(m.format)) continue;
          const cooler = coolers
            .filter(
              (p) =>
                p.specs.sockets.includes(c.socket) &&
                (p.specs.radiator
                  ? box.specs.topRadiators.includes(p.specs.radiator)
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
      cache.set(c.family, platforms);
    }
    const allowIntegrated = hasGraphics(cpus) && ["Any","Integrated"].includes(q.gpu) &&
      !(q.use === "Gaming" && q.render === "Ray tracing");
    for (const gpus of allowIntegrated ? [undefined,...cards] : cards) {
      let lowest = Infinity,
        seed: PC | undefined;
      for (const platform of cache.get(c.family)!) {
        if (gpus && platform.cases.specs.gpuMM < gpus.specs.length) continue;
        const parts = {
          ...platform,
          cpus,
          ...(gpus ? {gpus} : {}),
          storage: storage[0],
          fans: fans[0],
        };
        const watts = Object.values(parts).reduce((s, p) => s + p.watts, 0);
        const psus = power.find(
          (p) =>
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
  const results: {
    title: string;
    extras: typeof desk;
    combined: number;
    pc: PC;
    report: ReturnType<typeof check>;
    why: Record<Key, string>;
  }[] = [];
  const used = new Set<string>();
  const candidates = new Map<string,PC>();
  for (const [index, title] of [
    "Balanced", "Best Value", "Premium", ...Array.from({length:7},(_,i)=>"Alternative "+(i+1)),
  ].entries()) {
    const premium = index === 2;
    const penalty = index === 1 ? 0.00145 : premium ? 0.00009 : 0.00035;
    const score = new Map<string, number>();
    for (const key of keys)
      for (const p of catalog[key]) {
        let points =
          (q.brand === p.brand ? 5 : 0) +
          (p.color === q.finish ? (key === "cases" ? 10 : 4) : 0);
        if (["coolers", "ram", "fans"].includes(key) && q.lighting !== "Any") {
          const lit =
            /RGB/i.test(p.name) ||
            ("lighting" in p.specs && p.specs.lighting === "ARGB");
          if (lit === (q.lighting === "RGB")) points += 4;
        }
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
          const tier =
            tiers[
              p.name.match(/\d{4}(?: Ti| XT)?/)?.[0] as keyof typeof tiers
            ] ?? 1;
          const fps = benchmark(p as PC["gpus"])?.[
            q.render === "Raster" ? "raster" : "rt"
          ][resolutions.findIndex((r) => r === q.resolution)];
          const graphics =
            q.use === "Gaming" && fps
              ? 2.5 * Math.log2(fps / 45)
              : (tier - 1) * 0.63;
          points += gpuWeight * graphics + vramWeight * Math.log2(s.GB / 8);
        }
        if ("sticks" in s)
          points +=
            (q.use === "Gaming" ? 10 : 14) *
              Math.log2(
                Math.min(s.GB * s.sticks, ramTarget * (premium ? 2 : 1)) / 8,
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
      const cpu = pc.cpus;
      if (!pc.gpus) {
        if (q.use === "Office & school" || q.use === "Programming") points += 24;
        else points -= q.use === "Gaming" ? 120 : 45;
        if (q.use !== "Office & school") points += /8700G/.test(cpu.name) ? 16 : /8500G|5700G/.test(cpu.name) ? 12 : /GT$|3400G/.test(cpu.name) ? 8 : /3200G/.test(cpu.name) ? 5 : 0;
      }
      if (cpu.specs.family === "Ryzen 3000G") points -= 7;
      if (q.use === "Gaming") {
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
    const sorted = [...candidates.values()]
      .sort((a, b) => rank(b) - rank(a))
      .filter((pc) => !used.has(id(pc)));
    const pc =
      sorted.find(p => rank(p) >= rank(sorted[0])-6 && results.every(r => r.pc.cpus.name !== p.cpus.name || benchmark(r.pc.gpus)?.model !== benchmark(p.gpus)?.model)) ??
      sorted.find((p) => rank(p) >= rank(sorted[0])-9 &&
        results.every((r) =>
          ["cpus", "gpus", "ram", "storage"].some(
            (k) => p[k as Key]?.name !== r.pc[k as Key]?.name,
          ),
        ),
      ) ?? sorted[0];
    if (!pc) continue;
    used.add(id(pc));
    const report = check(pc);
    const why: Record<Key, string> = {
      cpus:
        pc.cpus.specs.cores +
        " cores · " +
        pc.cpus.specs.socket +
        " for " +
        q.use.toLowerCase(),
      gpus: !pc.gpus ? "Integrated graphics · Connect your monitor to the motherboard" :
        pc.gpus.specs.GB +
        " GB VRAM · " +
        Number((pc.cases.specs.gpuMM - pc.gpus.specs.length).toFixed(1)) +
        " mm GPU length margin",
      motherboards:
        pc.motherboards.specs.format +
        " · CPU series listed · DDR" +
        pc.ram.specs.DDR,
      ram:
        memory(pc.ram) +
        " GB across " +
        pc.ram.specs.sticks +
        " DIMM(s) · " +
        ramTarget +
        " GB workload target",
      storage:
        pc.storage.specs.capacity + " NVMe · " + storageTarget + " GB target",
      cases:
        pc.cases.specs.gpuMM +
        " mm GPU allowance · accepts " +
        pc.motherboards.specs.format,
      coolers:
        report.plan.notes.coolers + " · " + pc.cpus.specs.socket + " mount",
      psus:
        pc.psus.specs.output + " W · " + report.recommended + " W recommended",
      fans:
        report.plan.notes.fans + " · " + pc.fans.specs.lighting + " lighting",
    };
    const affordable = bundles.filter(b=>b.price + report.total <= request.budget);
    const bundle = request.peripherals ? affordable[index % affordable.length] : undefined;
    results.push({ title, pc, report, why, extras: bundle?.items ?? [], combined: report.total + (bundle?.price ?? 0) });
  }
  return { minimum: minimum + reserve, results };
}
