import { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  ZoomIn,
  ZoomOut,
  ShieldCheck,
  ShieldAlert,
  ScanSearch,
} from "lucide-react";
import { catalog, money, type Part, type Build, type Key } from "./catalog";
import { check } from "./check";
import "./product.css";

import { specLabel, display } from "./specDisplay";
export function ProductPhoto({
  part,
  category,
  build,
  onPick,
}: {
  part: Part;
  category: Key;
  build: Build;
  onPick?: (p: Part) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [preview, set] = useState<Part>();
  const [zoom, toggle] = useState(false);
  useEffect(() => {
    if (preview && !ref.current?.open) ref.current?.showModal();
  }, [preview]);
  const title = (p: Part) => p.brand + " " + p.name + " · " + p.color;
  const p = preview;
  const report = p ? check({ ...build, [category]: p }) : undefined;
  const selected = build[category];
  const same = selected?.id === p?.id;
  const variants = p
    ? catalog[category].filter(
        (v) =>
          v.brand === part.brand &&
          v.name.trim() === part.name.trim() &&
          (v.color !== part.color || v.id === part.id),
      )
    : [];
  return (
    <div className="photo">
      <button
        aria-label={"Enlarge " + title(part)}
        aria-haspopup="dialog"
        onClick={() => {
          set(part);
          toggle(false);
        }}
      >
        <img loading="lazy" src={part.image} alt={title(part)} />
      </button>
      {createPortal(
        <dialog
          className="part-view"
          aria-label="Product details"
          ref={ref}
          onClose={() => set(undefined)}
          onClick={(e) => {
            if (e.target === ref.current) ref.current.close();
          }}
        >
          {p && report && (
            <div>
              <div className="part-head">
                <small>Product details · {p.category}</small>
                <button aria-label="Close" onClick={() => ref.current?.close()}>
                  <X />
                </button>
              </div>
              <div className="part-view-grid">
                <div>
                  <button
                    className="part-picture"
                    aria-label={zoom ? "Zoom out" : "Zoom in"}
                    aria-pressed={zoom}
                    onClick={() => toggle(!zoom)}
                  >
                    <img src={p.image} alt={title(p)} />
                    {zoom ? <ZoomOut /> : <ZoomIn />}
                  </button>
                  <div
                    className="part-finishes"
                    role="group"
                    aria-label="Available finishes"
                  >
                    {variants.map((v) => (
                      <button
                        key={v.id}
                        aria-pressed={p.id === v.id}
                        onClick={() => {
                          set(v);
                          toggle(false);
                        }}
                      >
                        <img alt="" src={v.image} />
                        {v.color}
                      </button>
                    ))}
                  </div>
                  <a href={p.source} target="_blank" rel="noreferrer">
                    Retail listing ↗
                  </a>
                </div>
                <div>
                  <small>{p.brand}</small>
                  <h3>{p.name}</h3>
                  <div className="part-price">{money(p.price)}</div>
                  <div
                    className={
                      "part-check " +
                      (report.errors.length
                        ? "conflict"
                        : report.warnings.length
                          ? "warn"
                          : report.missing.length
                            ? "pending"
                            : "")
                    }
                  >
                    {report.errors.length || report.warnings.length ? (
                      <ShieldAlert />
                    ) : report.missing.length ? (
                      <ScanSearch />
                    ) : (
                      <ShieldCheck />
                    )}
                    <div>
                      {report.errors.length
                        ? "Build conflicts"
                        : report.warnings.length
                          ? "Review warnings"
                          : report.missing.length
                            ? "No conflicts so far"
                            : "Listed checks passed"}
                      {report.missing.length > 0 && (
                        <div>
                          {report.missing.length} more parts needed for a
                          complete check
                        </div>
                      )}
                      {[...report.errors, ...report.warnings].map((t) => (
                        <div key={t}>{t}</div>
                      ))}
                    </div>
                  </div>
                  <dl>
                    {Object.entries(p.specs).map(([k, v]) => (
                      <div key={k}>
                        <dt>{specLabel(k, category)}</dt>
                        <dd>{display(k, v)}</dd>
                      </div>
                    ))}
                    <div>
                      <dt>Estimated draw</dt>
                      <dd>{p.watts} W</dd>
                    </div>
                  </dl>
                </div>
              </div>
              <div className="part-foot" aria-live="polite">
                <span>
                  {same ? "Current build" : "Preview total"} ·{" "}
                  {money(report.total)}
                </span>
                {onPick ? (
                  <button
                    className="primary"
                    disabled={same}
                    onClick={() => {
                      ref.current?.close();
                      onPick(p);
                    }}
                  >
                    {same ? "Selected" : selected ? "Replace" : "Select"} ·{" "}
                    {p.color}
                  </button>
                ) : (
                  <span>{same ? "Selected finish" : "Preview only"}</span>
                )}
              </div>
            </div>
          )}
        </dialog>,
        document.body,
      )}
    </div>
  );
}
