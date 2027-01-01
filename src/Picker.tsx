import {fields,optionsFor,matchesTechnical,type Filters} from "./technicalFilters";
import { owned, toggleOwned } from "./ownership";
import { withPick } from "./drives";
import { cheaperParts, previewParts, suggestParts } from "./suggestions";
import { budgetBalance, exceedsLimit } from "./budgetLimits";
import { StorePrices } from "./StorePrices";
import { cpuMemory, kitsOf, packMemory, memoryGB, type Kit } from "./memory";
import { factoryFans, isFactory } from "./factoryFans";
import { includedCooler, isIncluded } from "./includedCoolers";
import { driveSummary, storageRoom, drivesOf, driveCounts, packDrives, maxDrives } from "./drives";
import type { Storage, Drive } from "./catalog";
import { hasGraphics } from "./catalog";
import { PartTip } from "./Yory";
import Comparison from "./Comparison";
import { Search, Plus, Check, ArrowLeftRight, Scale, X, Heart } from "lucide-react";
import { useState } from "react";
import {
  availableCatalog as catalog, arcPreviews, gpuFamily, availability,
  money,
  specs,
  type Key,
  type Part,
  type Build,
} from "./catalog";
import { ProductPhoto } from "./ProductPhoto";
import { check } from "./check";
const glossary: Record<Key, string> = {
  cpus: "Match the CPU socket to your motherboard. Tray and bulk (MPK) packages may differ from retail boxes. Confirm the cooler with the seller.",
  gpus: "VRAM is memory on the graphics card for images and textures. Clearance is the space available inside your case.",
  motherboards: "The socket holds the processor. ATX and microATX describe board sizes your case must support.",
  ram: "DDR is the memory generation. A 2 × 16 GB kit uses two slots and gives you 32 GB of memory.",
  storage: "Your first drive is the system drive. Add more for games, projects or backups. NVMe SSDs mount on the board. SATA SSDs and slower mechanical hard drives (HDDs) need a case tray, data cable and power.",
  psus: "The power supply (PSU) delivers electricity to your components. Watts (W) measure power.",
  cases: "Clearance is how much space a part has. A 320 mm card needs at least 320 mm of usable length.",
  coolers: "An AIO is a sealed liquid cooler. Its radiator needs a matching mount. Air coolers need enough height.",
  fans: "Intake pulls cool air in. Exhaust pushes warm air out. PWM lets your PC adjust fan speed.",
};
export function Picker({
  updateBuild,limitPHP,total,
  category,
  build,
  onMemory, onDrives, onContinue, onPick: selectPart,
}: {
  updateBuild:(pc:Build)=>void;
  limitPHP:number; total:number;
  onMemory: (ram:Build["ram"]) => void;
  onDrives: (s: Storage | undefined) => void;
  onContinue: () => void;
  category: Key;
  build: Build;
  onPick: (p: Part) => void;
}) {
  const [affordable,filterCost]=useState(false);
  const [technical,setTechnical]=useState<Filters>({});
  const activeSpecs=Object.values(technical).filter(Boolean).length;
  const [small, setSmall] = useState(false);
  const [family, setFamily] = useState(build.gpus?.previewOnly ? "Intel Arc" : "All");
  const store = "yorforge.favorites.v1";
  const [favorites, save] = useState<string[]>(() => {
    try {
      const value = JSON.parse(localStorage.getItem(store) || "[]");
      return Array.isArray(value) ? value.filter(id => typeof id === "string") : [];
    } catch { return []; }
  });
  const [integrated, integratedOnly] = useState(false);
  const [only, limit] = useState(false);
  const [failed, warn] = useState(false);
  function favorite(id: string) {
    const next = favorites.includes(id) ? favorites.filter(k => k !== id) : [...favorites, id];
    save(next);
    try { localStorage.setItem(store, JSON.stringify(next)); warn(false); } catch { warn(true); }
  }
  const [query, search] = useState(""),
    [drive, setDrive] = useState("All"),
    [cooling, setCooling] = useState("All"),
    [finish, paint] = useState(""),
    [brand, filter] = useState(""),
    [match, toggle] = useState(false);
  const [sort, order] = useState("Featured"),
    [pair, mark] = useState<Part[]>([]);
  const [comparing, showComparison] = useState(false);
  const showArc = category === "gpus" && (family === "Intel Arc" ||
    (family === "All" && (/\b(?:intel|arc|b570|b580)\b/i.test(query) || only)));
  const bundled = category === "coolers" && includedCooler(build.cpus);
  const stock = category === "fans" && factoryFans(build.cases);
  const all: Part[] = stock ? [stock,...catalog.fans] : bundled ? [bundled,...catalog.coolers] : showArc ? [...catalog.gpus, ...arcPreviews] : catalog[category];
  function reset() {
    filterCost(false);
    setSmall(false);
    setTechnical({});
    setFamily("All");
    limit(false);
    integratedOnly(false);
    paint("");
    filter("");
    search("");
    toggle(false);
    setDrive("All");
    setCooling("All");
    order("Featured");
  }
  const options = (field: "brand" | "color") =>
    Array.from(new Set(all.map((p) => p[field]))).sort();
  const drives = drivesOf(build.storage);
  const [editing, setEditing] = useState<number | null>(null);
  const kits = kitsOf(build.ram);
  function updateKits(list:Kit[]) {
    setEditing(null);
    onMemory(packMemory(list));
    document.getElementById("drive-stack")?.scrollIntoView({block:"center"});
  }
  const storageSlot = category === "ram" ? editing ?? kits.length : category === "storage" ? (editing !== null && editing < drives.length ? editing : drives.length) : undefined;
  const selected = storageSlot === undefined ? build[category] : category==="ram" ? kits[storageSlot] : drives[storageSlot];
  function ownershipControl(p:Part,slot?:number){
    if(!p.price && !owned(p)) return null;
    return <label className="owned-toggle">
      <input type="checkbox" checked={owned(p)} onChange={()=>updateBuild(withPick(build,category,toggleOwned(p),slot))}/>
      Already owned · {p.name} {owned(p) ? "(₱0 to buy)" : ""}
    </label>;
  }
  const ramFull = category==="ram" && !selected && (build.ram?.specs.sticks??0)>=(build.motherboards?.specs.slots??4);
  const usage = driveCounts(drives);
  const room = storageRoom(build);
  const storageFull = category==="storage" && !selected && !Object.values(room).some(Boolean);
  function updateDrives(list: Drive[]) {
    setEditing(null);
    onDrives(packDrives(list));
  }
  const preview=previewParts(build,category,storageSlot);
  const cost=(p:Part)=>preview(p).total;
  const blocked=(p:Part)=>exceedsLimit(limitPHP,total,cost(p));
  function onPick(p: Part) {
    if (blocked(p)) return;
    if (storageSlot === undefined) return selectPart(p);
    if(category==="ram"){
      if(ramFull || storageSlot>=4) return;
      const list=[...kits];
      list.splice(storageSlot,1,p as Kit);
      return updateKits(list);
    }
    if (storageSlot >= maxDrives) return;
    const list = [...drives];
    list.splice(storageSlot, 1, p as Drive);
    updateDrives(list);
    document.getElementById("drive-stack")?.scrollIntoView({block:"center"});
  }
  const rest = { ...build };
  if (storageSlot === undefined) delete rest[category];
  else if(category==="ram") rest.ram=packMemory(kits.filter((_,i)=>i!==storageSlot));
  else rest.storage = packDrives(drives.filter((_,i) => i !== storageSlot));
  const baseline = check(rest).errors;
  const products = all.filter(
    (p) =>
      matchesTechnical(p,category,technical) &&
      (!small ||
        ("formats" in p.specs && p.specs.formats.length === 1 && p.specs.formats[0] === "Mini-ITX")) &&
      (category !== "gpus" || family === "All" || gpuFamily(p) === family) &&
      (!limitPHP || !affordable || cost(p)<=limitPHP) &&
      !ramFull && !storageFull && (storageSlot === undefined || storageSlot < (category==="ram"?4:maxDrives)) &&
      (!integrated || hasGraphics(p as Build["cpus"])) &&
      (!only || favorites.includes(p.id)) &&
      (!finish || finish === p.color) &&
      (drive === "All" || ("interface" in p.specs && p.specs.interface === drive)) &&
      (cooling === "All" || ("type" in p.specs && p.specs.type === cooling)) &&
      (!brand || p.brand === brand) &&
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((term) =>
          (p.brand + " " + p.name + " " + p.color + " " + specs(p) + (category === "gpus" ? " " + gpuFamily(p) : ""))
            .toLowerCase()
            .includes(term),
        ) &&
      (!match || !preview(p).errors.length),
  );
  const cheaper=selected && !owned(selected) ? cheaperParts(products,preview,build,selected) : [];
  const suggestions=cheaper.length ? cheaper : suggestParts(products,preview,limitPHP,selected);
  if (sort !== "Featured")
    products.sort((a, b) =>
      sort === "Price ↑"
        ? a.price - b.price
        : sort === "Price ↓"
          ? b.price - a.price
          : a.name.localeCompare(b.name),
    );
  return (
    <div className="picker">
      <h3>
        Select {all[0].category}{" "}
        <span className="text-sm text-slate-400">
          {storageFull ? "Storage full" : ramFull ? "Slots full" : products.length+" of "+all.length}
        </span>
      </h3>
      {selected && storageSlot===undefined && ownershipControl(selected)}
      {category === "fans" && <p>{stock ? "Keep the included fans for ₱0 extra or choose a replacement kit." : build.cases ? "Choose a fan kit. We could not confirm two factory intakes and an exhaust." : "Select a case to check if you can skip extra fans."}</p>}
      {category === "gpus" && <>
        <div className="flex flex-wrap gap-2 my-3" role="group" aria-label="Graphics processor">
          {["All","NVIDIA","AMD","Intel Arc"].map(t => (
            <button key={t} className={"!px-3 " + (family === t ? "chosen" : "")}
              aria-pressed={family === t} onClick={() => { setFamily(t); filter(""); search(""); }}>
              {t === "Intel Arc" ? "Intel Arc · Preview" : t}
            </button>
          ))}
        </div>
        {showArc && <p className="text-amber-200 mb-3">Arc cards are out of stock. Use the last listed prices for planning only. Check Resizable BAR support for best performance.</p>}
      </>}
      {limitPHP>0 && <label className="flex items-center gap-2 text-sm my-3"><input className="!w-4" type="checkbox" checked={affordable} onChange={e=>filterCost(e.target.checked)}/> Only show parts within budget</label>}
      {category==="ram" && <div id="drive-stack">
        <div className="drive-heading"><strong>{build.ram ? memoryGB(build.ram)+" GB total" : "Select a memory kit"}</strong><b>{money(build.ram?.price??0)}</b></div>
        <p>{build.ram?.specs.sticks??0} / {build.motherboards?.specs.slots??"?"} slots · Board limit {build.motherboards?.specs.maxGB??"?"} GB · CPU limit {cpuMemory(build.cpus)??"?"} GB</p>
        {kits.map((kit,i)=><div className="drive-line" key={i} data-editing={i===storageSlot}>
          <img src={kit.image} alt=""/><div><small>Kit {i+1} · {kit.specs.sticks} × {kit.specs.GB} GB</small><strong>{kit.brand} {kit.name}</strong><span>{money(kit.price)} · {kit.specs.speed}</span>{ownershipControl(kit,i)}</div>
          <div className="drive-actions"><button onClick={()=>setEditing(i===editing?null:i)}>{i===editing?"Cancel":"Replace"}</button>
          <button aria-label={"Remove kit "+(i+1)} onClick={()=>updateKits(kits.filter((_,j)=>j!==i))}>Remove</button></div>
        </div>)}
        {kits.length>1 && <p>Separate kits may need a lower speed. Test stability before enabling XMP or EXPO.</p>}
        {kits.length>0 && <div className="drive-heading"><span>{selected?"Replacing "+selected.name:ramFull?"All slots used. Replace or remove a kit to make room.":"Add another kit or continue"}</span><button className="chosen" onClick={onContinue}>Done with RAM</button></div>}
      </div>}
      {category === "storage" && (
        <div id="drive-stack">
          <div className="drive-heading">
            <strong>{drives.length ? build.storage!.specs.capacity + " total" : "Choose your system drive"}</strong>
            <b>{money(build.storage?.price ?? 0)}</b>
          </div>
          {drives.length>0 && <strong aria-live="polite">{driveSummary(drives)}</strong>}
          <p>{usage.nvme} / {build.motherboards?.specs.m2Slots ?? "?"} M.2 slots · {usage.sata} / {build.motherboards?.specs.sataPorts ?? "?"} SATA ports</p>
          {build.cases && <p>Case bays · {build.cases.specs.ssdBays} SSD · {build.cases.specs.hddBays} HDD · {build.cases.specs.comboBays} shared</p>}
          {build.cases && build.motherboards ?
            <p>Remaining capacity by type · NVMe SSD × {room["M.2 NVMe"]} · SATA SSD × {room["SATA SSD"]} · HDD × {room["SATA HDD"]}. SATA drives share ports and may share bays.</p>
            : <p>Choose a motherboard and case to check remaining drive space.</p>}
          {drives.map((d,i) => (
            <div className="drive-line" key={i} data-editing={storageSlot === i}>
              <img src={d.image} alt="" />
              <div><small>{i ? "Drive " + (i+1) : "System drive"} · {d.specs.interface}</small>
                <strong>{d.brand} {d.name}</strong><span>{money(d.price)} · {d.watts} W</span>{ownershipControl(d,i)}</div>
              <div className="drive-actions">
                {editing===null && room[d.specs.interface as keyof typeof room]>0 &&
                  <button disabled={exceedsLimit(limitPHP,total,total+(owned(d)?toggleOwned(d):d).price)} aria-label={"Add another copy of drive "+(i+1)} onClick={()=>updateDrives([...drives,owned(d)?toggleOwned(d):d])}>Add another · {money((owned(d)?toggleOwned(d):d).price)}</button>}
                {i > 0 && <button onClick={() => updateDrives([d,...drives.filter((_,j)=>i!==j)])}>Make system drive</button>}
                <button onClick={() => setEditing(storageSlot === i ? null : i)}>{storageSlot === i ? "Cancel" : "Replace"}</button>
                <button aria-label={"Remove drive " + (i+1)} onClick={() => updateDrives(drives.filter((_,j)=>i!==j))}>Remove</button>
              </div>
            </div>
          ))}
          {drives.length > 0 && <div className="drive-heading" aria-live="polite">
            <span>{selected ? "Replacing " + selected.name : storageFull ? "Storage full. Replace or remove a drive to make room." : "Add another drive below or continue"}</span>
            <button className="chosen" onClick={onContinue}>Done with storage <ArrowLeftRight size={15} /></button>
          </div>}
        </div>
      )}
      <PartTip category={category} build={build} />
      <details className="part-terms">
        <summary>What do these specs mean?</summary>
        <p>{glossary[category]}</p>
      </details>
      {category === "storage" && (
        <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="Drive type">
          {["All", "M.2 NVMe", "SATA SSD", "SATA HDD"].map(t => (
            <button key={t} className={"!px-2 " + (drive === t ? "chosen" : "")}
              aria-pressed={drive === t} onClick={() => setDrive(t)}>{t}</button>
          ))}
        </div>
      )}
      {category === "coolers" && (
        <div className="flex gap-2 mt-4" role="group" aria-label="Cooling type">
          {["All", "Air", "Liquid AIO"].map((t) => (
            <button
              key={t}
              className={"flex-1 !px-2 " + (cooling === t ? "chosen" : "")}
              aria-pressed={cooling === t}
              onClick={() => setCooling(t)}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      <div className="search-parts">
        <Search size={17} />
        <input
          id="part-search"
          aria-label="Search parts"
          type="search"
          placeholder="Search model, brand or specs"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="filter-parts">
        <select
          className="!mt-0 min-w-0"
          aria-label="Brand"
          value={brand}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All brands</option>
          {options("brand").map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          className="!mt-0 min-w-0"
          aria-label="Finish"
          value={finish}
          onChange={(e) => paint(e.target.value)}
        >
          <option value="">All finishes</option>
          {options("color").map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          {["Featured", "Price ↑", "Price ↓", "Model A–Z"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <details className="tech-filters">
        <summary>Technical filters <span>{activeSpecs ? activeSpecs+" active" : "Optional"}</span></summary>
        <div>
          {fields[category].map(field=>{
            const parts=category==="gpus" ? [...catalog.gpus,...arcPreviews] : all;
            const choices=optionsFor(parts,field);
            return <label key={field.id}>{field.label}
              <select aria-label={field.label} value={technical[field.id]??""}
                onChange={e=>setTechnical({...technical,[field.id]:e.target.value})}>
                <option value="">Any</option>
                {choices.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>;
          })}
        </div>
        <section className="spec-results"><span aria-live="polite">{products.length} matching {products.length===1?"part":"parts"}</span>
          {activeSpecs>0 && <button type="button" onClick={()=>setTechnical({})}>Reset specs</button>}
        </section>
      </details>
      {["cases","motherboards","psus"].includes(category) && (
        <label className="my-3 flex items-center gap-2 text-sm text-teal-200">
          <input type="checkbox" className="!w-auto" checked={category==="cases"?small:technical.format===(category==="psus"?"SFX":"Mini-ITX")}
            onChange={e=>category==="cases"?setSmall(e.target.checked):setTechnical({...technical,format:e.target.checked?(category==="psus"?"SFX":"Mini-ITX"):""})} />
          {category === "psus" ? "SFX power supplies only" : category === "cases" ? "Dedicated Mini-ITX cases only" : "Mini-ITX motherboards only"}
        </label>
      )}
      {category === "cpus" && <label className="my-3 flex items-center gap-2 text-sm text-teal-200">
        <input className="!w-auto" type="checkbox" checked={integrated} onChange={e=>integratedOnly(e.target.checked)} />
        Show only CPUs with integrated graphics
      </label>}
      <div className="filter-bottom">
        <label className="text-sm text-slate-300 flex gap-2 items-center">
          <input
            type="checkbox"
            className="!w-auto"
            checked={match}
            onChange={(e) => toggle(e.target.checked)}
          />
          Only show compatible choices
        </label>
        <button className="plain wish-filter" aria-pressed={only} onClick={() => limit(!only)}>
          <Heart /> Favorites · {all.filter(p => favorites.includes(p.id)).length}
        </button>
        {products.length > 0 &&
          (activeSpecs>0 || small || (category === "gpus" && family !== "All") || integrated || only || query ||
            finish ||
            brand ||
            match || affordable ||
            drive !== "All" ||
            cooling !== "All" ||
            sort !== "Featured") && (
            <button className="plain" onClick={reset}>
              Clear filters
            </button>
          )}
      </div>
      {((selected && !owned(selected)) || limitPHP>0) && !storageFull && !ramFull && products.length>0 && (
        <section className="budget-picks" aria-label={cheaper.length ? "Lower-priced alternatives" : "Budget suggestions"}>
          {selected && !owned(selected) && <strong>Lower-priced alternatives for {selected.name} · {money(selected.price)}</strong>}
          {selected && !owned(selected) && !cheaper.length && <p>No cheaper compatible match with these filters.</p>}
          {!cheaper.length && limitPHP>0 && <strong>{selected ? "Other replacements" : "Suggested parts"} within budget</strong>}
          {suggestions.length ? <>
            <p>{cheaper.length ? "Check the specs before switching. A lower price can mean less capacity or performance." : "Checked against selected parts only. Fewer warnings first, then lower cost."}</p>
            {suggestions.map(p=>{
              const report=preview(p);
              return <div key={p.id} className="budget-pick">
                <img src={p.image} loading="lazy" alt=""/>
                <div><b>{p.brand} {p.name}</b>
                  <span>{p.color} · {money(p.price)}{cheaper.length>0 && <strong className="part-saving"> · Save {money(total-report.total)}</strong>}</span>
                  {cheaper.length>0 && <span>{specs(p)}</span>}
                  <span>{money(report.total)} total{limitPHP>0 && " · "+budgetBalance(limitPHP,report.total)}</span>
                  {report.warnings.length>0 && <details>
                    <summary>{report.warnings.length} build warning{report.warnings.length>1?"s":""}</summary>
                    {report.warnings.map((w,i)=><p key={i}>{w}</p>)}
                  </details>}
                </div>
                <button type="button" aria-label={(selected?"Replace with ":"Add ")+p.name+" "+p.color} onClick={()=>onPick(p)}>{selected?"Replace":"Add"}</button>
              </div>;
            })}
          </> : limitPHP>0 && <p>No compatible alternatives within this budget. Check build conflicts, adjust filters or change the limit.</p>}
        </section>
      )}
      {failed && <p role="alert">Favorites couldn’t be saved on this device.</p>}
      {!storageFull && !ramFull && !products.length && (
        <article>
          <p>{only ? "No favorites match in this category. Use the heart on a part to save it here." : "No matches. Try fewer filters or check existing conflicts."}</p>
          <button onClick={reset}>Clear filters</button>
        </article>
      )}
      {!storageFull && !ramFull && pair.length > 0 && (
        <div className="compare-bar">
          <Scale size={18} />
          <span>
            {pair.length === 1
              ? "Pick one more to compare"
              : "2 parts selected"}
          </span>
          <button
            disabled={pair.length < 2}
            onClick={() => showComparison(true)}
          >
            Compare
          </button>
          <button aria-label="Clear comparison" onClick={() => mark([])}>
            <X />
          </button>
        </div>
      )}
      {comparing && (
        <Comparison blocked={blocked} storageSlot={storageSlot}
          pair={pair}
          category={category}
          build={build}
          close={() => showComparison(false)}
          onPick={onPick}
        />
      )}
      <div className="part-grid">
        {products.map((p) => {
          const issues = preview(p).errors.filter((t) => !baseline.includes(t));
          return (
          <article
            key={p.id}
            className={"product " + (selected?.id === p.id ? "chosen " : "") + (issues.length ? "has-conflict" : "")}
          >
            <button className="heart" aria-pressed={favorites.includes(p.id)}
              aria-label={"Favorite " + p.name + " " + p.color} onClick={() => favorite(p.id)}>
              <Heart fill={favorites.includes(p.id) ? "currentColor" : "none"} />
            </button>
            <ProductPhoto blocked={blocked} storageSlot={storageSlot}
              part={p}
              category={category}
              build={build}
              onPick={onPick}
            />
            <div className="part-info">
              <small>{p.brand}</small>
              {isFactory(p) && <p className="!text-emerald-300">{build.cases?.specs.includedFans}{selected && selected.price > 0 ? " · Save " + money(selected.price) : ""}</p>}
              {isIncluded(p) && <p className="!text-emerald-300">Included with {build.cpus?.name} · For stock settings{selected && selected.price > 0 ? " · Save " + money(selected.price) : ""}</p>}
              {availability[p.id] && <p className="!text-amber-200">{availability[p.id]} · Preview price</p>}
              {issues.length > 0 && <span className="fit-flag">Conflict</span>}
              {limitPHP>0 && <p className={cost(p)>limitPHP?"!text-orange-300":"!text-teal-300"}>
                {money(cost(p))} total · {budgetBalance(limitPHP,cost(p))}
              </p>}
              <h3>{p.name}</h3>{p.category === "CPU" && <small className="text-cyan-200">{hasGraphics(p as typeof build.cpus) ? "Integrated graphics · GPU optional" : "Requires graphics card"}</small>}
              <div className="flex items-center gap-2 mt-2 text-sm text-slate-300">
                {p.color !== "Standard" && (
                  <span
                    className="rounded-full w-4 h-4 border border-slate-500"
                    style={{
                      background:
                        (
                          {
                            "Morocco Blue": "#426082",
                            Graphite: "#54565e",
                          } as Record<string, string>
                        )[p.color] ?? p.color,
                    }}
                  />
                )}
                {p.color}
              </div>
              {!p.id.startsWith("included-") && <StorePrices source={p.source} />}
              <div className="spec-tags">
                {specs(p)
                  .split(" · ")
                  .slice(0, category === "cpus" || category === "cases" ? 5 : category === "storage" ? 4 : 3)
                  .map((v, i) => (
                    <span key={i}>{v}</span>
                  ))}
              </div>
              <details>
                <summary>Full specs</summary>
                <p>
                  {specs(p)} · {p.watts} W estimated
                  {"boxedCooler" in p.specs && p.specs.packageType !== "Boxed" && (
                    <> · Standard retail box cooler: {p.specs.boxedCooler}. This listing may differ.</>
                  )}
                </p>
              </details>
              {category !== "coolers" &&
                issues.map((t) => (
                    <p key={t} className="!text-rose-300">
                      {t}
                    </p>
                  ))}
              {category === "coolers" && "type" in p.specs && (
                <CoolingFit
                  build={build}
                  cooler={p as Required<Build>["coolers"]}
                />
              )}
            </div>
            <label className="compare-check">
              <input
                type="checkbox"
                checked={pair.includes(p)}
                disabled={pair.length === 2 && !pair.includes(p)}
                onChange={() =>
                  mark(
                    pair.includes(p)
                      ? pair.filter((a) => a !== p)
                      : [...pair, p],
                  )
                }
              />
              Compare
            </label>
            <div className="pick-action">
              <b>{money(p.price)}</b>
              <button
                onClick={() => onPick(p)}
                disabled={selected?.id === p.id || blocked(p)}
              >
                {selected?.id === p.id ? (
                  <Check />
                ) : selected ? (
                  <ArrowLeftRight />
                ) : (
                  <Plus />
                )}
                {selected?.id === p.id
                  ? "Selected"
                  : isFactory(p) ? "Skip extra fans" : isIncluded(p) ? "Use included" : storageSlot !== undefined && !selected ? (category==="ram"?"Add kit":"Add drive") : selected
                    ? "Replace"
                    : "Select"}
              </button>
            </div>
            {p.price>0 && selected?.id!==p.id && <button type="button" className="own-pick" onClick={()=>onPick(toggleOwned(p))}>{selected?"Replace with owned":"Add as owned"} · ₱0</button>}
          </article>
          );
        })}
      </div>
    </div>
  );
}
function CoolingFit({
  build,
  cooler,
}: {
  build: Build;
  cooler: Required<Build>["coolers"];
}) {
  const { errors } = check({
    cpus: build.cpus,
    cases: build.cases,
    coolers: cooler,
  });
  const s = cooler.specs;
  if (errors.length)
    return <p className="!text-rose-300">{errors.join(" ")}</p>;
  if (!build.cases) return <p>Choose a case to check clearance.</p>;
  return (
    <p className="!text-emerald-300">
      {s.radiator
        ? (build.cases.specs.sideRadiators ? "Fits the side mount" : "Fits the top mount")
        : "Fits with " +
          (build.cases.specs.coolerMM - s.height!) +
          " mm to spare"}
      {build.cpus ? " · Socket matches" : " · CPU pending"}
    </p>
  );
}
