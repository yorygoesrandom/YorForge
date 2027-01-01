import { useState } from "react";
import { Wallet } from "lucide-react";
import { money } from "./catalog";
import { budgetBalance, budgetValue } from "./budgetLimits";
import "./manualBudget.css";

const key="yorforge.manualBudget.v1";
export function useManualBudget(){
  const [limit,setLimit]=useState(()=>{
    try { return budgetValue(localStorage.getItem(key)??""); } catch { return 0; }
  });
  const [temporary,setTemporary]=useState(false);
  function change(n:number){
    setLimit(n);
    try {
      if(n) localStorage.setItem(key,String(n));
      else localStorage.removeItem(key);
      setTemporary(false);
    } catch { setTemporary(true); }
  }
  return {limit,change,temporary};
}

export function ManualBudget({total,budget,ownedValue}:{total:number;ownedValue:number;budget:ReturnType<typeof useManualBudget>}) {
  const {limit,change,temporary}=budget;
  const left=limit-total;
  return <div className="manual-budget" data-over={!!limit && left<0}>
    <label htmlFor="manual-cap"><Wallet size={17}/> Maximum budget</label>
    <div className="budget-field"><span>₱</span>
      <input id="manual-cap" inputMode="numeric" autoComplete="off" placeholder="No limit"
        value={limit || ""}
        onFocus={e=>e.target.select()}
        onChange={e=>{
          const raw=e.target.value;
          if(!raw.trim() || budgetValue(raw)) change(budgetValue(raw));
        }}/>
      {limit>0 && <b aria-hidden="true">{limit.toLocaleString("en-PH")}</b>}
      {limit>0 && <button type="button" onClick={()=>change(0)}>Clear</button>}
    </div>
    {ownedValue>0 && <small>Parts value {money(total+ownedValue)} · Already owned −{money(ownedValue)}</small>}
    {limit>0 && <>
      <progress aria-label="Budget used" value={Math.min(total,limit)} max={limit}/>
      <div className="budget-stats" aria-live="polite"><span>{ownedValue ? "Purchase total "+money(total) : money(total)+" selected"}</span>
        <b>{budgetBalance(limit,total)}</b>
      </div>
      {left<0 && <small>Remove parts or choose cheaper replacements to get back within budget.</small>}
    </>}
    {!limit && ownedValue>0 && <div className="budget-stats" aria-live="polite">Purchase total <b>{money(total)}</b></div>}
    {temporary && <small>Budget changes only last until you reload.</small>}
  </div>;
}
