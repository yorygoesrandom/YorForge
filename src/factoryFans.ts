import cases from "./data/cases.json" with {type:"json"};
import { mountPlan } from "./chassis.ts";
import type { Build } from "./catalog.ts";

type Fans = NonNullable<Build["fans"]>;
export function adequateFans(name:string, radiator=false) {
  const mounts = mountPlan(name,0,radiator);
  return mounts.filter(m=>m.stock && !m.exhaust && m.face!=="Shroud").length >= 2 &&
    mounts.some(m=>m.stock && m.exhaust);
}

// Count means purchased fans. The chassis supplies the actual mounts and sizes.
export const factoryOptions: Fans[] = cases.filter(c=>adequateFans(c.name)).map(c=>({
  id:"factory-"+c.id, name:"Factory fans only", brand:c.brand, category:"Case Fans",
  model:c.model, image:c.image, source:c.source, color:c.color, price:0,
  watts:mountPlan(c.name,0,false).length*5,
  specs:{count:0,size:"Factory layout",lighting:"Factory"}
}));
const options = new Map(factoryOptions.map(f=>[f.id.slice(8),f]));
export const factoryFans = (box:Build["cases"])=> box && options.get(box.id);
export const isFactory = (p?:{id:string})=>!!p?.id.startsWith("factory-");
export function syncFans(pc:Build) {
  if (!isFactory(pc.fans)) return pc;
  const next={...pc};
  const fans=factoryFans(pc.cases);
  if (fans) next.fans=fans;
  else delete next.fans;
  return next;
}
