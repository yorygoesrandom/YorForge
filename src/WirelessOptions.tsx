import { Wifi, Bluetooth } from "lucide-react";
import { adapterKeys, adapters, type AdapterKey } from "./adapters";
import { money, type Build } from "./catalog";
import { owned, toggleOwned } from "./ownership";
import { exceedsLimit } from "./budgetLimits";

export function WirelessOptions({pc,total,limit,apply}:{pc:Build;total:number;limit:number;apply:(pc:Build)=>void}) {
  function select(k:AdapterKey, mode:"buy"|"owned"|"remove"){
    const next={...pc};
    if(mode==="remove") delete next[k];
    else next[k]=mode==="owned"?toggleOwned(adapters[k]):adapters[k];
    apply(next);
  }
  const board=pc.motherboards?.name;
  return <details className="usb-options">
    <summary>Wi-Fi &amp; Bluetooth <span>Optional · {adapterKeys.filter(k=>pc[k]).length} selected</span></summary>
    <p>{board && /wi[ -]?fi/i.test(board) ? "Your board name suggests built-in Wi-Fi. Check whether it includes Bluetooth too." : "Check your motherboard for built-in wireless first."} Each adapter needs one free USB-A port. Verify drivers and pricing before purchase.</p>
    {adapterKeys.map(k=>{
      const part=adapters[k], current=pc[k], Icon=k==="wifi"?Wifi:Bluetooth;
      const blocked=exceedsLimit(limit,total,total+part.price);
      return <div className="usb-option" key={k}>
        <Icon size={19}/>
        <div><strong>{part.category} · {money(part.price)}</strong>
          <p><a href={part.source} target="_blank" rel="noreferrer">TP-Link {part.name}</a> · {part.detail}</p>
          {!current && blocked && <small>Over budget by {money(total+part.price-limit)}</small>}
        </div>
        <div className="usb-actions">
          {current ? <>
            <label><input type="checkbox" checked={owned(current)} onChange={e=>select(k,e.target.checked?"owned":"buy")}/> Already owned</label>
            <button aria-label={"Remove "+part.category+" adapter"} onClick={()=>select(k,"remove")}>Remove</button>
          </> : <>
            <button className="chosen" aria-label={"Add "+part.category+" adapter"} disabled={blocked} onClick={()=>select(k,"buy")}>Add</button>
            <button aria-label={"Add owned "+part.category+" adapter"} onClick={()=>select(k,"owned")}>Add as owned</button>
          </>}
        </div>
      </div>;
    })}
  </details>;
}

export function WirelessList({pc}:{pc:Build}){
  return <>{adapterKeys.map(k=>{
    const p=pc[k];
    return p && <div className="usb-line" key={k}><span>{p.category} · TP-Link {p.name}</span><b>{owned(p)?"Owned":money(p.price)}</b></div>;
  })}</>;
}
