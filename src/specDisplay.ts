import type { Key } from "./catalog";
export function specLabel(k: string, category: Key) {
  return k === "GB" && category === "ram"
    ? "Per module"
    : (labels[k] ?? k.charAt(0).toUpperCase() + k.slice(1));
}
const labels: Record<string, string> = {
  gpuWidthMM: "Maximum GPU width",
  gpuThicknessMM: "Maximum GPU thickness",
  atxGpuMM: "GPU length with ATX PSU",
  maxPsuMM: "Maximum PSU depth",
  depthMM: "PSU depth",
  sideRadiators: "Side radiators",
  m2Slots: "M.2 storage slots",
  ssdBays: "Dedicated 2.5-inch bays",
  hddBays: "Dedicated 3.5-inch bays",
  comboBays: "Shared 2.5 / 3.5-inch bays",
  driveBays: "Drive bay sizes",
  sataPorts: "SATA ports",
  bay: "Drive bay",
  rpm: "Spindle speed (RPM)",
  includedFans: "Factory case fans",
  packageType: "CPU packaging",
  stockCooler: "Cooler with this listing",
  boxedCooler: "Standard retail box cooler",
  gpuMM: "GPU clearance",
  coolerMM: "Cooler clearance",
  topRadiators: "Top radiators",
  maxGB: "Maximum memory",
  recommendedPSU: "Recommended PSU",
  pcie8Pin: "8-pin PCIe plugs",
  minimumPSU: "Minimum PSU",
  families: "CPU families",
  formats: "Board sizes",
  sockets: "CPU sockets",
  DDR: "Memory type",
  GB: "Video memory",
  slots: "Memory slots",
  sticks: "Modules",
};
export function display(key: string, value: unknown) {
  const text = Array.isArray(value) ? value.join(", ") : String(value);
  if (!text) return "Unverified";
  if (key === "DDR") return "DDR" + text;
  if (
    [
      "sideRadiators", "depthMM", "maxPsuMM", "atxGpuMM", "gpuThicknessMM", "gpuWidthMM",
      "length",
      "width",
      "height",
      "thickness",
      "gpuMM",
      "coolerMM",
      "topRadiators",
      "radiator",
    ].includes(key)
  )
    return text + " mm";
  if (["minimumPSU", "recommendedPSU", "output"].includes(key))
    return text + " W";
  if (["GB", "maxGB"].includes(key)) return text + " GB";
  return text;
}
