import cpus from "./data/cpus.json" with { type: "json" };
import gpus from "./data/gpus.json" with { type: "json" };
import motherboards from "./data/motherboards.json" with { type: "json" };
import ram from "./data/ram.json" with { type: "json" };
import storage from "./data/storage.json" with { type: "json" };
import psus from "./data/psus.json" with { type: "json" };
import cases from "./data/cases.json" with { type: "json" };
import coolers from "./data/coolers.json" with { type: "json" };
import fans from "./data/fans.json" with { type: "json" };
export const catalog = {
  cpus,
  gpus,
  motherboards,
  ram,
  storage,
  psus,
  cases,
  coolers,
  fans,
};
export const keys = Object.keys(catalog) as Key[];
export type Key = keyof typeof catalog;
export type Build = { [K in Key]?: (typeof catalog)[K][number] };
export type Part = Required<Build>[Key];
// Retain IDs for previously saved builds and shared links.
export const availability: Record<string, string> = {
  "dq-51482174685477": "Out of stock at DynaQuest",
  "dq-50102567633189": "Out of stock at DynaQuest",
  "dq-47435040784677": "DynaQuest listing missing",
};
export const availableCatalog = {
  ...catalog,
  fans: fans.filter(p => !availability[p.id]),
  psus: psus.filter(p => !availability[p.id]),
};
export const demo = Object.fromEntries(
  keys.map((k) => [k, catalog[k][0]]),
) as Build;
// This preset is only used by visitors who have not selected any components.
export const showroom: Build = {
  ...demo,
  motherboards: motherboards.find((p) => p.id === "dq-47868514402597"),
  psus: psus.find((p) => p.id === "dq-50327643848997"),
  gpus: gpus.find((p) => p.id === "dq-50659810476325"),
  coolers: coolers.find((p) => p.id === "dq-49745693212965"),
  fans: fans.find((p) => p.id === "dq-54965409415461"),
};
export const money = (n: number) => "₱" + n.toLocaleString("en-US");
export const specs = (p: Part) =>
  Object.entries(p.specs)
    .map(
      ([k, v]) =>
        (
          ({
            length: v + " mm",
            width: v + " mm wide",
            thickness: v + " mm thick",
            minimumPSU: v + " W minimum",
            recommendedPSU: v + " W recommended",
            height: v + " mm",
            topRadiators: "Top AIO: " + [v].flat().join(" / ") + " mm",
            radiator: v + " mm top radiator",
            output: v + " W",
            gpuMM: "GPU ≤ " + v + " mm",
            coolerMM: "Cooler ≤ " + v + " mm",
            DDR: "DDR" + v,
            GB: v + " GB" + (p.category === "RAM" ? " each" : ""),
            maxGB: v + " GB max",
            families: "CPU series " + v,
          }) as Record<string, string>
        )[k] ?? (typeof v === "number" ? v + " " + k : [v].flat().join(", ")),
    )
    .join(" · ");

export function hasGraphics(cpu: Build["cpus"]) {
  if (!cpu || /F$/.test(cpu.name)) return false;
  return cpu.brand === "Intel" || cpu.specs.socket === "AM5" || /G(T)?$/.test(cpu.name);
}
export function requiredKeys(pc: Build) {
  return !pc.gpus && hasGraphics(pc.cpus) ? keys.filter(k => k !== "gpus") : keys;
}
