import type { Build, Key } from "./catalog";
import { chassisProfiles, mountPlan, roofSpan, roofX } from "./chassis.ts";

export function placement(b: Build) {
  const m = b.motherboards?.specs,
    r = b.ram?.specs,
    g = b.gpus?.specs,
    h = b.cases?.specs,
    f = b.coolers?.specs;
  const notes: Partial<Record<Key, string>> = {},
    manual: string[] = [],
    warnings: string[] = [];
  const name = b.cases?.name ?? "";
  const profile = chassisProfiles[name];
  const { compact = false, side = false, dual = false } = profile ?? {};
  const frontCount = compact || side ? 2 : 3;
  const kit = b.fans?.specs.count ?? 0;
  const mounts = mountPlan(name, kit, !!f?.radiator);
  const fanCount = mounts.length;
  const collisions: string[] = [];
  if (profile && f?.radiator) {
    const span = f.radiator / 100;
    const halfDepth = profile.mm[0] / 200 - 0.23;
    // Allow 12 mm at each end for the modeled end tanks.
    if (span <= roofSpan(profile) &&
        (roofX(span) - span / 2 - 0.12 < -halfDepth ||
         roofX(span) + span / 2 + 0.12 > halfDepth + 0.42))
      collisions.push("Radiator end tanks intersect the modeled case frame.");
  }
  // Model coordinates in 100 mm units. Socket positions match scripts/models.mjs.
  const dimms =
    m && r
      ? (m.slots === 4 && r.sticks <= 2 ? [1, 3] : [0, 1, 2, 3]).slice(
          0,
          r.sticks,
        )
      : [];
  const dimmOffsets = dimms.map((i) => 0.55 + i * 0.083);
  const gpuY = 0.056 - (g?.thickness ?? 0) / 200;
  if (m) notes.motherboards = m.format + " tray · " + m.socket + " socket";
  if (m && b.cpus) {
    notes.cpus = b.cpus.specs.family + " · " + b.cpus.specs.socket;
    manual.push(
      "Check the exact CPU on " +
        b.motherboards!.name +
        "'s support list and compare the required BIOS with the installed version.",
    );
  }
  if (m && r) {
    notes.ram =
      r.GB * r.sticks +
      " GB · DIMM positions " +
      dimms.map((i) => i + 1).join(" + ") +
      " of " +
      m.slots +
      " from CPU";
    manual.push(
      "Confirm DIMM order and " +
        r.speed +
        " profile support on the CPU and board" +
        (f?.type === "Air"
          ? ", including clearance under the cooler fan."
          : "."),
    );
  }
  if (g && h) {
    const remaining = Number((h.gpuMM - g.length).toFixed(2));
    if (profile && remaining >= 0) {
      const cardEnd = -profile.mm[0] / 200 + 0.23 + 0.105 + g.length / 100;
      const bottom = 0.056 - g.thickness / 100;
      const front = mounts.find((m) => m.face === "Front");
      if (front && cardEnd > front.position[0] - 0.125)
        collisions.push("GPU intersects the front fan frame in the modeled case.");
      if (!dual && bottom < (side ? -0.97 : -1.218))
        collisions.push(side ? "GPU intersects the shroud fan." : "GPU intersects the power supply cover.");
      const cableSpace = Math.floor(181.8 - g.width);
      if (cableSpace < 35)
        warnings.push("About " + cableSpace + " mm from the modeled GPU edge to the glass. Verify the plug and cable bend.");
    }
    // The model puts the primary connector at the second rear opening.
    const rows = Math.ceil(g.thickness / 20),
      available = compact ? 3 : 6;
    notes.gpus =
      "Primary PCIe · " +
      remaining +
      " mm length margin · ~" +
      rows +
      " slot pitches";
    if (rows > available)
      warnings.push(
        "GPU extends past the modeled rear openings. Verify the primary slot position and space below the card.",
      );
    if (remaining >= 0 && remaining < 10)
      warnings.push(
        "Less than 10 mm of GPU length margin. Check the installation path and fan frames.",
      );
    manual.push(
      "Check the " +
        g.width +
        " mm card width plus power cable bend against the side panel. Confirm bracket and adjacent slot clearance.",
    );
  }
  if (h && f) {
    notes.coolers =
      f.type === "Air"
        ? "Air tower · " +
          Number((h.coolerMM - f.height!).toFixed(2)) +
          " mm height margin"
        : "Top radiator · " + f.radiator + " mm · " + f.fans + " fans";
    manual.push(
      f.type === "Air"
        ? "Confirm the socket mounting kit and cooling capacity for sustained CPU load."
        : "Verify radiator and fan stack thickness above the RAM and VRM heatsinks, pump header and hose routing.",
    );
  }
  if (b.storage && m) {
    notes.storage = "Primary M.2 · " + b.storage.specs.interface;
    manual.push(
      "Verify NVMe drive length, lane sharing and M.2 availability with this CPU.",
    );
  }
  if (b.psus && h) {
    notes.psus =
      b.psus.specs.format + " · " + (dual ? "Rear chamber" : "Lower bay");
    manual.push(
      "Check PSU depth, cable space and the number and type of CPU and GPU power plugs supplied.",
    );
  }
  if (b.fans && h) {
    notes.fans =
      Math.min(kit, frontCount) +
      (side ? " side" : " front") +
      (kit > frontCount ? " + 1 rear" : "") +
      " · " +
      (fanCount - kit) +
      " stock positions retained in model" +
      (profile?.roof ? (f?.radiator ? " · Radiator replaces both roof fans" : " · Two roof exhausts") : "") +
      (compact && kit === 1 ? " · One 140 mm front fan retained" : "");
    manual.push(
      "Check fan header current limits" +
        (b.fans.specs.lighting === "ARGB"
          ? " and 5 V ARGB header or controller availability."
          : "."),
    );
  }
  return {
    notes,
    manual,
    warnings,
    collisions,
    mounts,
    dimms,
    dimmOffsets,
    gpuY,
    frontCount,
    fanCount,
    side,
    dual,
  };
}
