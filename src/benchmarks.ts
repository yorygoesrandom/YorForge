import type { Build } from "./catalog";
// Tom's Hardware GPU hierarchy 2026, current Ultra tables. Columns in resolution order.
export const source =
  "https://www.tomshardware.com/reviews/gpu-hierarchy%2C4388.html";
export const resolutions = ["1080p", "1440p", "4K"] as const;
export const modes = ["Raster", "Ray tracing"] as const;
type Card = Required<Build>["gpus"];
type Row = {
  gb: number;
  raster: [number, number, number];
  rt: [number, number, number];
};
const records: Record<string, Row> = {
  "Arc B570": { gb: 10, raster: [63.5, 44.3, 19.6], rt: [19.8, 13.1, 3.3] },
  "Arc B580": { gb: 12, raster: [71.5, 50.7, 27.6], rt: [34.9, 23.1, 3.8] },
  // The $249 launch RTX 3050 row is the original 8 GB card only.
  "RTX 3050": { gb: 8, raster: [44.6,29.8,12.6], rt:[19.6,12.6,4.5] },
  "RTX 5050": { gb: 8, raster: [69.3, 45.2, 17], rt: [31.2, 18.7, 6.2] },
  "RTX 5060": { gb: 8, raster: [88.5, 59.8, 21.8], rt: [40.9, 24.6, 6.8] },
  "RTX 5060 Ti": {
    gb: 16,
    raster: [105.2, 73.4, 40.2],
    rt: [56.2, 38.9, 20.6],
  },
  "RTX 5070": { gb: 12, raster: [132.6, 96.4, 54.3], rt: [74.1, 51.5, 22.7] },
  "RTX 5070 Ti": {
    gb: 16,
    raster: [155.4, 116.8, 68.6],
    rt: [90.4, 66.2, 36.7],
  },
  "RTX 5080": { gb: 16, raster: [166.9, 128.3, 77.4], rt: [98.3, 74, 42.1] },
  "RTX 5090": {
    gb: 32,
    raster: [203.8, 167.3, 110.8],
    rt: [125.7, 100.8, 64.1],
  },
  "RX 9060 XT": { gb: 16, raster: [98.3, 67.3, 35.2], rt: [45.3, 31, 14.9] },
  "RX 9070 XT": {
    gb: 16,
    raster: [156.6, 116.5, 65.8],
    rt: [77.8, 55.5, 30.1],
  },
};
export function referenceLeader(resolution: string, render: string) {
  const column = resolutions.findIndex(r=>r===resolution);
  if (column < 0) return undefined;
  const mode = render === "Raster" ? "raster" : "rt";
  return Object.entries(records).map(([model,row])=>({model,fps:row[mode][column]}))
    .sort((a,b)=>b.fps-a.fps)[0];
}

export function benchmark(card?: Card) {
  const model = card?.name.match(
    /\b(?:(?:RTX|RX) \d{4}|Arc B\d{3})(?: Ti| XT| SUPER)*\b/i,
  )?.[0];
  if (!model || !card || records[model]?.gb !== card.specs.GB) return;
  return { model, ...records[model] };
}
export function simulate(fps: number, cap: number) {
  const rate = cap > 0 ? Math.min(fps, cap) : fps;
  return { rate, frameMs: 1000 / rate };
}
