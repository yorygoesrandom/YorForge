import type {Key,Part,Drive} from "./catalog.ts";
import {packDrives,resolvePart} from "./drives.ts";
import {packMemory,type Kit} from "./memory.ts";

type Priced={price:number;ownedPrice?:number};
export function owned(p:Priced) {
  return !("kits" in p || "drives" in p) && p.ownedPrice!==undefined;
}
export function toggleOwned<T extends Priced>(p:T):T {
  if(owned(p)){
    const copy={...p,price:p.ownedPrice!};
    delete copy.ownedPrice;
    return copy;
  }
  return p.price>0 ? {...p,ownedPrice:p.price,price:0} : p;
}
function units(p:Part):Part[]{
  if("drives" in p && p.drives) return p.drives;
  if("kits" in p && p.kits) return p.kits;
  return [p];
}
export function ownershipLabel(p:Part){
  const list=units(p), count=list.filter(owned).length;
  return !count ? "" : count===list.length ? "Owned" : count+" of "+list.length+" owned";
}
// Local saves retain a flag per unit. Always recover prices from the catalog.
export function localId(p:Part){
  return units(p).map(u=>(owned(u)?"!":"")+u.id).join("~");
}
export function localPart(key:Key,id:string){
  if(typeof id!=="string") return;
  const tokens=id.split("~");
  const part=resolvePart(key,tokens.map(t=>t.replace(/^!/,"")).join("~"));
  if(!part) return;
  const list=units(part);
  if(list.length!==tokens.length) return;
  const marked=list.map((p,i)=>tokens[i].startsWith("!")?toggleOwned(p):p);
  if(key==="ram") return packMemory(marked as Kit[]);
  if(key==="storage") return packDrives(marked as Drive[]);
  return marked[0];
}

// Count physical units once, even when a packed selection mixes owned and new items.
export function purchaseTotals(parts:(Part | import("./adapters.ts").Adapter | import("./deskSetup.ts").DeskSetup)[]) {
  let total=0, ownedValue=0;
  for(const part of parts) {
    for(const unit of "items" in part ? part.items : "detail" in part ? [part] : units(part)){
      const item:Priced=unit;
      if(owned(item)) ownedValue+=item.ownedPrice!;
      else total+=item.price;
    }
  }
  return {total,ownedValue,catalogTotal:total+ownedValue};
}
