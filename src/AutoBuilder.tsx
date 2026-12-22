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
  ["gpu", "Graphics", ["Any", "NVIDIA", "AMD"]],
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
            <div className="auto-quick">
              {[50000, 100000, 150000, 200000].map((n) => (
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
                together and show up to three options.
              </p>
              <p>
                The price covers the PC tower. A monitor, keyboard and mouse are
                separate.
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
            Compare up to three PCs. Your build stays unchanged until you pick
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
                "No matching combination found. Try another case, cooling type or processor."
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
                Prices use the DynaQuest snapshot. Each PC includes a dedicated
                GPU and meets the recommended PSU rating.
              </p>
              <div className="grid gap-4 lg:grid-cols-3">
                {data.results.map(({ pc, title, report, why }) => (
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
                    <h3 className="mt-2">{money(report.total)}</h3>
                    <div className="auto-bar">
                      <i
                        style={{ width: (100 * report.total) / q.budget + "%" }}
                      />
                    </div>
                    <div className="text-emerald-300 text-sm">
                      {money(q.budget - report.total)} remaining
                    </div>
                    <p>
                      {title === "Best Value"
                        ? "Gives price the most weight."
                        : title === "Balanced"
                          ? "Prioritizes workload memory and storage targets."
                          : "Favors capacity and expansion room."}
                    </p>
                    <div className="auto-photos">
                      {[pc.cases, pc.gpus, pc.coolers].map((p) => (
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
                        GPU: pc.gpus.name,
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
                            ].filter((p) => p.color === q.finish).length
                          }
                          /5 visible parts
                        </div>
                      )}
                      {q.brand !== "Any" && (
                        <div>
                          {q.brand} matches{" "}
                          {keys.filter((k) => pc[k].brand === q.brand).length}/9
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
                        All 9 parts & prices
                      </summary>
                      {keys.map((k) => (
                        <div
                          key={k}
                          className="border-t border-slate-700 py-3 text-sm"
                        >
                          <div className="flex justify-between text-sky-300">
                            <span>{pc[k].category}</span>
                            <span>{money(pc[k].price)}</span>
                          </div>
                          <div className="my-1">
                            {pc[k].brand} {pc[k].name} · {pc[k].color}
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
