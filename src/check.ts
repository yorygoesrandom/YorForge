import { purchaseTotals } from "./ownership.ts";
import { adequateFans, factoryFans, isFactory } from "./factoryFans.ts";
import { kitsOf, cpuMemory, memoryGB } from "./memory.ts";
import { includedCooler, isIncluded } from "./includedCoolers.ts";
import { lifecycleWarning } from "./lifecycle.ts";
import { gpuLimit, supplyFits } from "./hardware.ts";
import { driveCounts, drivesOf, maxDrives } from "./drives.ts";
import { placement } from "./placement.ts";
import { availableCatalog as catalog, availability, hasGraphics, keys } from "./catalog.ts";
import type { Build } from "./catalog";
export function check(b: Build) {
  const errors: string[] = [],
    warnings: string[] = [],
    missing: string[] = [];
  const required = {
    cpus: ["family", "socket"],
    motherboards: ["socket", "families", "slots", "maxGB", "DDR", "format"],
    ram: ["DDR", "GB", "sticks"],
    gpus: ["length", "width", "thickness", "minimumPSU", "recommendedPSU"],
    cases: ["formats", "gpuMM", "coolerMM"],
    psus: ["output", "format"],
    coolers: [
      "type",
      "sockets",
      "fans",
      b.coolers?.specs.type === "Liquid AIO" ? "radiator" : "height",
    ],
    storage: ["interface"],
    fans: isFactory(b.fans) ? ["size"] : ["count", "size"],
  };
  for (const [key, fields] of Object.entries(required)) {
    const p = b[key as keyof typeof catalog];
    if (!p && key === "gpus" && hasGraphics(b.cpus)) continue;
    if (!p) missing.push(key);
    else
      for (const f of fields) {
        const v = Reflect.get(p.specs ?? {}, f);
        if (
          !v ||
          (Array.isArray(v) && !v.length) ||
          (typeof v === "string" && !v.trim()) ||
          (typeof v === "number" && (!Number.isFinite(v) || v < 0)) ||
          /unknown|unavailable/i.test(String(v))
        )
          errors.push(p.name + " lacks verified " + f + " data.");
      }
    if (p && (!Number.isFinite(p.watts) || p.watts < 0))
      errors.push(p.name + " has unknown power draw.");
  }
  if (isIncluded(b.coolers) && b.coolers?.id !== includedCooler(b.cpus)?.id)
    errors.push("This included cooler belongs to another CPU listing. Choose a matching cooler.");
  const m = b.motherboards?.specs,
    c = b.cpus?.specs,
    r = b.ram?.specs,
    h = b.cases?.specs,
    f = b.coolers?.specs,
    g = b.gpus?.specs;
  if (c && m) {
    if (c.socket !== m.socket)
      errors.push(
        "CPU needs " + c.socket + " but board uses " + m.socket + ".",
      );
    else if (!m.families?.includes(c.family))
      errors.push("Board does not list CPU series " + c.family + ".");
  }
  if (b.gpus?.name.startsWith("Arc ")) {
    if (c?.family === "Ryzen 3000G")
      errors.push("Intel excludes Ryzen 3000G from supported Arc platforms. Choose a newer CPU or another GPU.");
    if (b.cpus?.name === "Ryzen 5 8500G")
      warnings.push("Ryzen 5 8500G limits Arc to four PCIe lanes. Gaming performance may be lower.");
  }
  if (b.ram) {
    const kits=kitsOf(b.ram), limit=cpuMemory(b.cpus);
    if (new Set(kits.map(k=>k.specs.DDR)).size>1)
      errors.push("Cannot mix DDR4 and DDR5. Use one generation throughout.");
    if (limit && memoryGB(b.ram)>limit)
      errors.push(b.cpus!.name+" supports up to "+limit+" GB of memory.");
    if (kits.some(k=>c && (c.socket==="AM4" && k.specs.DDR!==4 ||
        (c.socket==="AM5" || c.socket==="LGA1851") && k.specs.DDR!==5)))
      errors.push("This processor requires DDR"+(c?.socket==="AM4"?4:5)+" memory.");
    if(kits.length>1) warnings.push("Separate RAM kits may need lower speeds. Test stability before enabling XMP or EXPO.");
  }
  if (r && m) {
    if (r.DDR !== m.DDR)
      errors.push(
        "DDR" +
          r.DDR +
          " memory needs a matching board. This board takes DDR" +
          m.DDR +
          ".",
      );
    if (r.sticks > m.slots || memoryGB(b.ram!) > m.maxGB)
      errors.push(
        "Memory kit exceeds board limits of " +
          m.slots +
          " slots or " +
          m.maxGB +
          " GB.",
      );
  }
  if (h && m && !h.formats?.includes(m.format))
    errors.push("Case cannot mount a " + m.format + " board.");
  if (g && h && g.length > gpuLimit(h,b.psus))
    errors.push(
      "GPU exceeds clearance by " +
        Number((g.length - gpuLimit(h,b.psus)).toFixed(2)) +
        (h.atxGpuMM && b.psus?.specs.format === "ATX" ? " mm with ATX power. Use SFX for up to 305 mm." : " mm."),
    );
  if (f && !["Liquid AIO", "Air"].includes(f.type))
    errors.push("Unknown cooler type.");
  if (f?.type === "Liquid AIO" && h) {
    if (h.sideRadiators?.length) {
      if (!h.sideRadiators.includes(f.radiator!))
        errors.push("CH170 Digital supports a side-mounted 240 mm radiator.");
    } else if (!h.topRadiators?.length)
      errors.push("Top radiator support is unverified for this case.");
    else if (f.radiator && !(h.topRadiators as readonly number[] | undefined)?.includes(f.radiator))
      errors.push(
        b.cases!.name +
          " cannot mount a " +
          f.radiator +
          " mm radiator on top. Choose " +
          h.topRadiators.join(" or ") +
          " mm or switch cases.",
      );
  }
  if (f?.type === "Air" && h && f.height && f.height > h.coolerMM)
    errors.push(
      "Cooler exceeds clearance by " + (f.height - h.coolerMM) + " mm.",
    );
  if (c && f && !f.sockets?.includes(c.socket))
    errors.push("Cooler lacks a " + c.socket + " mount.");
  const plan = placement(b);
  if (!g && hasGraphics(b.cpus)) plan.manual.unshift("Connect the display to the motherboard video output. Integrated graphics share system memory.");
  if (c?.family === "Ryzen 3000G" && m?.families?.includes(c.family))
    warnings.push(b.motherboards?.name === "Prime A520M-K"
      ? "Prime A520M-K needs BIOS 2803 or newer for this processor. Verify with the seller."
      : "Verify the exact board revision and installed BIOS support this Ryzen 3000G processor.");
  errors.push(...plan.collisions);
  warnings.push(...plan.warnings);
  if (b.storage) {
    const list = drivesOf(b.storage);
    const { sata, nvme, ssd, hdd } = driveCounts(list);
    if (list.length > maxDrives) errors.push("Too many drives for the modeled hardware.");
    if (m && nvme > m.m2Slots) errors.push(nvme + " NVMe drives need more than the board's " + m.m2Slots + " M.2 slots.");
    if (m && sata > m.sataPorts) errors.push(sata + " SATA drives need more than the board's " + m.sataPorts + " SATA ports.");
    if (h && Math.max(0, ssd - h.ssdBays) + Math.max(0, hdd - h.hddBays) > h.comboBays)
      errors.push("Not enough case bays. This case has " + h.ssdBays + " SSD, " + h.hddBays + " HDD and " + h.comboBays + " shared bays.");
    if (list[0]?.specs.interface === "SATA HDD")
      warnings.push("An SSD starts the system and opens apps faster. Use a hard drive for extra storage.");
    for (const { specs: drive } of list) {
      if (drive.interface === "SATA SSD" || drive.interface === "SATA HDD") {
        const bay = drive.interface === "SATA SSD" ? "2.5-inch" : "3.5-inch";
        if (drive.bay !== bay || (h && !h.driveBays?.includes(bay)))
          errors.push("Choose a case with a " + bay + " drive bay for this " + drive.interface + ".");
      } else if (drive.interface !== "M.2 NVMe") errors.push("Unsupported storage interface.");
    }
  }
  if (b.psus && h && !supplyFits(h, b.psus))
    errors.push(h.maxPsuMM ? "Choose SFX or an ATX supply with verified depth up to 140 mm." : "Choose an ATX or SFX power supply.");
  if (isFactory(b.fans) && (!b.cases || factoryFans(b.cases)?.id !== b.fans?.id ||
      !adequateFans(b.cases.name,!!f?.radiator)))
    errors.push("Choose extra fans for this case. Factory cooling needs two intakes and one exhaust.");
  if (
    h &&
    b.fans && !isFactory(b.fans) &&
    (b.fans.specs.count > plan.frontCount + 1 || b.fans.specs.size !== "120 mm")
  )
    errors.push("Fan kit exceeds the modeled 120 mm mounting positions.");
  if (f?.type === "Liquid AIO" && f.radiator !== 120 * f.fans)
    errors.push("Radiator span does not match the modeled fan array.");
  const parts = Object.values(b).filter(Boolean);
  const individual = [...keys.filter(k => k !== "storage" && k !== "ram").map(k => b[k]), ...kitsOf(b.ram), ...drivesOf(b.storage)];
  for (const part of new Set(individual)) {
    if (!part) continue;
    const notice = lifecycleWarning(part);
    if (notice) warnings.push(notice);
    if (availability[part.id]) warnings.push(part.name + " · " + availability[part.id] + ". Price is historical.");
  }
  const watts = parts.reduce((s, p) => s + (p.watts || 0), 0),
    cost = purchaseTotals(parts);
  const recommended = Math.max(Math.ceil(watts * 1.25), g?.recommendedPSU || 0),
    output = b.psus?.specs.output;
  if (output && output < watts)
    errors.push("Estimated load exceeds PSU by " + (watts - output) + " W.");
  else if (output && g && output < g.minimumPSU)
    errors.push(
      "This GPU requires a PSU rated at least " + g.minimumPSU + " W.",
    );
  else if (output && output < recommended)
    warnings.push(
      "Choose at least " +
        recommended +
        " W to meet the GPU recommendation and allow 25% load headroom.",
    );
  return {
    plan,
    errors,
    warnings,
    missing,
    watts,
    ...cost,
    recommended,
    ok: !errors.length && !missing.length,
  };
}

export function fixes(build: Build) {
  const { errors: before, warnings, recommended, ok } = check(build);
  const powerOnly = ok && !!build.psus && build.psus.specs.output < recommended;
  if (!before.length && !powerOnly) return [];
  return keys
    .flatMap((key) => {
      if (key === "storage" && build.storage?.drives) return [];
      const old = build[key];
      if (!old || (powerOnly && key !== "psus")) return [];
      const choices = catalog[key]
        .map((part) => {
          const next = { ...build, [key]: part };
          const result = check(next);
          return {
            key,
            part,
            next,
            remaining: result.errors,
            alerts: result.warnings.length,
            delta: part.price - old.price,
          };
        })
        .filter((x) =>
          powerOnly
            ? !x.remaining.length &&
              "output" in x.part.specs &&
              x.part.specs.output >= recommended &&
              x.alerts < warnings.length
            : x.remaining.length < before.length &&
              x.remaining.every((t) => before.includes(t)),
        );
      choices.sort(
        (a, b) =>
          a.remaining.length - b.remaining.length ||
          a.alerts - b.alerts ||
          Number(b.part.color === old.color) -
            Number(a.part.color === old.color) ||
          Math.abs(a.delta) - Math.abs(b.delta),
      );
      return choices.slice(0, 1);
    })
    .sort(
      (a, b) =>
        a.remaining.length - b.remaining.length ||
        a.alerts - b.alerts ||
        Math.abs(a.delta) - Math.abs(b.delta),
    )
    .slice(0, 3);
}
