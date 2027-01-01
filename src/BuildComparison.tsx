import {withDesk} from "./deskSetup";
import { memoryGB } from "./memory.ts";
import {useEffect,useRef,useState} from "react";
import {keys,money,type Build} from "./catalog";
import type {recommend, Preferences} from "./recommend";

type Results = ReturnType<typeof recommend>;
type Pick = Results["results"][number];

export function BuildComparison({picks,data,q,close,choose,existing}:{
  picks:Pick[]; data:Results; q:Preferences; close:()=>void;
  choose:(pc:Build)=>void; existing:boolean;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [only,setOnly]=useState(false);
  useEffect(()=>{dialog.current?.showModal()},[]);
  const lowest=Math.min(...picks.map(p=>p.combined));
  const rows: [string,(p:Pick)=>string][]=[
    ["Total cost",p=>money(p.combined)],
    ["Above lowest",p=>p.combined===lowest?"Lowest price":"+"+money(p.combined-lowest)],
    ["Budget left",p=>money(q.budget-p.combined)],
    ["Value rank",p=>"#"+p.valueRank+" of "+data.results.length],
    [data.useFps?"Reference FPS":"Workload points",p=>p.performance.toFixed(1)],
    ...(data.useFps ? [["GPU score",(p:Pick)=>p.performanceScore.toFixed(1)+"/100"] as [string,(p:Pick)=>string]]:[]),
    [data.useFps?"FPS per ₱1,000":"Points per ₱1,000",p=>p.perThousand.toFixed(3)],
    ["Upgrade potential",p=>p.upgrade.label+" · "+p.upgrade.score+"/100"],
    ["Free RAM slots",p=>p.upgrade.freeSlots+" of "+p.pc.motherboards.specs.slots],
    ["RAM capacity left",p=>p.upgrade.capacityLeft+" GB"],
    ["Above PSU recommendation",p=>p.upgrade.margin+" W"],
    ["Higher-core CPU options",p=>p.pc.cpus.specs.socket+" · "+p.upgrade.paths],
    ["Style match",p=>p.appearance+"/100"],
    [data.useFps?"FPS per watt":"Points per watt",p=>p.perWatt.toFixed(3)],
    ["Estimated draw",p=>p.report.watts+" W"],
    ["Recommended PSU",p=>p.report.recommended+" W"],
    ["Memory",p=>memoryGB(p.pc.ram)+" GB"],
    ["Drive models",p=>p.pc.storage.drives?.map(d=>d.name).join(" + ") ?? p.pc.storage.name],
    ["Drive type",p=>p.pc.storage.specs.interface],
    ["Drive capacity",p=>p.pc.storage.specs.capacity],
    ["Cooling",p=>p.pc.coolers.specs.type],
  ];
  for(const key of keys) {
    const label=picks.find(p=>p.pc[key])?.pc[key]?.category ?? "Graphics";
    rows.push([label,p=>{
      const part=p.pc[key];
      return part ? part.brand+" "+part.name+" · "+part.color+" · "+money(part.price) : "Integrated graphics";
    }]);
  }
  if(q.peripherals) rows.push(["Tower",p=>money(p.report.total)],
    ["Accessories",p=>p.extras.map(x=>x.name+" · "+money(x.price)).join(" + ")]);
  return <dialog className="build-compare" ref={dialog} aria-label="Compare builds" onClose={close}>
    <div className="bc-tools">
      <strong>Compare builds · {q.profile || q.use}</strong>
      <button onClick={()=>dialog.current?.close()}>Close</button>
    </div>
    <div className="bc-tools">
      <label><input type="checkbox" checked={only} onChange={e=>setOnly(e.target.checked)}/> Differences only</label>
      <span>{data.useFps ? q.resolution+" Ultra · "+q.render+" · GPU reference" : "Estimated workload fit out of 100"}</span>
    </div>
    <div className="bc-scroll" tabIndex={0}>
      <table><thead><tr><th scope="col">Build</th>{picks.map(p=><th scope="col" key={p.title}>{p.title}
        {data.overall?.title===p.title && <small>Best Overall</small>}
        {p.valueRank===1 && <small>Best Value</small>}
      </th>)}</tr></thead>
      <tbody>{rows.map(([name,get],i)=>{
        const values=picks.map(get);
        const differs=new Set(values).size>1;
        if(only && !differs) return null;
        return <tr key={i} data-diff={differs}><th scope="row">{name}</th>
          {values.map((v,j)=><td key={j}>{v}</td>)}</tr>;
      })}
      <tr><th scope="row">Actions</th>{picks.map(p=><td key={p.title}>
        <button onClick={()=>{dialog.current?.close();choose(withDesk(p.pc,p.extras))}}>{existing?"Replace & review":"Use & review"}</button>
      </td>)}</tr></tbody></table>
    </div>
  </dialog>
}
