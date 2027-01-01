import { balance } from "./balance";
import "./performance.css";
import { Activity, Plus, Minus } from "lucide-react";
import { useState } from "react";
import { isCurrentCandidate } from "./lifecycle";
import { catalog, money, type Build } from "./catalog";
import { check } from "./check";
import { benchmark, resolutions, modes, simulate, source } from "./benchmarks";

export function Bottlenecks({build}: {build: Build}) {
  const [resolution, setResolution] = useState("1440p");
  const [use, setUse] = useState(build.gpus ? "Gaming" : "Office & school");
  const {reasons} = balance(build,resolution,use);
  return <article className="my-4 min-w-0 rounded-2xl border border-slate-700 p-4">
    <h3>Bottleneck check</h3>
    <div className="flex flex-wrap gap-2 my-3">
      <select aria-label="Bottleneck workload" value={use} onChange={e=>setUse(e.target.value)}>
        {["Gaming","Office & school","Programming","Video editing","3D rendering","AI & ML","Streaming"].map(u=><option key={u}>{u}</option>)}
      </select>
      {use==="Gaming" && <select aria-label="Bottleneck resolution" value={resolution} onChange={e=>setResolution(e.target.value)}>
        {resolutions.map(r=><option key={r}>{r}</option>)}
      </select>}
    </div>
    {reasons.length ? reasons.map(reason=><p key={reason} className="!text-amber-200">{reason}</p>) : <p>No obvious limit flagged for this workload.</p>}
    <small>Planning estimate only. Actual limits depend on the application, settings and cooling.</small>
  </article>;
}
export function Performance({
  build,
  apply,
}: {
  build: Build;
  apply?: (next: Build) => void;
}) {
  const [open, toggle] = useState(false),
    [index, res] = useState(1),
    [rt, trace] = useState(false),
    [cap, limit] = useState(0),
    [id, compare] = useState("");
  const card = build.gpus,
    base = benchmark(card);
  if (!card) return null;
  if (!base) return <p>No benchmark for this GPU and VRAM combination.</p>;
  const key = rt ? "rt" : "raster",
    fps = base[key][index],
    scenario = simulate(fps, cap);
  const options = catalog.gpus.filter(p => isCurrentCandidate(p));
  const alt = options.find((c) => c.id === id && c.id !== card.id),
    other = benchmark(alt),
    next = { ...build, gpus: alt },
    report = alt ? check(next) : undefined;
  const max = Math.max(...base[key], ...(other?.[key] ?? []));
  return (
    <article className="lab my-4 min-w-0">
      <button
        className="w-full !justify-between"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <span className="flex items-center gap-3">
          <Activity /> Performance lab
        </span>
        {open ? <Minus /> : <Plus />}
      </button>
      {!open ? (
        <p>
          {base.model} · {base.raster[1].toFixed(1)} FPS reference at 1440p
          Ultra · Raster ·{" "}
          <a
            className="underline"
            href={source}
            target="_blank"
            rel="noreferrer"
          >
            Tom’s Hardware
          </a>
        </p>
      ) : (
        <>
          <div className="lab-controls">
            <div className="tools">
              {modes.map((m, i) => (
                <button
                  key={m}
                  aria-pressed={rt === !!i}
                  className={rt === !!i ? "chosen" : ""}
                  onClick={() => trace(!!i)}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="tools">
              {resolutions.map((r, i) => (
                <button
                  key={r}
                  aria-pressed={i === index}
                  className={i === index ? "chosen" : ""}
                  onClick={() => res(i)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="lab-grid">
            <section>
              <h3>Simulated FPS</h3>
              <div className="lab-dials" aria-live="polite">
                {[base, other].map((row, j) => {
                  if (!row) return null;
                  const sample = j ? simulate(row[key][index], cap) : scenario;
                  return (
                    <div key={j} className={j ? "lab-alt" : ""}>
                      <div className="lab-dial">
                        <svg viewBox="0 0 120 104" aria-hidden="true">
                          <circle
                            cx="60"
                            cy="60"
                            r="50"
                            pathLength="100"
                            strokeDasharray="75 100"
                          />
                          <circle
                            cx="60"
                            cy="60"
                            r="50"
                            pathLength="100"
                            strokeDasharray={(75 * sample.rate) / 240 + " 100"}
                          />
                        </svg>
                        <div>
                          <b>{sample.rate.toFixed(1)}</b>FPS
                        </div>
                      </div>
                      <strong>
                        {row.model} · {row.gb} GB
                      </strong>
                      <div>{sample.frameMs.toFixed(2)} ms per frame</div>
                    </div>
                  );
                })}
              </div>
              <div className="lab-scale">
                0–240 FPS · {resolutions[index]} Ultra · {modes[Number(rt)]}
              </div>
              <h3 className="mt-5">Frame cap</h3>
              <div className="tools">
                {[0, 60, 120, 144, 240].map((n) => (
                  <button
                    key={n}
                    className={cap === n ? "chosen" : ""}
                    aria-pressed={n === cap}
                    onClick={() => limit(n)}
                  >
                    {n || "Uncapped"}
                  </button>
                ))}
              </div>

              <p>
                Each gauge shows the lower of the benchmark average and your
                cap. Actual frame times vary.
              </p>
            </section>
            <section>
              <h3>Uncapped benchmarks</h3>
              <label className="block mt-4">
                Compare a GPU
                <select
                  value={alt?.id ?? ""}
                  onChange={(e) => compare(e.target.value)}
                >
                  <option value="">Current card only</option>
                  {options
                    .filter((c) => c.id !== card.id && benchmark(c))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.brand} {c.name} · {c.color} · {money(c.price)}{c.previewOnly ? " · Out of stock" : ""}
                      </option>
                    ))}
                </select>
              </label>
              <div className="lab-legend">
                <span>01 · {base.model}</span>
                {other && <span className="lab-alt">02 · {other.model}</span>}
              </div>
              {resolutions.map((r, i) => (
                <div
                  key={r}
                  className={
                    "mb-2 rounded-lg p-2 " + (i === index ? "bg-slate-800" : "")
                  }
                >
                  <div className="text-xs mb-1">{r} Ultra</div>
                  {[base, other].map(
                    (row, j) =>
                      row && (
                        <div
                          key={j}
                          className="lab-row flex items-center gap-3 text-xs"
                        >
                          <span>0{j + 1}</span>
                          <div className="flex-1 rounded bg-slate-700">
                            <div
                              className={
                                "rounded h-2 " +
                                (j ? "bg-emerald-300" : "bg-sky-400")
                              }
                              style={{ width: (row[key][i] / max) * 100 + "%" }}
                            />
                          </div>
                          <span className="w-20 text-right">
                            {row[key][i].toFixed(1)} FPS
                          </span>
                        </div>
                      ),
                  )}
                </div>
              ))}
            </section>
          </div>
          {alt && other && report && (
            <section className="lab-impact my-4">
              <h3>GPU swap · {resolutions[index]} Ultra</h3>
              <strong>
                {other[key][index] >= fps ? "+" : ""}
                {((other[key][index] / fps - 1) * 100).toFixed(1)}% reference
                FPS · {alt.price >= card.price ? "+" : "−"}
                {money(Math.abs(alt.price - card.price))}
              </strong>
              <p>
                New total {money(report.total)} · {report.watts} W estimated ·{" "}
                {report.recommended} W PSU recommended
              </p>
              {[...report.errors, ...report.warnings].map((t) => (
                <p key={t} className="!text-amber-200">
                  {t}
                </p>
              ))}
              {apply && (
                <button
                  disabled={!report.ok}
                  onClick={() => {
                    compare("");
                    apply(next);
                  }}
                >
                  Use comparison GPU
                </button>
              )}
            </section>
          )}
          <p>
            Published GPU suite average · Ryzen 7 9800X3D test system. Your{" "}
            {build.cpus?.name ?? "CPU"}, RAM, card variant and game can change
            actual FPS. Raster and ray tracing use different game mixes.
          </p>
          <a
            className="text-sm underline text-sky-300"
            href={source}
            target="_blank"
            rel="noreferrer"
          >
            Tom’s Hardware · GPU hierarchy 2026 ↗
          </a>
        </>
      )}
    </article>
  );
}
