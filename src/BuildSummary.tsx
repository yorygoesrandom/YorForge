import { kitsOf } from "./memory";
import {DeskList} from "./DeskList";
import { WirelessList } from "./WirelessOptions";
import { ownershipLabel } from "./ownership";
import { StorePrices } from "./StorePrices";
import { useState } from "react";
import {
  FileDown,
  Move3d,
  Pencil,
  ShieldCheck,
  Zap,
  Layers,
  TriangleAlert,
  ArrowUpRight,
} from "lucide-react";
import { drivesOf } from "./drives";
import { keys, money, specs, type Build, type Key } from "./catalog";
import { check } from "./check";
import { ProductPhoto } from "./ProductPhoto";
import "./summary.css";

type Props = {
  pc: import("./catalog").TowerBuild;
  shot: string;
  name: string;
  rename: (name: string) => void;
  edit: (key: Key) => void;
  revisit: () => void;
  review: () => void;
};
export function BuildSummary({
  pc,
  shot,
  name,
  rename,
  edit,
  revisit,
  review,
}: Props) {
  const { watts, total, ownedValue, catalogTotal, recommended, warnings, plan } = check(pc);
  const [sort, order] = useState("Component"),
    [busy, wait] = useState(false),
    [failed, error] = useState(false);
  const output = pc.psus.specs.output,
    percent = (100 * watts) / output;
  const groups = [
    [pc.gpus ? "Graphics" : "Integrated graphics", (pc.gpus?.price ?? 0), "#49c8ff"],
    ["Processor", pc.cpus.price, "#817bff"],
    ["Other parts", total - (pc.gpus?.price ?? 0) - pc.cpus.price, "#cc8eff"],
  ] as const;
  const parts = keys.filter(k => pc[k]).flatMap(k =>
    (k === "storage" ? drivesOf(pc.storage) : k==="ram" ? kitsOf(pc.ram) : [pc[k]]).map((p, index) => ({ k, p, index }))
  );
  if (sort === "Price") parts.sort((a, b) => b.p.price - a.p.price);
  if (sort === "Power") parts.sort((a, b) => b.p.watts - a.p.watts);
  async function exportPdf() {
    wait(true);
    error(false);
    try {
      await (await import("./pdf")).download(pc, name, shot);
    } catch {
      error(true);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="recap">
      <div className="recap-grid">
        <article className="recap-preview">
          <label>
            Build name
            <div>
              <input
                aria-label="Build name"
                value={name}
                placeholder="Custom PC"
                maxLength={38}
                onChange={(e) => rename(e.target.value)}
              />
              <Pencil size={17} />
            </div>
          </label>
          <div className="render">
            {shot ? (
              <img src={shot} alt="Your build" />
            ) : (
              <>
                <img
                  className="case-photo"
                  src={pc.cases.image}
                  alt={pc.cases.name}
                />
                <p>
                  Case photo · Finish in the simulator to capture your 3D build.
                </p>
              </>
            )}
          </div>
          <div className="recap-actions">
            <button onClick={revisit}>
              <Move3d />
              Revisit simulator
            </button>
            <button className="primary" onClick={exportPdf} disabled={busy}>
              <FileDown />
              {busy ? "Preparing PDF…" : "Download PDF"}
            </button>
          </div>
          <p className="text-sm">
            A4 PDF with your parts, prices, installation checklist and
            performance reference.
          </p>
          {failed && (
            <p role="alert">PDF export failed. Try downloading again.</p>
          )}
        </article>
        <div className="recap-stats">
          <article>
            <small>
              <Layers size={16} />
              {ownedValue ? "Purchase total" : "Parts total"} · {parts.length+(pc.desk?.items.length??0)+Number(!!pc.wifi)+Number(!!pc.bluetooth)} items
            </small>
            <div className="recap-price">{money(total)}</div>
            {ownedValue>0 && <p>Parts value {money(catalogTotal)} · Already owned −{money(ownedValue)}</p>}
            <div className="cost-bar">
              {groups.map(([title, value, color]) => (
                <span
                  key={title}
                  style={{
                    width: total ? (value / total) * 100 + "%" : "0%",
                    background: color,
                  }}
                />
              ))}
            </div>
            <div className="cost-key">
              {groups.map(([title, value, color]) => (
                <div key={title}>
                  <span style={{ color }}>{title}</span>
                  <b>{money(value)}</b>
                </div>
              ))}
            </div>
            <p>
              DynaQuest PC, EasyPC and RAKK · Price snapshot. Prices and stock may
              change.
            </p>
          </article>
          <article>
            <small>
              <Zap size={16} />
              Estimated power
            </small>
            <div className="load-title">
              <b>{watts} W</b>
              <span>of {output} W PSU</span>
              <b>{Math.round(percent)}%</b>
            </div>
            <meter
              aria-label="Estimated PSU load"
              min={0}
              max={output}
              value={watts}
            />
            <div className="power-info">
              <span>{output - watts} W available</span>
              <span>{recommended} W PSU recommended</span>
            </div>
          </article>
          <article
            className={warnings.length ? "fit-note caution" : "fit-note"}
          >
            <button className="plain" onClick={review}>
              {warnings.length ? <TriangleAlert /> : <ShieldCheck />}
              {warnings.length ? "Check warnings" : "Listed checks passed"}
              <ArrowUpRight />
            </button>
            {warnings.map((t) => (
              <p key={t}>{t}</p>
            ))}
            <details>
              <summary>Verify before assembly ({plan.manual.length})</summary>
              {plan.manual.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </details>
          </article>
        </div>
      </div>
      <article className="recap-parts">
        <div className="list-title">
          <h3>Parts list</h3>
          <label>
            Sort by
            <select value={sort} onChange={(e) => order(e.target.value)}>
              {["Component", "Price", "Power"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        {parts.map(({k,p,index}) => {
          return (
            <div className="recap-item" key={k + index}>
              <ProductPhoto part={p} category={k} build={pc} />
              <div>
                <span>
                  {k === "storage" ? (index ? "Drive " + (index+1) : "System drive") : p.category} · {p.color}
                </span>
                <h4>
                  {p.brand} {p.name}
                </h4>
                {ownershipLabel(p)!=="Owned" && !p.id.startsWith("included-") && <StorePrices source={p.source} />}
                <details>
                  <summary>Specs & placement</summary>
                  <p>{specs(p)}</p>
                  <p>{k === "storage" ? check({...pc, storage: drivesOf(pc.storage)[index]}).plan.notes.storage : plan.notes[k]}</p>
                </details>
              </div>
              <span>
                {k === "psus"
                  ? pc.psus.specs.output + " W PSU"
                  : p.watts + " W"}
              </span>
              <b>{ownershipLabel(p)} {money(p.price)}</b>
              <button
                aria-label={"Edit " + p.category}
                title={"Edit " + p.category}
                onClick={() => edit(k)}
              >
                <Pencil />
              </button>
            </div>
          );
        })}
        <WirelessList pc={pc}/>
        <DeskList pc={pc}/>
        <div className="list-title">
          <span>{ownedValue ? "Purchase total" : "Parts total"}</span>
          <b>{money(total)}</b>
        </div>
      </article>
    </div>
  );
}
