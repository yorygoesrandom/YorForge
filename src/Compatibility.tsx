import { gpuLimit } from "./hardware";
import { Tip } from "./Yory";
import { useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  CircleDashed,
  Move3d,
  Undo2,
  ArrowRightLeft,
} from "lucide-react";
import { type Build, requiredKeys, keys, catalog, money } from "./catalog";
import { check, fixes } from "./check";
import "./compatibility.css";

function Gauge({
  title,
  value,
  limit,
  unit = "mm",
  tone,
}: {
  title: string;
  value?: number;
  limit?: number;
  unit?: string;
  tone?: string;
}) {
  if (!limit || !value)
    return (
      <div className="fit-meter pending">
        {title}
        <span>Awaiting specs</span>
      </div>
    );
  const spare = Number((limit - value).toFixed(2));
  return (
    <div className={"fit-meter " + (tone || (spare < 0 ? "fail" : "pass"))}>
      <div>
        {title}
        <span>
          {Math.abs(spare)} {unit} {spare < 0 ? "over" : "free"}
        </span>
      </div>
      <div className="fit-track">
        <i style={{ width: Math.min(100, (value / limit) * 100) + "%" }} />
        {spare < 0 && <b style={{ width: (-spare / value) * 100 + "%" }} />}
      </div>
      <small>
        {value} {unit} / {limit} {unit}
      </small>
    </div>
  );
}
export function Compatibility({
  build,
  status,
  set,
  builder,
  simulate,
  summary,
}: {
  build: Build;
  status: string;
  set: (b: Build) => void;
  builder: () => void;
  simulate: () => void;
  summary: () => void;
}) {
  const [last, remember] = useState<{ previous: Build; next: Build }>();
  const { errors, warnings, missing, ok, plan, watts, recommended, total } =
    check(build);
  const swaps = fixes(build);
  const h = build.cases?.specs,
    g = build.gpus?.specs,
    f = build.coolers?.specs,
    p = build.psus?.specs.output;
  const radiators = h?.sideRadiators ?? h?.topRadiators;
  const Icon = errors.length
    ? ShieldAlert
    : !ok
      ? CircleDashed
      : warnings.length
        ? ShieldAlert
        : ShieldCheck;
  return (
    <article className="fit-report">
      <div
        className={
          "fit-banner " +
          (errors.length ? "fail" : !ok || warnings.length ? "caution" : "pass")
        }
      >
        <Icon size={32} />
        <div>
          <h3>{status}</h3>
          {requiredKeys(build).length - missing.length}/{requiredKeys(build).length} parts · {errors.length}{" "}
          conflict{errors.length === 1 ? "" : "s"} · {warnings.length} warning
          {warnings.length === 1 ? "" : "s"}
        </div>
      </div>
      <Tip>
        {errors.length
          ? swaps.length
            ? "Try a suggested swap below. You can undo it if you prefer the original part."
            : "Open the conflicting part and compare its specs with the listed limits."
          : missing.length
            ? "Choose the remaining parts to unlock the simulator."
            : warnings.length
              ? "Check the warnings below before assembly."
              : "Ready for 3D. Use Guided assembly to install each part, or review the mounting notes below."}
      </Tip>
      {missing.length > 0 && (
        <p>
          Still needed ·{" "}
          {missing.map((k) => catalog[k as keyof typeof catalog][0].category).join(", ")}
        </p>
      )}
      {errors.map((t) => (
        <p className="fail" key={t}>
          {t}
        </p>
      ))}
      {warnings.map((t) => (
        <p className="caution" key={t}>
          {t}
        </p>
      ))}
      <div className="flex flex-wrap gap-2 my-4">
        <button onClick={builder}>Edit parts</button>
        {ok && <button onClick={summary}>Build summary</button>}
        <button className="primary" disabled={!ok} onClick={simulate}>
          <Move3d /> Enter simulator
        </button>
      </div>
      {last?.next === build && (
        <button
          onClick={() => {
            set(last.previous);
            remember(undefined);
          }}
        >
          <Undo2 /> Undo swap
        </button>
      )}
      {!!swaps.length && (
        <section>
          <h3>Suggested swaps</h3>
          {swaps.map(({ key, part, next, remaining, alerts, delta }) => (
            <button
              className="fit-swap"
              key={key}
              onClick={() => {
                remember({ previous: build, next });
                set(next);
              }}
            >
              <img src={part.image} alt="" />
              <div>
                <small>
                  Swap {part.category} ·{" "}
                  {delta > 0 ? "+" : delta < 0 ? "−" : ""}
                  {money(Math.abs(delta))} · {money(total + delta)} total
                </small>
                {part.brand} {part.name} · {part.color}
                <small>
                  {remaining.length} conflict{remaining.length === 1 ? "" : "s"}{" "}
                  left · {alerts} warning{alerts === 1 ? "" : "s"}
                </small>
              </div>
              <ArrowRightLeft />
            </button>
          ))}
        </section>
      )}
      <section>
        <h3>Case clearance</h3>
        <Gauge title="GPU length" value={g?.length} limit={h && gpuLimit(h,build.psus)} />
        {f?.type === "Liquid AIO" ? (
          <div
            className={
              "fit-meter " +
              (!radiators?.length || !f.radiator
                ? "pending"
                : radiators.includes(f.radiator)
                  ? "pass"
                  : "fail")
            }
          >
            {h?.sideRadiators ? "Side" : "Top"} radiator · {f.radiator} mm
            <span>
              {!radiators?.length || !f.radiator
                ? "Unverified"
                : radiators.includes(f.radiator)
                  ? "Fits"
                  : "Unsupported"}
            </span>
            <small>
              Supported sizes · {radiators?.join(" / ") || "Unknown"}{" "}
              {radiators?.length ? "mm" : ""}
            </small>
          </div>
        ) : (
          <Gauge
            title={f ? "Air cooler height" : "CPU cooler"}
            value={f?.height}
            limit={h?.coolerMM}
          />
        )}
      </section>
      <section>
        <h3>Power budget</h3>
        <Gauge
          title="Estimated load"
          value={watts}
          limit={p}
          unit="W"
          tone={
            p && p < Math.max(watts, g?.minimumPSU || 0)
              ? "fail"
              : missing.length
                ? "pending"
                : p && p < recommended
                  ? "caution"
                  : "pass"
          }
        />
        <p>
          {missing.length ? "Selected parts only · " : ""}
          {watts} W estimated · {recommended} W recommended PSU
        </p>
      </section>
      {missing.length < keys.length && (
        <section>
          <h3>Installation plan</h3>
          {keys.map(
            (k) =>
              plan.notes[k] && (
                <p key={k}>
                  <b>{catalog[k][0].category}</b> · {plan.notes[k]}
                </p>
              ),
          )}
          <details>
            <summary className="cursor-pointer text-amber-200">
              Verify before assembly ({plan.manual.length})
            </summary>
            {plan.manual.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </details>
        </section>
      )}
    </article>
  );
}
