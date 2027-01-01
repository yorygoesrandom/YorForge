import { isCurrentCandidate } from "./lifecycle.ts";
import cpus from "./data/cpus.json" with { type: "json" };
import gpus from "./data/gpus.json" with { type: "json" };
import motherboards from "./data/motherboards.json" with { type: "json" };
import type {Memory} from "./memory.ts";
import ramCatalog from "./data/ram.json" with { type: "json" };
import driveCatalog from "./data/storage.json" with { type: "json" };
import psus from "./data/psus.json" with { type: "json" };
import { includedFans } from "./chassis.ts";
import caseListings from "./data/cases.json" with { type: "json" };
import coolers from "./data/coolers.json" with { type: "json" };
import fans from "./data/fans.json" with { type: "json" };
export type Drive = (typeof driveCatalog)[number];
export type Storage = Drive & { drives?: Drive[] };
const ram:Memory[]=ramCatalog;
const storage: Storage[] = driveCatalog;
const cases = caseListings.map(p => ({
  ...p,
  specs: { ...p.specs, includedFans: includedFans(p.name) },
}));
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
export type Build = { [K in Key]?: (typeof catalog)[K][number] } & import("./adapters.ts").Wireless & {desk?:import("./deskSetup.ts").DeskSetup};
export type TowerBuild = Required<Pick<Build,Key>> & Build;
export type Part = Required<Build>[Key];
// Retain IDs for previously saved builds and shared links.
const historicalArc = gpus.filter(p => p.previewOnly);
export const arcPreviews = historicalArc.filter(p => isCurrentCandidate(p));
export function gpuFamily(p: {name: string}) {
  if (p.name.startsWith("Arc ")) return "Intel Arc";
  if (p.name.includes("RX ")) return "AMD";
  return "NVIDIA";
}
export const availability: Record<string, string> = {
  ...Object.fromEntries(historicalArc.map(p => [p.id, "Out of stock at " + (p.id.startsWith("db-") ? "DataBlitz" : "Netcodex")])),
  "dq-51482174685477": "Out of stock at DynaQuest",
  "dq-50102567633189": "Out of stock at DynaQuest",
  "dq-47435040784677": "DynaQuest listing missing",
};
export function eligibleCatalog() {
  return Object.fromEntries(keys.map(key => [
    key, catalog[key].filter(p => !availability[p.id] && isCurrentCandidate(p))
  ])) as typeof catalog;
}
export const availableCatalog = eligibleCatalog();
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
export const specs = (p: Part):string =>
  "kits" in p && p.kits ? p.kits.map(k=>k.brand+" "+k.name+" · "+specs(k)).join(" + ") :
  Object.entries(p.specs)
    // Keep summaries specific to the item being sold. Details also compare the retail box.
    .filter(([k]) => !["boxedCooler", "driveBays", "sataPorts", "ssdBays", "hddBays", "comboBays", "m2Slots", "gpuWidthMM", "gpuThicknessMM", "maxPsuMM"].includes(k))
    .map(
      ([k, v]) =>
        (
          ({
            packageType: v === "Unspecified" ? "Packaging unconfirmed" : String(v),
            stockCooler: v === "Unconfirmed" ? "Cooler unconfirmed" : v === "Not included" ? "No cooler included" : String(v),
            boxedCooler: "Retail box: " + v,
            rpm: v + " RPM",
            bay: v + " bay",
            length: v + " mm",
            width: v + " mm wide",
            thickness: v + " mm thick",
            minimumPSU: v + " W minimum",
            pcie8Pin: v + " × 8-pin PCIe",
            recommendedPSU: v + " W recommended",
            height: v + " mm",
            depthMM: v + " mm deep",
            atxGpuMM: v + " mm GPU with ATX PSU",
            sideRadiators: "Side AIO: " + v + " mm",
            topRadiators: "sideRadiators" in p.specs ? "No top AIO" : Array.isArray(v) && !v.length ? "Air cooling only" : "Top AIO: " + [v].flat().join(" / ") + " mm",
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

// ICE denotes the white housing on these two PSU families only.
function finishFamily(part: Part) {
  if (part.brand === "Gigabyte" && part.category === catalog.psus[0].category) {
    const model = /^(P550SS|P650SS)(?: ICE)? \d+W ATX ?3\.0$/.exec(part.name);
    if (model) return model[1];
  }
  return part.name.trim();
}

export function colorVariants(category: Key, part: Part): Part[] {
  const family = finishFamily(part);
  return catalog[category].filter(v =>
    (v.id === part.id || isCurrentCandidate(v)) &&
    v.brand === part.brand && finishFamily(v) === family &&
    (v.color !== part.color || v.id === part.id)
  );
}
