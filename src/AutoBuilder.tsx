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
  Sparkles,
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
import { catalog, keys, money, type Build } from "./catalog";
import { defaults, recommend, workloads, type Preferences } from "./recommend";
const brands = [
  ...new Set(keys.flatMap((k) => catalog[k].map((p) => p.brand))),
].sort();
const choices = [
  ["resolution", "Gaming resolution", resolutions],
  ["render", "Gaming mode", modes],
  ["cpu", "Processor", ["Any", "AMD", "Intel"]],
  ["gpu", "Graphics", ["Any", "Integrated", "NVIDIA", "AMD"]],
  ["size", "Case support", ["Any", "ATX", "Compact"]],
  ["cooling", "CPU cooling", ["Any", "Air", "Liquid AIO"]],
  ["finish", "Preferred finish", ["Mixed", "White", "Black"]],
  ["lighting", "Lighting style", ["Any", "RGB", "Minimal"]],
  ["brand", "Preferred brand", ["Any", ...brands]],
] as const;
export function AutoBuilder({
  simple,
  install,
  existing,
}: {
  simple: boolean;
  install: (b: Build, view: boolean) => void;
  existing: boolean;
}) {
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
  function change(next: Partial<Preferences>) {
    set({ ...q, ...next });
    show(undefined);
  }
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
              <Wallet /> Budget
            </h3>
            <label className="auto-money">
              Maximum budget (PHP)
              <input
                required
                type="number"
                min="1"
                step="1"
                value={q.budget || ""}
                onChange={(e) => change({ budget: Number(e.target.value) })}
              />
            </label>
            <input
              type="range"
              aria-label="Budget slider in pesos"
              min={0}
              max={Math.max(300000, Math.ceil(q.budget / 50000) * 50000)}
              step={1000}
              value={q.budget}
              onChange={(e) => change({ budget: Math.max(1, +e.target.value) })}
            />
            <label className="flex items-center gap-2 text-sm my-3">
              <input type="checkbox" className="!w-4" checked={q.peripherals} onChange={e=>change({peripherals:e.target.checked})} />
              Include monitor, keyboard and mouse
            </label>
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
            <h3>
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
                    onClick={() => change({ use })}
                  >
                    <Icon />
                    {use}
                  </button>
                );
              })}
            </div>
          </article>
          {!advanced && (
            <article className="quick-steps">
              <h3>Your first PC</h3>
              <p>1. Set the most you want to spend in Philippine pesos.</p>
              <p>2. Choose what you use the computer for most often.</p>
              <p>
                3. Select Generate builds. We will check which parts work
                together and show up to ten options.
              </p>
              <p>
                Tick the accessories box to include a monitor, keyboard and mouse in the budget.
              </p>
              <button type="button" onClick={() => expand(true)}>
                Show optional settings
              </button>
            </article>
          )}
          {advanced && (
            <article>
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
                        value={q[field]}
                        onChange={(e) => change({ [field]: e.target.value })}
                      >
                        {values.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  ))}
              </div>
              <p>
                New to PC parts? Leave these settings as they are. If you choose
                a processor, graphics card, case size or cooler, every
                suggestion must match. Compact excludes ATX boards. Finish,
                lighting and brand are flexible. Intel GPUs and custom loops are
                unavailable.
              </p>
            </article>
          )}
        </fieldset>
        <div className="auto-foot">
          <span>
            Compare up to ten PCs. Your build stays unchanged until you pick
            one.
          </span>
          <button className="primary" disabled={busy}>
            <Sparkles />
            {busy ? "Checking builds…" : "Generate builds"}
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
            {data.results.length} builds · {q.use} · {money(q.budget)} limit
          </h3>
          {data.results.length > 0 && simple && !existing ? (
            <p>
              Choose Use &amp; review to check the parts, or Use &amp; view in
              3D to explore the PC. Save your choice in Build Library before
              leaving.
            </p>
          ) : null}
          {!data.results.length ? (
            <article>
              {Number.isFinite(data.minimum) ? (
                <>
                  The lowest qualifying build found costs {money(data.minimum)}.
                  Increase the budget by {money(data.minimum - q.budget)} or
                  relax your requirements.
                  <button onClick={() => change({ budget: data.minimum })}>
                    Set budget to {money(data.minimum)}
                  </button>
                </>
              ) : (
                q.gpu === "Integrated" && q.use === "Gaming" && q.render === "Ray tracing" ? "Choose Raster for integrated graphics, or allow a dedicated card for ray tracing." : "No matching combination found. Try another case, cooling type or processor."
              )}
            </article>
          ) : (
            <>
              <p>
                Rankings use CPU cores, GPU model tiers, VRAM, memory and
                storage targets. Gaming rankings use{" "}
                <a
                  className="underline"
                  href={source}
                  target="_blank"
                  rel="noreferrer"
                >
                  Tom's Hardware GPU suite FPS
                </a>{" "}
                on a Ryzen 7 9800X3D. Your CPU and games can change results.
                Prices use the DynaQuest snapshot. Each PC meets the recommended PSU rating. Integrated options use the CPU for display. Fewer than ten appear when choices are limited.
              </p>
              <div className="grid gap-4 lg:grid-cols-3">
                {data.results.map(({ pc, title, report, why, combined, extras }) => (
                  <article key={title} className="min-w-0">
                    <small>{title}</small>
                    {q.use === "Gaming" && benchmark(pc.gpus) && (
                      <div className="text-sky-300 text-sm mt-2">
                        {
                          benchmark(pc.gpus)?.[
                            q.render === "Raster" ? "raster" : "rt"
                          ][resolutions.findIndex((r) => r === q.resolution)]
                        }{" "}
                        FPS reference · {q.resolution} Ultra · {q.render}
                      </div>
                    )}
                    <h3 className="mt-2">{money(combined)}</h3>
                    {extras.length > 0 && <div className="my-3 rounded-lg border border-slate-700 p-3 text-sm">
                      <b>Tower · {money(report.total)}</b>
                      {extras.map(p=><a key={p.source} className="block underline text-sky-200 my-1" href={p.source} target="_blank" rel="noreferrer">{p.name} · {money(p.price)}</a>)}
                      <small>Accessories are shopping suggestions. Only the tower opens in the simulator and saves to your library.</small>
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
                      {title === "Best Value"
                        ? "Gives price the most weight."
                        : title === "Balanced"
                          ? "Prioritizes workload memory and storage targets."
                          : title === "Premium" ? "Favors capacity and expansion room." : "Another combination within your limit."}
                    </p>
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
                        Memory: pc.ram.specs.sticks * pc.ram.specs.GB + " GB",
                        SSD: pc.storage.specs.capacity,
                      }).map(([key, v]) => (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                    </dl>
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
                    {balance(pc,q.resolution,q.use).reasons.slice(0,1).map(reason => <p className="!text-amber-200" key={reason}>{reason}</p>)}
                    {report.warnings.map((t) => (
                      <p key={t} className="!text-amber-200">
                        {t}
                      </p>
                    ))}
                    <button
                      className="primary w-full"
                      onClick={() => install(pc, true)}
                    >
                      {existing ? "Replace & view in 3D" : "Use & view in 3D"}
                    </button>
                    <button
                      className="mt-2 w-full"
                      onClick={() => install(pc, false)}
                    >
                      {existing ? "Replace & review" : "Use & review"}
                    </button>
                    <details className="my-4">
                      <summary className="cursor-pointer text-sky-300">
                        All {Object.keys(pc).length} parts & prices
                      </summary>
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
                          </div>
                          <div className="text-xs text-slate-400">{why[k]}</div>
                        </div>
                      ))}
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
