import { kitsOf } from "./memory";
import { drivesOf, withPick } from "./drives";
import { useEffect, useRef, useState } from "react";
import { X, ShieldCheck, ShieldAlert, ScanSearch } from "lucide-react";
import { check } from "./check";
import { money, type Build, type Key, type Part } from "./catalog";
import { specLabel, display } from "./specDisplay";
import "./comparison.css";
export default function Comparison({
  pair,
  category,
  build,
  close,
  blocked,
  storageSlot,
  onPick,
}: {
  pair: Part[];
  blocked?: (p:Part)=>boolean;
  storageSlot?: number;
  category: Key;
  build: Build;
  close: () => void;
  onPick: (p: Part) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [only, setOnly] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const selected = storageSlot === undefined ? build[category] : category==="ram" ? kitsOf(build.ram)[storageSlot] : drivesOf(build.storage)[storageSlot];
  const reports = pair.map((p) => check(withPick(build, category, p, storageSlot)));
  const high = Math.max(...pair.map((p) => p.price));
  const rows = [
    { label: "Finish", values: pair.map((p) => p.color) },
    { label: "Estimated draw", values: pair.map((p) => p.watts + " W") },
    ...Array.from(new Set(pair.flatMap((p) => Object.keys(p.specs))), (k) => ({
      label: specLabel(k, category),
      values: pair.map((p) =>
        k in p.specs ? display(k, Reflect.get(p.specs, k)) : "—",
      ),
    })),
  ];
  const differences = rows.filter((r) => r.values[0] !== r.values[1]);
  return (
    <dialog
      ref={ref}
      className="comparison"
      aria-label="Compare parts"
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      <div>
        <div className="duo-head">
          <h3>Compare parts</h3>
          <button
            aria-label="Close comparison"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="duo-grid duo-cards">
          {pair.map((p, i) => {
            const report = reports[i];
            const issues = [...report.errors, ...report.warnings];
            const Icon = issues.length
              ? ShieldAlert
              : report.ok
                ? ShieldCheck
                : ScanSearch;
            return (
              <div key={p.id}>
                <img alt={p.name} src={p.image} />
                <small>
                  {p.brand} · {p.color}
                </small>
                <h4>{p.name}</h4>
                <div className="duo-price">{money(p.price)}</div>
                <div className="duo-saving">
                  {high > p.price
                    ? money(high - p.price) + " less"
                    : pair[0].price === pair[1].price
                      ? "Same price"
                      : ""}
                </div>
                <div
                  className={
                    "duo-fit " +
                    (report.errors.length
                      ? "red"
                      : report.warnings.length
                        ? "gold"
                        : report.ok
                          ? "green"
                          : "")
                  }
                >
                  <Icon size={17} />
                  {report.errors.length
                    ? "Build conflict"
                    : report.warnings.length
                      ? "Review warnings"
                      : report.ok
                        ? "Listed checks passed"
                        : "No conflicts so far"}
                </div>
                <div>
                  {report.missing.length > 0 && (
                    <div>{report.missing.length} parts pending</div>
                  )}
                  {issues.map((t) => (
                    <div className="duo-issue" key={t}>
                      {t}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="duo-head">
          <b>Specifications</b>
          <label>
            <input
              type="checkbox"
              checked={only}
              onChange={(e) => setOnly(e.target.checked)}
            />{" "}
            Differences only ({differences.length})
          </label>
        </div>
        {only && !differences.length && (
          <p className="text-center">All listed specifications match.</p>
        )}
        {(only ? differences : rows).map((r) => (
          <div
            className={"duo-line " + (differences.includes(r) ? "changed" : "")}
            key={r.label}
          >
            <span>{r.label}</span>
            <div className="duo-grid">
              {r.values.map((v, i) => (
                <b key={i}>{v}</b>
              ))}
            </div>
          </div>
        ))}
        <div className="duo-grid duo-foot">
          {pair.map((p, i) => (
            <div key={p.id}>
              <span>Build total</span> <b>{money(reports[i].total)}</b>
              <button
                className="primary"
                disabled={selected?.id === p.id || blocked?.(p)}
                onClick={() => {
                  ref.current?.close();
                  close();
                  onPick(p);
                }}
              >
                {blocked?.(p) ? "Over budget" : selected?.id === p.id
                  ? "Selected"
                  : selected
                    ? "Replace"
                    : "Select"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </dialog>
  );
}
