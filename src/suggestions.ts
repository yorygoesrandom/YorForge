import {availability, type Build, type Key, type Part} from "./catalog.ts";
import {check} from "./check.ts";
import {withPick} from "./drives.ts";
import {offersFor} from "./retailers.ts";
import {isCurrentCandidate} from "./lifecycle.ts";

export function previewParts(build:Build, category:Key, slot?:number) {
  const cache = new Map<Part,ReturnType<typeof check>>();
  return (part:Part)=>{
    let result=cache.get(part);
    if (!result) {
      result=check(withPick(build,category,part,slot));
      cache.set(part,result);
    }
    return result;
  };
}

export function suggestParts(parts:Part[], preview:ReturnType<typeof previewParts>, limit:number, selected?:Part) {
  if(!limit) return [];
  const seen=new Set<string>();
  return parts.filter(p=>{
    if(p.id===selected?.id || availability[p.id] || !isCurrentCandidate(p)) return false;
    const offers=offersFor(p.source);
    if(offers && !offers.some(o=>o.available)) return false;
    const report=preview(p);
    return report.total<=limit && !report.errors.length;
  }).sort((a,b)=>{
    const x=preview(a),y=preview(b);
    return x.warnings.length-y.warnings.length || x.total-y.total || a.name.localeCompare(b.name);
  }).filter(p=>{
    const model=p.brand+" "+p.name.trim();
    if(seen.has(model)) return false;
    seen.add(model);
    return true;
  }).slice(0,3);
}

export function cheaperParts(parts:Part[], preview:ReturnType<typeof previewParts>, build:Build, selected:Part) {
  const before=check(build);
  const options=parts.filter(p=>p.price<selected.price &&
    preview(p).total<before.total &&
    preview(p).missing.every(key=>before.missing.includes(key)));
  return suggestParts(options,preview,Infinity,selected);
}
