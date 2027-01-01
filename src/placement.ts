import { memoryGB } from "./memory.ts";
import { driveCounts } from "./drives.ts";
import type { Build, Key } from "./catalog";
import { chassisProfiles, mountPlan } from "./chassis.ts";
import { gpuLimit, clearances, radiatorSize } from "./hardware.ts";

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
  const frontCount = (compact && profile.front < 3) || side ? 2 : 3;
  if (profile?.fanCheck === "size")
    manual.push(name + " listings disagree on front fan size. Verify the included fans with the seller.");
  if (profile?.rearRoofOnly)
    manual.push("Masid listings differ. Confirm the case revision, GPU length and cooler height with the seller before buying.");
  const kit = b.fans?.specs.count ?? 0;
  const mounts = mountPlan(name, kit, !!f?.radiator);
  const fanCount = mounts.length;
  const collisions = clearances(b);
  // Model coordinates in 100 mm units. Socket positions match scripts/models.mjs.
  const dimms =
    m && r
      ? (m.slots === 4 && b.ram?.kits?.[0].specs.sticks===2 ? [1,3,0,2] : m.slots === 4 && r.sticks <= 2 ? [1, 3] : [0, 1, 2, 3]).slice(
          0,
          r.sticks,
        )
      : [];
  const dimmOffsets = dimms.map((i) => 0.55 + i * 0.083);
  const gpuY = (m?.format === "Mini-ITX" ? 0.336 : 0.056) - (g?.thickness ?? 0) / 200;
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
      memoryGB(b.ram!) +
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
  if (b.gpus?.name.startsWith("Arc ")) {
    manual.push("For Intel Arc, verify UEFI, Above 4G Decoding and Resizable BAR support. Enable Resizable BAR for optimal performance.");
    manual.push("Check for " + g?.pcie8Pin + " × 8-pin PCIe power plugs. For creative or AI software, verify Intel GPU support.");
  }
  if (g && h) {
    const remaining = Number((gpuLimit(h,b.psus) - g.length).toFixed(2));
    if (profile && remaining >= 0) {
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
        ? (b.coolers?.id.startsWith("included-") ? "Included top-down cooler · " : "Air tower · ") +
          Number((h.coolerMM - f.height!).toFixed(2)) +
          " mm height margin"
        : (profile?.vertical ? "Side radiator · " : "Top radiator · ") + f.radiator + " mm · " + f.fans + " fans · " +
          radiatorSize(b.coolers!).length + " mm body · " + radiatorSize(b.coolers!).hose + " mm hoses";
    manual.push(
      f.type === "Air"
        ? "Confirm the socket mounting kit and cooling capacity for sustained CPU load."
        : profile?.vertical ? "Verify side radiator, pump and hose clearance before fitting the mesh panel." : "Verify radiator and fan stack thickness above the RAM and VRM heatsinks, pump header and hose routing.",
    );
  }
  if (b.storage?.drives) {
    const { nvme, sata, ssd, hdd } = driveCounts(b.storage.drives);
    notes.storage = [nvme && nvme + " M.2", ssd && ssd + " × 2.5-inch", hdd && hdd + " × 3.5-inch"].filter(Boolean).join(" · ");
    if (sata) manual.push("Allow " + sata + " SATA data cables and power plugs. Check drive cage clearance.");
    manual.push("Check lane sharing and CPU restrictions in the motherboard manual before filling slots.");
  } else if (b.storage?.specs.bay) {
    notes.storage = b.storage.specs.bay + " case tray · SATA data and PSU power";
    manual.push("Check the drive tray and PSU clearance, a free SATA port after lane sharing, a SATA data cable and a SATA power plug.");
  } else if (b.storage && m) {
    notes.storage = "Primary M.2 · " + b.storage.specs.interface;
    manual.push(
      "Verify NVMe drive length, lane sharing and M.2 availability with this CPU.",
    );
  }
  if (b.psus && h) {
    notes.psus =
      b.psus.specs.format + " · " + (profile?.vertical ? "Upper bracket" : dual ? "Rear chamber" : "Lower bay");
    if (b.psus.specs.format === "SFX" && !profile?.vertical) manual.push("Use an SFX-to-ATX mounting bracket and confirm cable reach.");
    manual.push(
      "Check PSU depth, cable space and the number and type of CPU and GPU power plugs supplied.",
    );
  }
  if (b.fans && h) {
    notes.fans = !kit ? fanCount + " factory fans retained · " + mounts.filter(m=>!m.exhaust).length + " intake · " + mounts.filter(m=>m.exhaust).length + " exhaust" : profile?.vertical ? "Bottom intake" + (kit > 1 ? " + two rear exhausts" : "") + " · Top bracket reserved for a drive" : profile?.rearRoofOnly ? "Rear exhaust" + (kit > 1 ? " + " + (kit - 1) + " roof exhausts" : "") + " · No front fans behind glass" :
      Math.min(kit, frontCount) +
      (side ? " side" : " front") +
      (kit > frontCount ? " + 1 rear" : "") +
      " · " +
      (fanCount - kit) +
      " stock positions retained in model" +
      (profile?.roof ? (f?.radiator ? " · Radiator replaces both roof fans" : " · Two roof exhausts") : "") +
      (kit === 1 && mounts.filter(m => m.size === 140).length === 1 ? " · One 140 mm front fan retained" : "");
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
