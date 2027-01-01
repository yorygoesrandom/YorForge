import products from "./data/ram.json" with {type:"json"};
import type {Build} from "./catalog.ts";

export type Kit = typeof products[number];
export type Memory = Kit & {kits?:Kit[]; totalGB?:number};
export const kitsOf = (ram?:Memory) => ram?.kits ?? (ram ? [ram] : []);
export const memoryGB = (ram:Memory) => ram.totalGB ?? ram.specs.sticks*ram.specs.GB;

export function cpuMemory(cpu:Build["cpus"]) {
  switch(cpu?.specs.family) {
    case "Ryzen 3000G": return 64;
    case "Ryzen 5000":
    case "Ryzen 7000":
    case "Core 12th Gen": return 128;
    case "Core 13th Gen":
    case "Core 14th Gen": return 192;
    case "Ryzen 8000":
    case "Ryzen 9000":
    case "Core Ultra 200S": return 256;
    default: return undefined;
  }
}

export function packMemory(kits:Kit[]):Memory|undefined {
  if(kits.length<2) return kits[0];
  const first=kits[0], totalGB=kits.reduce((n,k)=>n+k.specs.GB*k.specs.sticks,0);
  const sticks=kits.reduce((n,k)=>n+k.specs.sticks,0);
  const speeds=new Set(kits.map(k=>k.specs.speed));
  return {...first,kits:[...kits],totalGB,id:kits.map(k=>k.id).join("~"),
    brand:"RAM",name:totalGB+" GB · "+sticks+" sticks · "+kits.length+" kits",color:"Combined",
    price:kits.reduce((n,k)=>n+k.price,0),watts:kits.reduce((n,k)=>n+k.watts,0),
    specs:{...first.specs,sticks,speed:speeds.size===1?first.specs.speed:"Mixed speeds"}};
}

export function resolveMemory(id:string) {
  const ids=id.split("~");
  if(ids.length>4) return;
  const kits:Kit[]=[];
  for(const token of ids){
    const kit=products.find(k=>k.id===token);
    if(!kit) return;
    kits.push(kit);
  }
  return packMemory(kits);
}
