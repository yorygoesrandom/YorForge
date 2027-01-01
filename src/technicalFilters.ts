import type {Key,Part,Build,Drive} from "./catalog.ts";
import {memoryGB} from "./memory.ts";
import {driveGB} from "./drives.ts";
import {includedCooler} from "./includedCoolers.ts";

type Value=string|number;
type Field={
  id:string; label:string; unit?:string; mode?:"min"|"max";
  read?:(p:Part)=>Value|undefined;
};
export type Filters=Record<string,string>;

const socket={id:"socket",label:"CPU socket"};
const ddr={id:"DDR",label:"Memory type"};
const min=(id:string,label:string,unit=""):Field=>({id,label,unit,mode:"min"});
const max=(id:string,label:string,unit=" mm"):Field=>({id,label,unit,mode:"max"});
const lighting={id:"lighting",label:"Lighting"};
export const fields:Record<Key,Field[]>={
  cpus:[socket,{id:"family",label:"Processor family"},min("cores","Minimum cores"),
    {id:"packageType",label:"Package"},
    {id:"bundle",label:"Stock cooler",read:p=>"cores" in p.specs && includedCooler(p as Build["cpus"]) ? "Confirmed included" :
      "stockCooler" in p.specs && p.specs.stockCooler==="Not included" ? "Not included" : "Check with seller"}],
  gpus:[min("GB","Minimum VRAM"," GB"),max("length","Max card length"),max("thickness","Max thickness"),
    max("recommendedPSU","Max recommended PSU"," W"),{id:"fans",label:"Fan count"}],
  motherboards:[socket,{id:"format",label:"Board size"},ddr,min("slots","Minimum RAM slots"),
    min("maxGB","RAM support at least"," GB"),min("m2Slots","Minimum M.2 slots"),min("sataPorts","Minimum SATA ports")],
  ram:[ddr,{id:"kitGB",label:"Kit capacity",unit:" GB",read:p=>"sticks" in p.specs?memoryGB(p as NonNullable<Build["ram"]>):undefined},
    {id:"sticks",label:"Sticks per kit"},{id:"speed",label:"Memory speed"}],
  storage:[{...min("driveGB","Minimum capacity"),read:p=>"capacity" in p.specs?driveGB(p as Drive):undefined},
    {id:"bay",label:"Drive bay"},{id:"rpm",label:"HDD speed",unit:" RPM"}],
  psus:[min("output","Minimum power"," W"),{id:"format",label:"PSU size"},max("depthMM","Max depth")],
  cases:[{id:"formats",label:"Fits motherboard"},min("gpuMM","GPU clearance at least"," mm"),
    min("coolerMM","Cooler clearance at least"," mm"),{id:"topRadiators",label:"Top radiator",unit:" mm"},
    {id:"driveBays",label:"Fits drive bay"}],
  coolers:[{id:"sockets",label:"Fits CPU socket"},max("height","Max air cooler height"),
    {id:"radiator",label:"AIO radiator",unit:" mm"},{id:"fans",label:"Fan count"},lighting],
  fans:[{id:"count",label:"Fans per pack"},lighting]
};

function values(p:Part,f:Field):Value[]{
  const raw=f.read?f.read(p):Reflect.get(p.specs,f.id);
  return (Array.isArray(raw)?raw:[raw]).filter(v=>typeof v==="number" || typeof v==="string" && v!=="");
}
export function optionsFor(parts:Part[],f:Field){
  const choices=[...new Set(parts.flatMap(p=>values(p,f)))];
  return choices.sort((a,b)=>String(a).localeCompare(String(b),"en",{numeric:true})).map(v=>({
    value:String(v), label:f.id==="DDR" ? "DDR"+v :
      f.id==="driveGB" ? (Number(v)%1000===0 ? Number(v)/1000+" TB" : v+" GB") :
      f.id==="count" && v===0 ? "Factory only" : v+(f.unit??"")
  }));
}
export function matchesTechnical(p:Part,key:Key,filters:Filters){
  return fields[key].every(f=>{
    const wanted=filters[f.id];
    return !wanted || values(p,f).some(v=>f.mode==="min" ? Number(v)>=Number(wanted) :
      f.mode==="max" ? Number(v)<=Number(wanted) : String(v)===wanted);
  });
}
