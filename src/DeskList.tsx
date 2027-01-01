import {money,type Build} from "./catalog";
import {withDesk} from "./deskSetup";

export function DeskList({pc,apply}:{pc:Build;apply?:(pc:Build)=>void}) {
  if(!pc.desk) return null;
  const {items,price}=pc.desk;
  return <details className="usb-options desk-list" open>
    <summary>Accessories · {money(price)}</summary>
    {items.map(p=><div className="usb-line" key={p.source}>
      <a href={p.source} target="_blank" rel="noreferrer">{p.type} · {p.name}</a>
      <b>{money(p.price)}</b>
      {apply && <button aria-label={"Remove "+p.name} onClick={()=>apply(withDesk(pc,items.filter(x=>x!==p)))}>Remove</button>}
    </div>)}
  </details>;
}
