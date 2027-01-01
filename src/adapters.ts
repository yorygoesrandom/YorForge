import type {Build} from "./catalog.ts";
import {owned,toggleOwned} from "./ownership.ts";

export const adapterKeys=["wifi","bluetooth"] as const;
export type AdapterKey=typeof adapterKeys[number];
export const adapters={
  wifi:{id:"usb-wn725n",name:"TL-WN725N",category:"Wi-Fi",brand:"TP-Link",price:289,watts:0,
    detail:"2.4 GHz · up to 150 Mbps",source:"https://ecommerce.datablitz.com.ph/products/tp-link-150mbps-wi-fi-usb-adapter-tl-wn725n"},
  bluetooth:{id:"usb-ub500",name:"UB500",category:"Bluetooth",brand:"TP-Link",price:325,watts:0,
    detail:"Bluetooth 5.0 · audio and peripherals",source:"https://dynaquestpc.com/collections/new-arrivals/products/tplink-ub500-bluetooth-5-0-nano-usb-adapter"}
};
export type Adapter=typeof adapters[AdapterKey];
export type Wireless=Partial<typeof adapters>;
export function wireless(pc:Build):Wireless{
  return Object.fromEntries(adapterKeys.filter(k=>pc[k]).map(k=>[k,pc[k]]));
}
export function adapterIds(pc:Build,local=false):Partial<Record<AdapterKey,string>>{
  return Object.fromEntries(adapterKeys.filter(k=>pc[k]).map(k=>[k,(local && owned(pc[k]!)?"!":"")+pc[k]!.id]));
}
export function readAdapter(id:string,local:boolean){
  return adapterKeys.find(k=>id===adapters[k].id || local && id==="!"+adapters[k].id);
}
export function restoreAdapter(k:AdapterKey,id:string){
  return id==="!"+adapters[k].id ? toggleOwned(adapters[k]) : adapters[k];
}
