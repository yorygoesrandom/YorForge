import { benchmark, resolutions } from "./benchmarks.ts";
import { catalog, keys, type Key, type Build, type Part } from "./catalog.ts";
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
type PC = Required<Build>;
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
export function recommend(q: Preferences) {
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
    for (const gpus of cards) {
      let lowest = Infinity,
        seed: PC | undefined;
      for (const platform of cache.get(c.family)!) {
        if (platform.cases.specs.gpuMM < gpus.specs.length) continue;
        const parts = {
          ...platform,
          cpus,
          gpus,
          storage: storage[0],
          fans: fans[0],
        };
        const watts = Object.values(parts).reduce((s, p) => s + p.watts, 0);
        const psus = power.find(
          (p) =>
            p.specs.output >= Math.max(gpus.specs.recommendedPSU, watts * 1.25),
        );
        if (!psus) continue;
        const cost = Object.values(parts).reduce(
          (s, p) => s + p.price,
          psus.price,
        );
        if (cost < lowest) {
          lowest = cost;
          seed = { ...parts, psus };
        }
      }
      if (seed && check(seed).ok) {
        minimum = Math.min(minimum, lowest);
        if (lowest <= q.budget) base.push(seed);
      }
    }
  }
  const results: {
    title: string;
    pc: PC;
    report: ReturnType<typeof check>;
    why: Record<Key, string>;
  }[] = [];
  const used = new Set<string>();
  for (const [index, title] of [
    "Best Value",
    "Balanced",
    "Premium",
  ].entries()) {
    const premium = index === 2;
    const penalty = [0.00145, 0.00035, 0.00009][index];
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
              ? 2 * Math.log2(fps / 45)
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
    if (index > 0)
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
    const rank = (pc: PC) => keys.reduce((s, k) => s + value(pc[k]), 0);
    const choices = {
      ...catalog,
      ram,
      storage,
      fans,
      cases,
      coolers,
      psus: power,
    };
    const pool: PC[] = results.map((r) => r.pc);
    // Refine the highest ranked seeds using the full fit checker after each substitution.
    for (const seed of [...base]
      .sort((a, b) => rank(b) - rank(a))
      .slice(0, 60)) {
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
      if (pc === seed || pool.length < 12)
        for (const key of ["fans", "storage", "psus"] as const) {
          const alt = choices[key].find(
            (p) => p.id !== pc[key].id && p.price <= remaining + pc[key].price,
          );
          if (alt) {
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
    const id = (pc: PC) => keys.map((k) => pc[k].id).join("/");
    const sorted = pool
      .sort((a, b) => rank(b) - rank(a))
      .filter((pc) => !used.has(id(pc)));
    const pc =
      sorted.find((p) =>
        results.every((r) =>
          ["cpus", "gpus", "ram", "storage"].some(
            (k) => p[k as Key].id !== r.pc[k as Key].id,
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
      gpus:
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
    results.push({ title, pc, report, why });
  }
  return { minimum, results };
}
