import { memoryGB } from "./memory.ts";
import { useState } from "react";
import { completeBuild } from "./recommend";
import { Sparkles, Bookmark, Link2, Undo2, Redo2, X, GraduationCap } from "lucide-react";
import { availableCatalog as catalog, requiredKeys, keys, money, type Build, type Key } from "./catalog";
import { encodeParts, sharePrefix } from "./buildSession";
import { check } from "./check";
import { benchmark } from "./benchmarks";
import "./workshopTools.css";

export function Share({pc}: {pc: Build}) {
  const [link, show] = useState("");
  const [copied, mark] = useState(false);
  return <div className="share-box">
    <button onClick={async () => {
      if (link) { show(""); return; }
      const url = location.href.split("#")[0].split("?")[0] + sharePrefix + encodeParts(pc);
      show(url);
      mark(false);
      try { await navigator.clipboard.writeText(url); mark(true); } catch { /* manual copy */ }
    }}><Link2 /> Share parts</button>
    {link && <div role="status">
      <label>{copied ? "Link copied" : "Copy this link"} · Parts only
        <input aria-label="Build link" readOnly value={link} onFocus={e => e.target.select()} />
      </label>
      <button aria-label="Close sharing" onClick={() => show("")}><X /></button>
    </div>}
  </div>;
}

const tourKey = "yorforge.tour.v1";
type Completion=ReturnType<typeof completeBuild>;
export function BuilderTools({pc, undo, redo, select, review, saved, budget, apply}: {
  budget:number; apply:(next:Build)=>void;
  pc: Build; undo?: () => void; redo?: () => void; select: (k: Key) => void;
  review: () => void; saved: boolean;
}) {
  const [tour, setTour] = useState(() => {
    try { return !localStorage.getItem(tourKey) && !Object.keys(pc).length; } catch { return false; }
  });
  const next = requiredKeys(pc).find(k => !pc[k]);
  const [open,preview]=useState(false);
  const [result,update]=useState<Completion>();
  function finish() {
    setTour(false);
    try { localStorage.setItem(tourKey,"done"); } catch { /* optional */ }
  }
  return <section className="work-tools" aria-label="Build tools">
    <div>
      {next && <button className="complete-action" aria-expanded={open}
        onClick={()=>{update(open ? undefined : completeBuild(pc,budget));preview(!open);finish()}}>
        <Sparkles size={16}/> Auto Complete My Build
      </button>}
      <button disabled={!undo} onClick={undo}><Undo2 /> Undo</button>
      <button disabled={!redo} onClick={redo}><Redo2 /> Redo</button>
      <button aria-expanded={tour} onClick={() => tour ? finish() : setTour(true)}>
        <GraduationCap /> Quick tour
      </button>
      <span><Bookmark /> {saved ? "Autosave on" : "Session only"}</span>
    </div>
    {open && next && result && <section className="completion-preview" aria-live="polite">
      {result.pc ? <>
        <strong>Keep your selections and add {result.added.length} {result.added.length===1?"part":"parts"}</strong>
        <p>Low-cost compatible options for the empty slots. No performance target is assumed.</p>
        {result.added.map(k=>{
          const part=result.pc[k];
          if(!part) return null;
          return <div key={k}><small>{part.category}</small><div>{part.brand} {part.name} · {part.color}</div><b>{money(part.price)}</b></div>;
        })}
        {!result.pc.gpus && <p>Uses the processor’s integrated graphics.</p>}
        {result.warnings.map(w=><p className="text-amber-200" key={w}>{w}</p>)}
        <p>Adding {money(result.extra)} · <b>{money(result.total)} total</b>{budget>0 && " · "+money(budget-result.total)+" left"}</p>
        <button className="primary" onClick={()=>{preview(false);apply(result.pc)}}>Apply missing parts</button>
      </> : <p>{result.error}</p>}
      <button onClick={()=>preview(false)}>Cancel</button>
    </section>}
    {tour && <div className="tour-step">
      <div aria-live="polite">
        <b>{next ? "Step " + (1 + requiredKeys(pc).filter(k=>pc[k]).length) + " of " + requiredKeys(pc).length + " · " + catalog[next][0].category : "Review your PC"}</b>
        <p>{!next ? "Check the fit and power report, then open your PC in 3D." :
          !pc.cpus ? "Start with the processor. Choose a card below and press Select. You can undo any pick." :
          next === "gpus" ? "Choose a graphics card for your games or apps. Tap a product photo for details." :
          next === "motherboards" ? "Turn on Only show compatible choices to match your processor’s socket." :
          "Follow Yory’s tip below and choose a part. Use the heart to keep an option for later."}</p>
      </div>
      <button onClick={() => next ? select(next) : (finish(), review())}>{next ? "Show options" : "Review parts"}</button>
      <button className="plain" onClick={finish}>End tour</button>
    </div>}
  </section>;
}

export function Upgrades({pc, apply}: {pc: Build; apply: (b: Build) => void}) {
  const [budget, setBudget] = useState("15000");
  const base = benchmark(pc.gpus);
  const ceiling = Math.max(0, Number(budget));
  const gpu = catalog.gpus.flatMap(card => {
    const fps = benchmark(card)?.raster[1];
    const extra = card.price - (pc.gpus?.price ?? 0);
    if (!fps || (base && fps < base.raster[1]*1.1) || extra > ceiling) return [];
    return [{ part: card, extra, gain: base ? Math.round((fps/base.raster[1]-1)*100) : fps,
      next: { ...pc, gpus: card } }];
  }).sort((a,b) => b.gain-a.gain || a.extra-b.extra);
  const memory = catalog.ram.flatMap(part => {
    const extra = part.price - pc.ram!.price;
    const gain = part.specs.sticks * part.specs.GB;
    return gain > memoryGB(pc.ram!) && extra <= ceiling ? [{part, extra, gain, next: {...pc,ram:part}}] : [];
  }).sort((a,b) => a.extra-b.extra || b.gain-a.gain);
  const fits = ({next}: {next: Build}) => {
    const result = check(next);
    return result.ok && next.psus!.specs.output >= result.recommended &&
      !result.warnings.some(w => !check(pc).warnings.includes(w));
  };
  const picks = [gpu.find(fits),memory.find(fits)];
  return <details className="upgrade-box">
    <summary>Find compatible upgrades</summary>
    <label>Maximum increase in build price (₱)
      <input type="number" min="0" value={budget} onChange={e => setBudget(e.target.value)} />
    </label>
    <p>Compares replacement prices, not resale value. GPU estimates use 1440p Ultra raster benchmarks. Check the full report after a swap.</p>
    {picks.map((pick,i) => pick ? <div key={pick.part.id}>
      <div><b>{pick.part.brand} {pick.part.name} · {pick.part.color}</b>
        <p>{i ? pick.gain+" GB total memory" : base ? "+"+pick.gain+"% reference FPS" : pick.gain+" reference FPS at 1440p"} · {pick.extra > 0 ? "+" : ""}{money(pick.extra)}</p></div>
      <button onClick={() => apply(pick.next)}>Apply {i ? "RAM" : "GPU"} upgrade</button>
    </div> : <p key={i}>{i ? "No larger compatible memory kit" : base ? "No compatible GPU with at least 10% higher reference FPS" : "No compatible graphics card"} within this limit.</p>)}
  </details>;
}
