import { money, type Build, type Key, type Part } from "./catalog.ts";
import { withPick } from "./drives.ts";

export function budgetValue(text:string) {
  const digits = text.replace(/[₱,\s]/g,"");
  return /^\d+$/.test(digits) && Number.isSafeInteger(Number(digits)) ? Number(digits) : 0;
}
export function projectedCost(build:Build,category:Key,part:Part,slot?:number) {
  return Object.values(withPick(build,category,part,slot)).reduce((sum,p)=>sum+(p?.price??0),0);
}
export function exceedsLimit(limit:number,current:number,next:number) {
  return limit>0 && next>limit && next>current;
}

export function budgetBalance(limit:number,total:number) {
  if (!limit) return "";
  const remaining = limit-total;
  return money(Math.abs(remaining)) + (remaining<0 ? " over budget" : " left");
}
