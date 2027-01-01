import { memoryGB } from "./memory.ts";
import { ManufacturerStatus } from "./ManufacturerStatus";
import { accessoryId, manufacturerEvidence } from "./lifecycle";
import { StorePrices } from "./StorePrices";
import { resolvePart } from "./drives";
import {profiles} from "./profiles";
import {BuildComparison} from "./BuildComparison";
import { balance } from "./balance";
import { Loading } from "./Yory";
import {
  Gamepad2,
  Code2,
  Film,
  Box,
  Radio,
  BookOpen,
  BrainCircuit,
  Lock, Unlock, Sparkles,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import "./auto.css";

const icons = {
  Gaming: Gamepad2,
  Programming: Code2,
  "Video editing": Film,
  "3D rendering": Box,
  Streaming: Radio,
  "Office & school": BookOpen,
  "AI & ML": BrainCircuit,
};
import { benchmark, source, resolutions, modes } from "./benchmarks";
import { useEffect, useState } from "react";
import { catalog, arcPreviews, keys, money, type Build } from "./catalog";
import {withDesk} from "./deskSetup";
import { accessoryOptions, type AccessoryType, activeProfile, minimumQuote, defaults, priorities, recommend, requirements, spendingPlan, workloads, type Preferences } from "./recommend";
const brands = [
  ...new Set(keys.flatMap((k) => catalog[k].map((p) => p.brand))),
].sort();
const choices = [
  ["resolution", "Gaming resolution", resolutions],
  ["render", "Gaming mode", modes],
  ["cpu", "Processor", ["Any", "AMD", "Intel"]],
  ["gpu", "Graphics", ["Any", "Integrated", "NVIDIA", "AMD", "Intel Arc"]],
  ["size", "Case support", ["Any", "ATX", "Compact", "Mini-ITX"]],
  ["caseFans", "Case fans", ["Any", "Factory only", "Extra kit"]],
  ["cooling", "CPU cooling", ["Any", "Included", "Air", "Liquid AIO"]],
  ["finish", "Preferred finish", ["Mixed", "White", "Black"]],
  ["lighting", "Lighting style", ["Any", "RGB", "Minimal"]],
  ["brand", "Preferred brand", ["Any", ...brands]],
] as const;
export function AutoBuilder({
  current,
  simple,
  install,
  existing,
}: {
  current: Build;
  simple: boolean;
  install: (b: Build, view: boolean) => void;
  existing: boolean;
}) {
  const [selected,select]=useState<string[]>([]);
  const [comparing,compare]=useState(false);
  const [order, setOrder] = useState("value");
  const [advanced, expand] = useState(!simple);
  const [q, set] = useState(defaults),
    [data, show] = useState<ReturnType<typeof recommend>>(),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (data)
      document.getElementById("matches")?.scrollIntoView({ block: "start" });
  }, [data]);
  useEffect(() => {
    if (!busy) return;
    let worker: Worker | undefined;
    const finish = (result: ReturnType<typeof recommend>) => {
      select([]);
      compare(false);
      show(result);
      wait(false);
    };
    const fallback = () => finish(recommend(q));
    try {
      worker = new Worker(new URL("./recommend.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = (e) => finish(e.data);
      worker.onerror = (e) => {
        e.preventDefault();
        fallback();
      };
      worker.postMessage(q);
    } catch {
      fallback();
    }
    return () => worker?.terminate();
  }, [busy, q]);
  const locked = keys.filter(k=>q.locks[k] !== undefined);
  const lockTotal = locked.reduce((sum,k)=>sum+(resolvePart(k,q.locks[k])?.price ?? 0),0);
  function lockButton(k: keyof typeof catalog, pc: Build) {
    const part = pc[k];
    if (!part) return null;
    const pinned = q.locks[k] === part.id;
    const action = pinned ? "Unlock" : q.locks[k] ? "Replace lock" : "Lock";
    return <button type="button" className="part-lock" disabled={busy}
      aria-label={action+" "+part.name} aria-pressed={pinned}
      onClick={() => {
        const locks = {...q.locks};
        if (pinned) delete locks[k]; else locks[k] = part.id;
        set({...q,locks});
        if (!data?.results.length) show(undefined);
      }}>
      {pinned ? <Unlock size={14}/> : <Lock size={14}/>} {action}
    </button>;
  }
  const profile=activeProfile(q);
  const plan = spendingPlan(q);
  const floor = requirements(q);
  // Only constraints that change eligibility affect the minimum.
  const quoteKey=JSON.stringify([q.use,q.profile,q.render,q.cpu,q.gpu,q.cooling,q.caseFans,q.size,q.peripherals,q.separateInputs,q.accessories,q.locks]);
  const [quote,setQuote]=useState<{key:string;price:ReturnType<typeof minimumQuote>}>();
  const price=quote?.key===quoteKey ? quote.price : undefined;
  useEffect(()=>{
    let worker: Worker | undefined;
    let active=true;
    const finish=(price:ReturnType<typeof minimumQuote>)=>{
      if(active) setQuote({key:quoteKey,price});
      worker?.terminate();
    };
    const timer=setTimeout(()=>{
      try {
        worker=new Worker(new URL("./minimum.worker.ts",import.meta.url),{type:"module"});
        worker.onmessage=e=>finish(e.data);
        worker.onerror=e=>{e.preventDefault();if(active) finish(minimumQuote(q));};
        worker.postMessage(q);
      } catch { finish(minimumQuote(q)); }
    },150);
    return ()=>{active=false;clearTimeout(timer);worker?.terminate()};
  },[quoteKey]);
  const conflict = floor.vram > 0 && q.gpu === "Integrated";
  const results = [...(data?.results ?? [])];
  if (order === "priority") results.sort((a,b)=>a.priorityRank-b.priorityRank);
  if (order === "price") results.sort((a,b)=>a.combined-b.combined);
  if (order === "performance") results.sort((a,b)=>b.performance-a.performance);
  if (order === "original") results.sort((a,b)=>a.originalIndex-b.originalIndex);
  const unit = data?.useFps ? "FPS" : "pts";
  function change(next: Partial<Preferences>) {
    set({ ...q, ...next });
    show(undefined);
  }
  function accessory(type: AccessoryType) {
    const selected = q.accessories[type] ?? "";
    const options = accessoryOptions(type).filter(p =>
      !q.accessories.Headset || !p.includesHeadset);
    const item = options.find(p=>p.name===selected);
    return <label className="desk-choice">
      {type}
      <select value={selected} onChange={e=>{
        const accessories = {...q.accessories, [type]:e.target.value};
        if (type==="Headset" && e.target.value &&
          accessoryOptions("Keyboard + mouse").some(p=>p.includesHeadset && p.name===accessories["Keyboard + mouse"]))
          delete accessories["Keyboard + mouse"];
        change({accessories});
      }}>
        <option value="">{type==="Headset" ? "No extra headset" : options.length ? "Auto · from "+money(options[0].price) : "No eligible products"}</option>
        {options.map(p=><option key={p.source} value={p.name}>{p.name} · {money(p.price)}</option>)}
      </select>
      {item && <a className="desk-product" href={item.source} target="_blank" rel="noreferrer">
        <img src={item.image} alt={item.name}/>{item.detail} ↗
      </a>}
    </label>;
  }
  const sliderMax = Math.max(300000, Math.ceil(q.budget / 50000) * 50000);
  return (
    <div className="auto-page">
      {simple && (
        <p className="first-step">
          Choose a budget and your main activity. We will find parts that fit
          together.
        </p>
      )}
      <form
        className="auto-form"
        onSubmit={(e) => {
          e.preventDefault();
          wait(true);
          show(undefined);
        }}
      >
        <fieldset disabled={busy} className="auto-grid">
          <article>
            <h3>
              <Wallet /> Maximum budget
            </h3>
            <label className="auto-money">
              <span aria-hidden="true">₱</span>
              <input aria-label="Maximum budget (PHP)" inputMode="numeric" placeholder="Enter amount"
                required
                type="number"
                min="1"
                step="1"
                value={q.budget || ""}
                onChange={(e) => change({ budget: Number(e.target.value) })}
              />
              <b aria-hidden="true">{q.budget ? q.budget.toLocaleString("en-PH") : "Enter amount"}</b>
              <small aria-hidden="true">PHP</small>
            </label>
            <input
              type="range"
              aria-valuetext={money(q.budget)}
              style={{backgroundImage:"linear-gradient(90deg,#7664ff,#54ceff "+(100*q.budget/sliderMax)+"%,#263755 "+(100*q.budget/sliderMax)+"%)"}}
              aria-label="Budget slider in pesos"
              min={0}
              max={sliderMax}
              step={1000}
              value={q.budget}
              onChange={(e) => change({ budget: Math.max(1, +e.target.value) })}
            />
            <div className="budget-scale" aria-hidden="true"><span>₱0</span><span>{money(sliderMax)}</span></div>
            <div className="auto-quick">
              {[20000, 30000, 50000, 100000, 150000, 200000].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={q.budget === n}
                  onClick={() => change({ budget: n })}
                >
                  ₱{n / 1000}k
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm my-3">
              <input type="checkbox" className="!w-4" checked={q.peripherals} onChange={e=>change({peripherals:e.target.checked})} />
              Include monitor, keyboard and mouse
            </label>
            {q.peripherals && <div className="desk-options">
              {accessory("Monitor")}
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="!w-4" checked={q.separateInputs} onChange={e=>change({separateInputs:e.target.checked})}/>
                Choose keyboard and mouse separately
              </label>
              {q.separateInputs ? <>{accessory("Keyboard")}{accessory("Mouse")}</> : accessory("Keyboard + mouse")}
              {accessory("Headset")}
              <small>Auto picks within budget. Adding a headset excludes combos that already include one.</small>
            </div>}
            <div className="minimum-quote" data-short={!!price && price.total>q.budget} aria-live="polite">
              {(q.gpu === "Intel Arc" || arcPreviews.some(p => p.id === q.locks.gpus)) &&
                <p className="text-amber-200">Intel Arc preview · Out of stock. These estimates use historical prices. Verify Resizable BAR support before buying.</p>}
              <b>Lowest qualifying price · {profile?.name ?? q.use}</b>
              {!price ? <p>Checking compatible parts…</p> : !Number.isFinite(price.total) ?
                <p>No compatible combination found. Check your filters and locked parts.</p> :
                <>
                  <strong>{money(price.total)}</strong>
                  {q.peripherals && <p>{money(price.tower)} tower + {money(price.accessories)} accessories</p>}
                  <p className="price-gap">{price.total>q.budget ? money(price.total-q.budget)+" short" :
                    price.total===q.budget ? "Exactly within budget" : money(q.budget-price.total)+" to spare"}</p>
                  <small>Includes locked parts and required filters. Style and brand are flexible.</small>
                  {q.use==="Gaming" && <p>Frame rates vary by game.</p>}
                  <button type="button" disabled={price.total===q.budget} onClick={()=>change({budget:price.total})}>Set minimum budget</button>
                </>}
            </div>
          </article>
          <article>
            <h3 className="use-heading">
              <Gamepad2 /> Primary use
            </h3>
            <div className="auto-uses">
              {(Object.keys(workloads) as Preferences["use"][]).map((use) => {
                const Icon = icons[use];
                return (
                  <button
                    type="button"
                    key={use}
                    aria-pressed={q.use === use}
                    onClick={() => change({ use, profile: use===q.use ? q.profile : "" })}
                  >
                    <Icon />
                    {use}
                  </button>
                );
              })}
            </div>
            <label className="build-priority">{q.use==="Gaming" ? "Game" : "Productivity app"}
              <select value={q.profile} onChange={e=>change({profile:e.target.value,
                render:e.target.value==="VALORANT" ? "Raster" : q.render})}>
                <option value="">General · {q.use}</option>
                {profiles.filter(p=>p.use===q.use).map(p=><option key={p.name}>{p.name}</option>)}
              </select>
            </label>
            {profile && <div className="priority-help">
              {profile.note} <a className="underline text-sky-300" href={profile.source} target="_blank" rel="noreferrer">Publisher guide ↗</a>
              <p>YorForge planning targets · {profile.weights[4]} GB RAM · {profile.weights[5]} GB storage. Check publisher requirements separately.</p>
            </div>}
            <label className="build-priority">Build priority
              <select value={q.priority} onChange={e=>{
                const priority=e.target.value as Preferences["priority"];
                change({priority});
                setOrder(priority==="Balanced" ? "value" : "priority");
                if(priority==="Looks") expand(true);
              }}>
                {Object.keys(priorities).map(key=><option key={key}>{key}</option>)}
              </select>
            </label>
            <p className="priority-help">{priorities[q.priority]}</p>
            <p className="spend-guide" aria-live="polite">
              <b>Minimum · {floor.cores} CPU cores · {floor.ram} GB RAM · {floor.storage} GB storage</b><br/>
              {floor.vram ? "Dedicated GPU with at least " + floor.vram + " GB VRAM" :
                q.use === "Gaming" ? "Integrated graphics allowed for light gaming only" : "Integrated graphics supported"}<br/>
              {conflict ? "Change Graphics to Any to find compatible builds." : plan.integrated
                ? (q.gpu === "Integrated" ? "Integrated graphics selected. No separate GPU cost." : "Prefers integrated graphics to leave more for the CPU, RAM and storage.")
                : <>CPU + GPU target · <b>{plan.cpu}% CPU / {plan.gpu}% GPU</b><br/>Flexible split of these two parts only.</>}
            </p>
          </article>
          {!advanced && (
            <article className="quick-steps auto-wide">
              <h3>Your first PC</h3>
              <p>1. Set the most you want to spend in Philippine pesos.</p>
              <p>2. Choose what you use the computer for most often.</p>
              <p>
                3. Select Generate builds. We will check which parts work
                together and show up to ten options.
              </p>
              <p>
                Tick the accessories box to include a monitor, keyboard, mouse and optional headset in the budget.
              </p>
              <button type="button" onClick={() => expand(true)}>
                Show optional settings
              </button>
            </article>
          )}
          {advanced && (
            <article className="auto-wide">
              <h3>
                <SlidersHorizontal /> Build preferences
              </h3>
              <div className="auto-options">
                {choices
                  .filter(
                    ([k]) =>
                      q.use === "Gaming" ||
                      !(k === "resolution" || k === "render"),
                  )
                  .map(([field, title, values]) => (
                    <label key={field}>
                      {title}
                      <select
                        disabled={field==="render" && profile?.name==="VALORANT"}
                        value={q[field]}
                        onChange={(e) => change({ [field]: e.target.value })}
                      >
                        {values.map((v) => (
                          <option key={v} value={v}>{v === "Intel Arc" ? "Intel Arc · Preview" : v}</option>
                        ))}
                      </select>
                    </label>
                  ))}
              </div>
              <p>
                Keep Any to see more builds. Processor, graphics, case size and cooling are required filters. Compact excludes ATX boards. Mini-ITX selects a dedicated small case. Finish, lighting and brand are preferences.
              </p>
            </article>
          )}
        </fieldset>
        {existing && <details className="lock-panel">
          <summary>Lock parts from your current PC</summary>
          {keys.map(k=>current[k] && <div key={k}><span>{current[k].category} · {current[k].name}{k === "storage" && current.storage?.drives && " · " + current.storage.drives.map(d=>d.name).join(" + ")}</span>{lockButton(k,current)}</div>)}
        </details>}
        {locked.length > 0 && <section id="locked-parts" className="lock-panel">
          <h4>Locked for the next search · {money(lockTotal)}</h4>
          <p>These parts count toward the budget. Only unlocked parts can change.</p>
          {locked.map(k=>{
            const part = resolvePart(k,q.locks[k]);
            return <div key={k}><span>{part?.category} · {part?.name} · {money(part?.price ?? 0)}</span>
              {lockButton(k,{[k]:part})}</div>;
          })}
          <button type="button" disabled={busy} onClick={()=>change({locks:{}})}>Unlock all</button>
        </section>}
        <div className="auto-foot">
          <span>
            Compare up to ten PCs. Your build stays unchanged until you pick
            one.
          </span>
          <button className="primary" disabled={busy}>
            <Sparkles />
            {busy ? "Checking builds…" : locked.length ? "Regenerate builds" : "Generate builds"}
          </button>
        </div>
      </form>
      {busy && (
        <div className="y-cover">
          <Loading label="Checking builds against your budget" />
        </div>
      )}
      {data && (
        <section id="matches" className="scroll-mt-28 mt-7" aria-live="polite">
          <h3>
            {data.results.length} builds · {profile?.name ?? q.use} · {money(q.budget)} limit
          </h3>
          {profile && <p className="priority-help">{profile.use==="Gaming"
            ? "FPS and GPU scores use the multi-game benchmark suite. No individual game FPS is measured."
            : "Workload scores estimate hardware fit for this preset. Actual application speed varies."}</p>}
          {data.results.length > 0 && simple && !existing ? (
            <p>
              Choose Use &amp; review to check the parts, or Use &amp; view in
              3D to explore the PC. Save your choice in Build Library before
              leaving.
            </p>
          ) : null}
          {!data.results.length ? (
            <article className="budget-feedback">
              {locked.length > 0 && <p>Keeping {locked.length} locked parts ({money(lockTotal)}). Check their availability, workload minimums and compatibility, or <a href="#locked-parts">review locks</a>.</p>}
              <h4>{Number.isFinite(data.minimum) ? "Budget below the workload minimum" : "Conflicting requirements"}</h4>
              {Number.isFinite(data.minimum) ? (
                <>
                  <p>The lowest {q.use} build found with these settings costs <b>{money(data.minimum)}</b>.
                    You need {money(data.minimum - q.budget)} more.</p>
                  <button type="button" onClick={() => {change({budget:data.minimum});wait(true);}}>
                    Check builds at {money(data.minimum)}
                  </button>
                </>
              ) : <p>{conflict
                ? (profile?.name ?? (q.use === "Gaming" ? "Ray tracing" : q.use)) + " requires a dedicated GPU with at least " + floor.vram + " GB VRAM. Integrated graphics cannot meet this requirement."
                : "No compatible parts match all filters in the current catalog. Increasing the budget alone won't fix this."}</p>}
              {data.reserve > 0 && <p>Accessories start at {money(data.reserve)}, leaving {money(Math.max(0,q.budget-data.reserve))} for the tower.</p>}
              {data.options.length > 0 && <>
                <h4>Other options</h4>
                <p>Prices include {q.peripherals ? "accessories unless marked tower only" : "the tower only"}. Choose a change to rerun the search.</p>
                {data.options.map(option => (
                  <div key={option.label}>
                    <span>{option.label} · from {money(option.price)}</span>
                    {option.price <= q.budget
                      ? <button type="button" onClick={() => {change(option.changes);wait(true);}}>Try within budget</button>
                      : <strong>Needs {money(option.price-q.budget)} more</strong>}
                  </div>
                ))}
              </>}
            </article>
          ) : (
            <>
              {data.target !== undefined && (
                <article className="budget-feedback">
                  <h4>{data.target ? data.target + " of " + results.length + " picks reach the 60 FPS reference" : "60 FPS at Ultra is unconfirmed for these picks"}</h4>
                  <p>{q.resolution} · {q.render} · GPU reference only. Actual game performance varies.
                    {data.target === 0 && (results.every(r=>!r.pc.gpus)
                      ? " Integrated graphics are for light games. Allow a dedicated GPU for demanding titles."
                      : " Try lower detail" + (q.resolution !== "1080p" ? " or resolution" : "") + (q.render === "Ray tracing" ? ", or switch to Raster." : "."))}</p>
                </article>
              )}
              {data.overall && (
                <article className="overall-pick">
                  <h4>Best Overall · {data.overall.title} · {money(data.overall.combined)}</h4>
                  <p>{data.overall.performance.toFixed(1)} {data.useFps ? "reference FPS" : "estimated workload points"} · #{data.overall.valueRank} for value</p>
                  {q.priority!=="Balanced" && <p>Priority · {q.priority} · {priorities[q.priority]}</p>}
                  <p><b>Main trade-off</b> · {data.overall.tradeoff}</p>
                  <details>
                    <summary>How was this chosen?</summary>
                    {q.priority!=="Balanced" && <p>{q.priority} comes first among these picks. {priorities[q.priority]} Ties use the balanced score below.</p>}
                    {q.priority==="Looks" && <p>Finish contributes 70 points, with the case counted twice. Matching lighting on RAM, cooling and fans contributes 30.</p>}
                    <p>Performance counts for 50%, performance per peso for 30%, and workload fit for 20%. We compare these builds against the highest performance and value here. Fit considers RAM and storage targets, plus CPU and graphics balance for gaming. Ties favor lower prices.</p>
                  </details>
                  <button type="button" onClick={() => document.getElementById("overall-build")?.scrollIntoView({block:"start"})}>View recommended parts ↓</button>
                </article>
              )}
              {data.stretch && data.overall && <details className="budget-preview">
                <summary>Explore upgrades above budget · {data.stretch.options.length} {data.stretch.options.length === 1 ? "option" : "options"}</summary>
                <p>Best Overall · {money(data.overall.combined)}. Each option changes one part, up to 10% above your limit (maximum {money(data.stretch.limit)} extra). {q.peripherals && "The same accessories are included."}</p>
                {data.stretch.options.length===0 && <p>No qualifying CPU, GPU, RAM or SSD upgrade found in that range with the other parts unchanged.</p>}
                {data.stretch.options.map(o=>{
                  const old=data.results[data.overall!.valueRank-1].pc[o.key]!;
                  const next=o.next[o.key]!;
                  const stale=locked.some(k=>o.next[k]?.id!==q.locks[k]);
                  return <div key={o.key}>
                    <strong>+{money(o.extra)} over budget · {o.gain}</strong>
                    <p>{old.name} → {next.name} (+{money(o.delta)})</p>
                    <p>New total · {money(o.total)}{o.key==="cpus" && " · More cores may help parallel tasks. CPU speed varies."}</p>
                    {stale ? <p>Regenerate to include your new locks.</p> :
                      <button type="button" onClick={()=>install(withDesk(o.next,data.results[data.overall!.valueRank-1].extras),false)}>{existing?"Replace & review":"Use & review"} at {money(o.total)}</button>}
                  </div>;
                })}
              </details>}
              <div className="value-controls">
                <label>Sort builds
                  <select value={order} onChange={event=>setOrder(event.target.value)}>
                    <option value="priority">{q.priority} priority</option>
                    <option value="value">Performance per peso</option>
                    <option value="performance">{data.useFps ? "Highest reference FPS" : "Highest workload score"}</option>
                    <option value="price">Lowest price</option>
                    <option value="original">Original picks</option>
                  </select>
                </label>
                <p>Higher {unit} per ₱1,000 means more performance for your budget. Prices include {q.peripherals ? "the tower and selected accessories" : "the tower only"}.</p>
              </div>
              <details className="value-info">
                <summary>How is value calculated?</summary>
                <p>We divide {data.useFps ? "reference FPS" : "estimated workload points"} by the total price and multiply by 1,000. Rankings compare these shortlisted builds only.</p>
                {data.useFps ? <p>GPU references come from{" "}
                <a
                  className="underline"
                  href={source}
                  target="_blank"
                  rel="noreferrer"
                >
                  Tom's Hardware GPU suite FPS
                </a>{" "}
                on a Ryzen 7 9800X3D. Actual frame rates depend on your processor and games.</p> :
                <p>These builds lack a shared workload benchmark. The estimate weights CPU cores, GPU tier, dedicated VRAM, RAM and storage against workload targets. It does not measure actual speed or integrated GPU performance.</p>}
                <p>
                Prices use DynaQuest PC, EasyPC and RAKK snapshots. Each PC meets the recommended PSU rating. Integrated options use the CPU for display. Each pick differs in CPU, graphics, memory capacity, storage capacity or cooling type. Limited choices can yield fewer than ten.
              </p></details>
              {results.length>1 && <div className="bc-bar">
                <span aria-live="polite">{selected.length ? selected.length+" of 3 selected" : "Select two or three builds to compare"}</span>
                {selected.length>0 && <button onClick={()=>select([])}>Clear</button>}
                <button disabled={selected.length<2} onClick={()=>compare(true)}>Compare builds</button>
              </div>}
              {comparing && <BuildComparison picks={selected.map(title=>results.find(r=>r.title===title)!)}
                data={data} q={q} close={()=>compare(false)} existing={existing} choose={pc=>install(pc,false)}/>}
              <div className="grid build-results gap-4 lg:grid-cols-3">
                {results.map(({ pc, differences, title, report, why, combined, extras, upgrade, appearance, perWatt, performanceScore, factors, perThousand, valueRank, cpuShare }) => (
                  <article key={title} id={title === data.overall?.title ? "overall-build" : undefined} className="min-w-0 build-result">
                    {results.length>1 && <label className="bc-check">
                      <input type="checkbox" aria-label={"Compare "+title}
                        checked={selected.includes(title)} disabled={selected.length>=3 && !selected.includes(title)}
                        onChange={()=>select(prev=>prev.includes(title)?prev.filter(t=>t!==title):[...prev,title])}/>
                      Compare
                    </label>}
                    <small>{title === data.overall?.title && <b>Best Overall · </b>}{title}</small>
                    <h3 className="mt-2">{money(combined)}</h3>
                    <div className="auto-photos">
                      {[pc.cases, pc.gpus ?? pc.cpus, pc.coolers].map((p) => (
                        <img
                          key={p.id}
                          src={p.image}
                          alt={p.name}
                          title={p.brand + " " + p.name}
                        />
                      ))}
                    </div>
                    <p>
                      {report.watts} W estimated · {pc.psus.specs.output} W PSU
                    </p>
                    <dl className="auto-specs">
                      {Object.entries({
                        CPU: pc.cpus.name,
                        GPU: pc.gpus?.name ?? "Integrated · ₱0 extra",
                        Cooling: pc.coolers.specs.type,
                        Memory: memoryGB(pc.ram) + " GB",
                        Drive: pc.storage.specs.capacity + " " + pc.storage.specs.interface,
                      }).map(([key, v]) => (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="value-rank" data-best={valueRank === 1}>
                      <strong>#{valueRank} {valueRank === 1 ? "Best value" : "Value rank"}</strong>
                      <span>{perThousand.toFixed(3)} {unit} / ₱1,000</span>
                    </div>
                    {q.priority==="Efficiency" && <p>{perWatt.toFixed(3)} {unit} per estimated watt</p>}
                    {q.priority==="Looks" && <p>Style match · {appearance}/100</p>}
                    <div className="performance-score">
                      <strong>{data.leader ? "GPU performance" : "Estimated workload fit"} · {performanceScore.toFixed(1)}/100</strong>
                      <meter min={0} max={100} value={performanceScore} aria-label="Performance score" />
                      {!data.leader && <p>YorForge estimate · {q.use}</p>}
                      {q.use === "Gaming" && benchmark(pc.gpus) && (
                        <p>{benchmark(pc.gpus)?.[q.render === "Raster" ? "raster" : "rt"][resolutions.findIndex(r=>r===q.resolution)]} reference FPS · {q.resolution} Ultra · {q.render}<br/>
                          <a href={source} target="_blank" rel="noreferrer">Tom’s Hardware GPU Hierarchy ↗</a>
                        </p>
                      )}
                      <details>
                        <summary>Score and assumptions</summary>
                        {data.leader ? <p>Reference FPS divided by {data.leader.fps} FPS × 100. The {data.leader.model} leads our saved table at these settings. Value rankings still use FPS.</p> :
                          <>
                            <p>We use catalog specifications because these builds lack a shared benchmark. Each ratio counts up to 100%. We average them using the weights below.</p>
                            {factors.map(f=><div key={f.label}>{f.label} · {f.actual}/{f.target} · weight {f.weight}</div>)}
                            <p>GPU tiers are assigned by model. Unlisted cards receive 1 and integrated graphics receive 0. This estimates capacity only. It cannot predict application speed or FPS.</p>
                          </>}
                        {q.use === "Gaming" && benchmark(pc.gpus) && <p>Saved GPU results use a Ryzen 7 9800X3D and 32 GB DDR5. Your CPU, game and settings can change actual FPS.</p>}
                      </details>
                    </div>
                    <details className="upgrade-rating">
                      <summary>Upgrade potential · {upgrade.label} · {upgrade.score}/100</summary>
                      <p><b>RAM · {upgrade.memoryPoints}/30</b><br/>
                        {upgrade.freeSlots} of {pc.motherboards.specs.slots} slots free · {upgrade.capacityLeft} GB below the board limit.
                        {!upgrade.capacityLeft ? " Board capacity reached." : !upgrade.freeSlots ? " More RAM requires replacing modules." : " Check kit compatibility before adding modules."}</p>
                      <p><b>Power · {upgrade.powerPoints}/30</b><br/>
                        {upgrade.margin} W above the {report.recommended} W recommendation. Recheck wattage and connectors for each swap.</p>
                      <p><b>{pc.cpus.specs.socket} platform · {upgrade.platformPoints}/40</b><br/>
                        {upgrade.paths ? upgrade.paths + " higher-core CPU options pass the current fit and power checks (" + upgrade.families.join(", ") + ")." :
                          "No higher-core CPU in the catalog passed with the other parts unchanged."}
                        {" "}Verify BIOS and cooling. More cores do not guarantee higher performance.</p>
                      <small>YorForge estimate · 15 points per free RAM slot if capacity remains, 1 per 5 W above recommended power and 20 per distinct CPU option, capped as shown. Confirm lane sharing in the board manual.</small>
                    </details>
                    <details className="spend-detail"><summary>CPU and GPU spending</summary>
                      <div><span>CPU {money(pc.cpus.price)} · {cpuShare}%</span>
                        <span>{pc.gpus ? <>GPU {money(pc.gpus.price)} · {100-cpuShare}%</> : "Integrated GPU"}</span>
                      </div>
                      <div className="spend-track" aria-hidden="true"><i style={{width:cpuShare+"%"}} /></div>
                      CPU + GPU subtotal · {money(pc.cpus.price + (pc.gpus?.price ?? 0))}
                    </details>
                    {extras.length > 0 && <div className="my-3 rounded-lg border border-slate-700 p-3 text-sm">
                      <b>Tower · {money(report.total)}</b>
                      {extras.map(p=><div key={p.source}><a className="desk-product" href={p.source} target="_blank" rel="noreferrer">
                        <img loading="lazy" src={p.image} alt=""/>
                        <span>{p.name} · {money(p.price)}<br/><small>{p.type} · {p.detail} ↗</small></span>
                      </a>{manufacturerEvidence(accessoryId(p.source)) && <ManufacturerStatus id={accessoryId(p.source)} />}<StorePrices source={p.source} /></div>)}
                      <small>Accessories · {money(combined-report.total)}. Check display resolution and ports before buying. Accessories save with the tower in your Build Library. The 3D view shows the tower.</small>
                    </div>}
                    <div className="auto-bar">
                      <i
                        style={{ width: (100 * combined) / q.budget + "%" }}
                      />
                    </div>
                    <div className="text-emerald-300 text-sm">
                      {money(q.budget - combined)} remaining
                    </div>
                    <p>
                      {title === "Budget pick"
                        ? "Gives price the most weight."
                        : title === "Lowest price" ? "Lowest qualifying price found."
                        : title === "Balanced" ? "Prioritizes workload memory and storage targets."
                          : title === "Premium" ? "Favors capacity and expansion room."
                          : title === "Brand pick" ? "Includes your preferred brand: " + q.brand + "."
                          : title === "Liquid cooled" ? "Fits a " + pc.coolers.specs.radiator + " mm AIO within your budget."
                          : title === "Air cooled" ? "Uses a compatible air cooler within your budget."
                          : "Compared with " + (q.priority==="Price"?"Lowest price":"Balanced") + ", this pick changes to " + differences + "."}
                    </p>
                    <div className="text-xs text-amber-200 mb-3">
                      {q.finish !== "Mixed" && (
                        <div>
                          {q.finish} finish on{" "}
                          {
                            [
                              pc.cases,
                              pc.gpus,
                              pc.fans,
                              pc.ram,
                              pc.coolers,
                            ].filter((p) => p?.color === q.finish).length
                          }
                          /{pc.gpus ? 5 : 4} visible parts
                        </div>
                      )}
                      {q.brand !== "Any" && (
                        <div>
                          {q.brand} matches{" "}
                          {keys.filter((k) => pc[k]?.brand === q.brand).length}/{Object.keys(pc).length}
                          parts
                        </div>
                      )}
                      {q.lighting !== "Any" && (
                        <div>
                          {
                            [pc.ram, pc.coolers, pc.fans].filter(
                              (p) =>
                                /RGB/i.test(p.name) ||
                                ("lighting" in p.specs &&
                                  p.specs.lighting === "ARGB"),
                            ).length
                          }
                          /3 RGB kits across RAM, cooler and fans
                        </div>
                      )}
                    </div>
                    {balance(pc,q.resolution,q.use,q.render).reasons.map(reason => <p className="!text-amber-200" key={reason}>{reason}</p>)}
                    {report.warnings.map((t) => (
                      <p key={t} className="!text-amber-200">
                        {t}
                      </p>
                    ))}
                    <button
                      className="primary w-full"
                      onClick={() => install(withDesk(pc,extras), true)}
                    >
                      {existing ? "Replace & view in 3D" : "Use & view in 3D"}
                    </button>
                    <button
                      className="mt-2 w-full"
                      onClick={() => install(withDesk(pc,extras), false)}
                    >
                      {existing ? "Replace & review" : "Use & review"}
                    </button>
                    <details className="my-4">
                      <summary className="cursor-pointer text-sky-300">
                        Lock parts · Prices and fit · Why these {Object.keys(pc).length} parts?
                      </summary>
                      {!pc.gpus && <p>{why.gpus}</p>}
                      {keys.filter(k=>pc[k]).map((k) => (
                        <div
                          key={k}
                          className="border-t border-slate-700 py-3 text-sm"
                        >
                          <div className="flex justify-between text-sky-300">
                            <span>{pc[k]!.category}</span>
                            <span>{money(pc[k]!.price)}</span>
                          </div>
                          <div className="my-1">
                            {pc[k]!.brand} {pc[k]!.name} · {pc[k]!.color}
                            {k === "storage" && pc.storage.drives?.map((d,i) => (
                              <small className="block" key={i}>{i ? "Drive " + (i+1) : "System"} · {d.name} · {money(d.price)}</small>
                            ))}
                          </div>
                          <div className="text-sm leading-relaxed text-slate-300">{why[k]}</div>
                          {lockButton(k,pc)}
                        </div>
                      ))}
                      {locked.length > 0 && <div className="lock-panel">
                        <p>Next search · {locked.length} locked · {money(lockTotal)}</p>
                        <button type="button" className="primary" onClick={()=>{show(undefined);wait(true);}}>Regenerate builds</button>
                        <a href="#locked-parts">Review locks</a>
                      </div>}
                    </details>
                    <details>
                      <summary className="cursor-pointer text-amber-200">
                        Verify before buying
                      </summary>
                      {report.plan.manual.map((t) => (
                        <p key={t}>{t}</p>
                      ))}
                    </details>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
