import type { Key } from "./catalog";
export function specLabel(k: string, category: Key) {
  return k === "GB" && category === "ram"
    ? "Per module"
    : (labels[k] ?? k.charAt(0).toUpperCase() + k.slice(1));
}
const labels: Record<string, string> = {
  gpuMM: "GPU clearance",
  coolerMM: "Cooler clearance",
  topRadiators: "Top radiators",
  maxGB: "Maximum memory",
  recommendedPSU: "Recommended PSU",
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
