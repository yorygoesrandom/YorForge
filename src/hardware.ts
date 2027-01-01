import type { Build } from "./catalog.ts";
import { sceneMM, chassisProfiles, mountPlan, roofX } from "./chassis.ts";

type PC = Required<Build>;
type Enclosure = PC["cases"]["specs"];
export function gpuLimit(box: Enclosure, psu?: PC["psus"]) {
  return psu?.specs.format === "ATX" && box.atxGpuMM ? box.atxGpuMM : box.gpuMM;
}
export function supplyFits(box: Enclosure, psu: PC["psus"], gpu?: PC["gpus"]) {
  const {format,depthMM} = psu.specs;
  return (format === "ATX" || format === "SFX") &&
    (!box.maxPsuMM || (!!depthMM && depthMM <= box.maxPsuMM)) &&
    (!gpu || gpu.specs.length <= gpuLimit(box, psu));
}
export function boardSize(board: PC["motherboards"]) {
  if (board.layout) return board.layout;
  const atx = board.specs.format === "ATX";
  if (board.name === "Prime A520M-K") return {width:221,height:226,socketOffset:103};
  if (board.name === "PRO H610M-E DDR4") return {width:200,height:236,socketOffset:96};
  const narrow = board.name === "B650M Gaming WiFi";
  return {
    width: narrow ? 226 : 244, height: atx ? 305 : 244,
    socketOffset: narrow ? 103 : 126,
  };
}
export function radiatorSize(cooler: PC["coolers"]) {
  const span = cooler.specs.radiator ?? 0;
  const msi = cooler.name.includes("A13");
  return {
    length: span + (msi ? 37 : 36),
    width: msi ? 119.6 : 120,
    thickness: msi ? 27.2 : 27,
    hose: msi ? 390 : span === 360 ? 420 : 400,
    center: roofX(span / 100),
  };
}

// Distances use mm. Check rectangular envelopes before building a scene.
export function clearances(build: Build) {
  const {cases, gpus, coolers, fans} = build;
  const profile = cases && chassisProfiles[cases.name];
  const issues: string[] = [];
  if (!profile) return issues;
  if (profile.vertical) {
    if (gpus && gpus.specs.width > cases.specs.gpuWidthMM!)
      issues.push("CH170 Digital supports graphics cards up to 138 mm wide.");
    if (gpus && gpus.specs.thickness > cases.specs.gpuThicknessMM!)
      issues.push("CH170 Digital supports graphics cards up to 65 mm thick.");
    return issues;
  }
  const right = sceneMM(profile)[0]/2 - 23;
  const mounts = mountPlan(cases.name, fans?.specs.count ?? 0, !!coolers?.specs.radiator);
  const front = mounts.find(m => m.face === "Front");
  const fanDepth = fans?.name.includes("Flex") ? 28 : 25;
  const frontPlane = front ? front.position[0]*100 - fanDepth/2 : right+42;
  if (coolers?.specs.radiator && (cases.specs.topRadiators as readonly number[] | undefined)?.includes(coolers.specs.radiator)) {
    const rad = radiatorSize(coolers);
    if (rad.center*100 - rad.length/2 < -right+5.2 || rad.center*100 + rad.length/2 > frontPlane)
      issues.push("Radiator end tanks intersect the modeled case or front fan frame.");
    const rear = mounts.find(m => m.face === "Rear");
    if (rear && rear.position[1]*100 + rear.size/2 > 216.5 - rad.thickness - 25)
      issues.push("Roof radiator and fan stack overlap the rear fan.");
  }
  if (gpus && gpus.specs.length <= cases.specs.gpuMM) {
    const cardEnd = -right + 10.5 + gpus.specs.length;
    const bottom = 5.6 - gpus.specs.thickness;
    if (front && cardEnd > frontPlane) issues.push("GPU intersects the front fan frame in the modeled case.");
    if (!profile.dual && bottom < -121.8) issues.push("GPU intersects the power supply cover.");
    const shroud = mounts.find(m => m.face === "Shroud");
    if (shroud && cardEnd > shroud.position[0]*100 - shroud.size/2 && bottom < shroud.position[1]*100+fanDepth/2)
      issues.push("GPU intersects the shroud fan.");
    if (gpus.specs.width + 15 > 181.8)
      issues.push("GPU power plug intersects the modeled glass panel.");
  }
  return issues;
}

// Relative swept area × speed, normalized to a 120 mm fan at full speed.
// This is a comparison aid, not a calibrated fan curve or temperature model.
export function coolingEstimate(pc: PC, start: number, reverse: boolean, caseSpeed: number, cpuSpeed: number, loop: boolean) {
  const rad = loop ? 3 : pc.coolers.specs.radiator ? pc.coolers.specs.fans : 0;
  const mounts = mountPlan(pc.cases.name, pc.fans.specs.count, !!rad, start);
  let intake = 0, exhaust = rad * cpuSpeed / 100;
  for (const m of mounts) {
    const flow = (m.size / 120) ** 2 * caseSpeed / 100;
    if (m.exhaust !== (!m.stock && reverse)) exhaust += flow;
    else intake += flow;
  }
  const heat = Object.values(pc).reduce((sum,p)=>sum+p.watts,0);
  const balance = !intake && !exhaust ? "Case fans stopped" : !intake ? "Passive intake only" :
    !exhaust ? "Passive exhaust only" : Math.abs(intake-exhaust) < 0.1*(intake+exhaust)
      ? "Similar intake and exhaust" : intake > exhaust ? "Intake biased" : "Exhaust biased";
  return {heat, intake, exhaust, balance};
}
