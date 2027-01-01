import desk from "./data/desk.json" with {type:"json"};
import {accessoryId} from "./lifecycle.ts";
import type {Build} from "./catalog.ts";

export type DeskItem=typeof desk[number];
export type DeskSetup={id:string;items:DeskItem[];price:number;watts:0};
const byId=new Map(desk.map(item=>[accessoryId(item.source),item]));

export function withDesk(pc:Build,items:DeskItem[]):Build {
  const next={...pc};
  if(!items.length) delete next.desk;
  else next.desk={
    id:"desk-"+items.map(item=>accessoryId(item.source)).join("~"),
    items:[...items],price:items.reduce((sum,item)=>sum+item.price,0),watts:0
  };
  return next;
}

// Recover names, prices and links from the local catalog only.
export function restoreDesk(id:string){
  if(typeof id!=="string" || !id.startsWith("desk-") || id.length>160) return;
  const items:DeskItem[]=[];
  const types=new Set<string>();
  for(const token of id.slice(5).split("~")){
    const p=byId.get(token);
    if(!p || types.has(p.type)) return;
    items.push(p);
    types.add(p.type);
  }
  if(types.has("Keyboard + mouse") && (types.has("Keyboard") || types.has("Mouse"))) return;
  if(types.has("Headset") && items.some(p=>p.includesHeadset)) return;
  return withDesk({},items).desk;
}
