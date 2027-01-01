import { supplyFits } from "./hardware.ts";
import { availableCatalog as catalog, type Build } from "./catalog.ts";
import { check } from "./check.ts";
function shuffled<T>(items: readonly T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function randomBuild(previous?: Build): import("./catalog.ts").TowerBuild {
  const { cases, motherboards, cpus, ram, gpus, psus, fans, coolers, storage } =
    catalog;
  for (const box of shuffled(cases).filter(
    (p) => p.name !== previous?.cases?.name,
  )) {
    const board = shuffled(motherboards).find((p) =>
      box.specs.formats.includes(p.specs.format),
    );
    if (!board) continue;
    const cpu = shuffled(cpus).find(
      (p) => !check({ cpus: p, motherboards: board }).errors.length,
    );
    const kit = shuffled(ram).find(
      (p) => !check({ ram: p, motherboards: board }).errors.length,
    );
    if (!cpu || !kit) continue;
    const cooler = shuffled(coolers).find(
      (p) => !check({ cpus: cpu, cases: box, coolers: p }).errors.length,
    );
    if (!cooler) continue;
    const core = {
      cases: box,
      motherboards: board,
      cpus: cpu,
      ram: kit,
      coolers: cooler,
      fans: shuffled(fans)[0],
      storage: shuffled(storage)[0],
    };
    for (const gpu of shuffled(gpus)) {
      const partial = { ...core, gpus: gpu };
      const fit = check(partial);
      if (fit.errors.length || fit.warnings.length) continue;
      const supply = shuffled(psus).find(
        (p) => p.specs.output >= fit.recommended && supplyFits(box.specs,p,gpu),
      );
      if (!supply) continue;
      const result = { ...partial, psus: supply };
      const final = check(result);
      if (final.ok && !final.warnings.length) return result;
    }
  }
  throw new Error("No compatible demo in the current catalog");
}
