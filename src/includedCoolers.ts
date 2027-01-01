import cpus from "./data/cpus.json" with {type:"json"};
import type { Build } from "./catalog.ts";

type Cooler = NonNullable<Build["coolers"]>;
const profiles = [
  {name:"Wraith Stealth", model:"included-stealth", sockets:["AM4","AM5"], height:55, size:"92 mm"},
  {name:"Wraith Prism", model:"included-prism", sockets:["AM5"], height:100, size:"92 mm"},
  {name:"Laminar RM2", model:"included-rm2", sockets:["LGA1851"], height:47, size:"Up to 100 mm assembly"},
];

// Bind the zero-cost item to the exact listing, never to a socket or retail-box assumption.
export const bundledCoolers: Cooler[] = cpus.flatMap(cpu => {
  const profile = profiles.find(p => cpu.specs.stockCooler === "Includes " + p.name &&
    p.sockets.includes(cpu.specs.socket));
  if (!profile) return [];
  const {name,model,height,size} = profile;
  return [{
    id:"included-"+cpu.id, name:name+" (included)", brand:cpu.brand, category:"CPU Cooler",
    price:0, watts:5, image:"/products/"+model+".webp", source:cpu.source, model, color:"Black",
    specs:{type:"Air",sockets:[cpu.specs.socket],fans:1,height,size},
  }];
});
const byCPU = new Map(bundledCoolers.map(p=>[p.id.slice("included-".length),p]));
export const includedCooler = (cpu:Build["cpus"]) => cpu && byCPU.get(cpu.id);
export const isIncluded = (part?:{id:string}) => !!part?.id.startsWith("included-");

export function syncIncluded(pc:Build):Build {
  if (!isIncluded(pc.coolers)) return pc;
  const next = {...pc};
  const cooler = includedCooler(pc.cpus);
  if (cooler) next.coolers = cooler;
  else delete next.coolers;
  return next;
}
