import { memoryGB } from "./memory.ts";
import type { Build } from "./catalog.ts";
import { benchmark } from "./benchmarks.ts";

// Screening rules for planning. Never turn model names or core counts into FPS.
export function balance(pc: Build, resolution = "1440p", use = "Gaming", render = "Raster") {
  const {cpus, gpus, ram} = pc;
  const memory = ram ? memoryGB(ram) : 0;
  const graphics = benchmark(gpus);
  const heavy = ["Video editing", "3D rendering", "AI & ML"].includes(use);
  const limit = heavy ? 32 : use === "Office & school" ? 8 : 16;
  const office = use === "Office & school" || use === "Programming";
  const cpuRisk = !!(cpus && graphics && !office && (
    (cpus.specs.cores < 6 || cpus.specs.family === "Ryzen 3000G") ||
    (graphics.raster[1] >= 90 && resolution !== "4K" &&
      (cpus.specs.socket === "AM4" || /12400|13400/.test(cpus.name)))));
  const reasons: string[] = [];
  if (memory && memory < limit) reasons.push("RAM · " + memory + " GB may fill up quickly. Aim for " + limit + " GB for " + use.toLowerCase() + ".");
  if (!gpus && !office) reasons.push("Integrated graphics · Best for light games and basic display. Add a dedicated card before targeting demanding graphics workloads.");
  if (!gpus && ram?.specs.sticks === 1) reasons.push("Shared memory · A matched pair of memory sticks can improve integrated graphics bandwidth.");
  if (cpuRisk) reasons.push("CPU · This pairing may limit high frame rates. Consider a faster processor for CPU-heavy games.");
  if (gpus && !office && (heavy || resolution === "4K") && gpus.specs.GB <= 8)
    reasons.push("Video memory · 8 GB may limit large projects or high-resolution textures. Reduce detail or choose more VRAM.");
  if (graphics && use === "Gaming" && graphics[render === "Ray tracing" ? "rt" : "raster"][resolution === "4K" ? 2 : resolution === "1080p" ? 0 : 1] < 60)
    reasons.push("GPU · The Ultra " + render.toLowerCase() + " reference is below 60 FPS at " + resolution + ". Lower detail or resolution first.");
  return {cpuRisk, reasons};
}
