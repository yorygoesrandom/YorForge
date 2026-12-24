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
    fans: ["count", "size"],
  };
  for (const [key, fields] of Object.entries(required)) {
    const p = b[key as keyof Build];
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
  if (r && m) {
    if (r.DDR !== m.DDR)
      errors.push(
        "DDR" +
          r.DDR +
          " memory needs a matching board. This board takes DDR" +
          m.DDR +
          ".",
      );
    if (r.sticks > m.slots || r.sticks * r.GB > m.maxGB)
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
  if (g && h && g.length > h.gpuMM)
    errors.push(
      "GPU exceeds clearance by " +
        Number((g.length - h.gpuMM).toFixed(2)) +
        " mm.",
    );
  if (f && !["Liquid AIO", "Air"].includes(f.type))
    errors.push("Unknown cooler type.");
  if (f?.type === "Liquid AIO" && h) {
    if (!h.topRadiators?.length)
      errors.push("Top radiator support is unverified for this case.");
    else if (f.radiator && !h.topRadiators.includes(f.radiator))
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
  if (b.storage && m && b.storage.specs.interface !== "M.2 NVMe")
    errors.push("This board layout requires M.2 NVMe storage.");
  if (b.psus && h && b.psus.specs.format !== "ATX")
    errors.push("The modeled PSU mount requires ATX.");
  if (
    h &&
    b.fans &&
    (b.fans.specs.count > plan.frontCount + 1 || b.fans.specs.size !== "120 mm")
  )
    errors.push("Fan kit exceeds the modeled 120 mm mounting positions.");
  if (f?.type === "Liquid AIO" && f.radiator !== 120 * f.fans)
    errors.push("Radiator span does not match the modeled fan array.");
  const parts = Object.values(b).filter(Boolean);
  for (const part of parts) {
    if (availability[part.id]) warnings.push(part.name + " · " + availability[part.id] + ". Price is historical.");
  }
  const watts = parts.reduce((s, p) => s + (p.watts || 0), 0),
    total = parts.reduce((s, p) => s + p.price, 0);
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
    total,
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
