import { Loading } from "./Yory";
import Library, { useBuildCount } from "./Library";
import { Save } from "lucide-react";
import Guide from "./Guide";
import { Compatibility } from "./Compatibility";
import { BuildSummary } from "./BuildSummary";
import { Workshop } from "./Workshop";
import { randomBuild } from "./randomBuild";
import { Performance } from "./Performance";
import { AutoBuilder } from "./AutoBuilder";
import type { Settings } from "./three/Tower";
import { Picker } from "./Picker";
import { lazy, Suspense, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Wrench,
  CircleHelp,
  ArrowRight,
  Sparkles,
  Shuffle,
  CodeXml,
  Box,
  Cpu,
  ShieldCheck,
  FileDown,
  Trash2,
  RotateCcw,
  Check,
  Layers,
  ChevronRight,
  CircuitBoard,
  MemoryStick,
  HardDrive,
  PlugZap,
  PcCase,
  Fan,
  Snowflake,
  Gpu,
} from "lucide-react";
import { catalog, keys, money, specs, type Build, type Key } from "./catalog";
import { check } from "./check";
import "./style.css";
import "./builder.css";
import "./navigation.css";
import "./refinements.css";
const icons = {
  cpus: Cpu,
  gpus: Gpu,
  motherboards: CircuitBoard,
  ram: MemoryStick,
  storage: HardDrive,
  psus: PlugZap,
  cases: PcCase,
  coolers: Snowflake,
  fans: Fan,
};
const Scene = lazy(() => import("./three/Scene"));
const features = [
  [
    Cpu,
    "Choose your parts",
    "Pick from nine categories and track your budget in pesos.",
  ],
  [
    ShieldCheck,
    "Check compatibility",
    "Spot hardware conflicts and check power requirements.",
  ],
  [
    Box,
    "Experience in 3D",
    "Rotate your PC, tune the fans and customize RGB lighting.",
  ],
  [
    FileDown,
    "Export your build",
    "Save a PDF with your parts, costs and 3D snapshot.",
  ],
] as const;
const label = (k: Key) => catalog[k][0].category;
function Logo() {
  return (
    <strong>
      <svg width="37" height="38" viewBox="0 0 38 38">
        <path fill="#388aff" d="M0 3h10l12 16v18l-9-6V21z" />
        <path fill="#785bff" d="M15 3h8l3 4 3-4h9L25 20 20 13l1-2z" />
      </svg>
      YORFORGE
    </strong>
  );
}
const destinations = [
  ["Home", House],
  ["PC Builder", Wrench],
  ["Auto Builder", Sparkles],
  ["3D Simulator", Box],
  ["How It Works", CircleHelp],
] as const;
function App() {
  const [library, showLibrary] = useState(false);
  const [page, setPage] = useState("Home"),
    [demo, setDemo] = useState<Build>({}),
    [build, updateBuild] = useState<Build>({}),
    [key, choose] = useState<Key>("cpus"),
    [shot, capture] = useState(""),
    [name, rename] = useState("My YORFORGE PC");
  const { completed, savedCurrent } = useBuildCount(build);
  const [focusName, focusSave] = useState(false);
  function saveToLibrary() {
    focusSave(true);
    showLibrary(true);
  }
  const [settings, adjust] = useState<Settings>({
    color: "Rainbow",
    speed: 50,
    on: true,
    auto: true,
  });
  const [notice, notify] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 2500);
    return () => clearTimeout(timer);
  }, [notice]);
  const set = (pc: Build) => {
    const changes = keys.filter((k) => build[k]?.id !== pc[k]?.id);
    if (changes.length === 1) {
      const k = changes[0];
      notify(
        label(k) +
          (pc[k] ? (build[k] ? " replaced" : " added") : " removed") +
          " · " +
          money(check(pc).total),
      );
    } else notify("");
    capture("");
    updateBuild(pc);
  };
  const [simple, simplify] = useState(false);
  const go = (p: string, beginner = false) => {
    simplify(beginner);
    setPage(p);
    window.scrollTo(0, 0);
  };
  const builder = () => go("PC Builder");
  const home = page === "Home",
    sim = page === "Simulator" || page === "Demo",
    summary = page === "Summary",
    review = page === "Compatibility";
  const [reading, setReading] = useState(false);
  useEffect(() => {
    document.title = home
      ? "YorForge | Interactive 3D PC Builder"
      : page + " | YorForge";
    const section = document.getElementById("how");
    if (!section) {
      setReading(false);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setReading(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [page, home]);
  const current =
    home && reading
      ? "How It Works"
      : sim
        ? "3D Simulator"
        : review || summary
          ? "My Build"
          : page;
  function openDestination(destination: string) {
    if (destination === "3D Simulator") {
      shuffle();
      return;
    }
    if (destination === "How It Works") {
      setPage("Home");
      requestAnimationFrame(() =>
        document.getElementById("how")?.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        }),
      );
      return;
    }
    go(destination);
  }
  const reset = () => {
    if (confirm("Clear all parts and simulator settings?")) location.reload();
  };
  const report = check(build),
    { total, watts, errors, missing, warnings, ok } = report,
    count = 9 - missing.length;
  const nextPart = keys.find((k) => !build[k]);
  // Use the same checks as the compatibility report, including combined load.
  const conflicts = new Map<Key, string[]>();
  if (errors.length && (page === "PC Builder" || review)) {
    for (const k of keys) {
      if (!build[k]) continue;
      const rest = { ...build };
      delete rest[k];
      const remaining = check(rest).errors;
      const resolved = errors.filter((e) => !remaining.includes(e) &&
        (!e.startsWith("Estimated load exceeds") ||
          !remaining.some((other) => other.startsWith("Estimated load exceeds"))));
      if (resolved.length) conflicts.set(k, resolved);
    }
  }
  const status = errors.length
    ? "Incompatible"
    : missing.length
      ? "Incomplete"
      : warnings.length
        ? "Checks passed with warnings"
        : "Listed checks passed";
  const edit = (k: Key) => {
    choose(k);
    builder();
  };
  const shuffle = () => {
    setDemo(randomBuild(demo));
    go("Demo");
  };
  const startDemo = () =>
    count ? go(ok ? "Simulator" : "Compatibility") : shuffle();
  return (
    <>
      <header className="site-header">
        <div className="nav-shell">
          <button
            className="plain brand-link"
            aria-label="YorForge home"
            onClick={() => go("Home")}
          >
            <Logo />
          </button>
          <nav aria-label="Main">
            {destinations.map(([title, Icon]) => (
              <button
                key={title}
                className={"destination" + (current === title ? " active" : "")}
                aria-current={current === title ? "page" : undefined}
                onClick={() => openDestination(title)}
              >
                <Icon aria-hidden="true" />
                <span>{title}</span>
              </button>
            ))}
          </nav>
          <button
            className="plain help-shortcut"
            aria-label="How It Works"
            aria-current={current === "How It Works" ? "page" : undefined}
            onClick={() => openDestination("How It Works")}
          >
            <CircleHelp />
          </button>
          <button
            className="build-link"
            title="Open Build Library"
            aria-current={current === "My Build" ? "page" : undefined}
            aria-haspopup="dialog"
            onClick={() => showLibrary(true)}
          >
            <Layers />
            <span>
              My Builds<b key={completed}>{completed} complete</b>
            </span>
          </button>
        </div>
      </header>
      {home ? (
        <main key={page} className="wrap">
          <section className="hero">
            <div className="art">
              <Workshop />
            </div>
            <div className="copy">
              <small>
                <i /> Interactive PC Builder
              </small>
              <h1>
                Build your PC.
                <br />
                <em>See it in 3D.</em>
              </h1>
              <p>
                Pick real parts and check how they fit, or use Auto Builder
                to find a PC within your budget.
              </p>
              <div className="flex gap-3 flex-wrap">
                <button className="primary" onClick={builder}>
                  Start Building <ArrowRight />
                </button>
                <button onClick={startDemo}>
                  <Box />
                  {ok
                    ? "View my PC in 3D"
                    : count
                      ? "Review my build"
                      : "View 3D Demo"}
                </button>
              </div>
              <button
                className="begin-help"
                onClick={() => openDestination("How It Works")}
              >
                <CircleHelp /> New here? Start with the guide <ArrowRight />
              </button>
            </div>
          </section>
          <section className="features">
            {features.map(([Icon, t, d]) => (
              <article key={t}>
                <div className="feature-symbol">
                  <Icon />
                </div>
                <h3>{t}</h3>
                <p>{d}</p>
              </article>
            ))}
          </section>
          <Guide
            build={build}
            edit={edit}
            review={() => go("Compatibility")}
            simulate={() => go("Simulator")}
            auto={() => go("Auto Builder", true)}
            library={() => showLibrary(true)}
            builder={builder}
            ready={ok}
          />
        </main>
      ) : (
        <main
          key={page}
          className={
            "wrap inner " +
            (page === "PC Builder" ? "builder" : sim ? "studio-page" : "")
          }
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2>
              {page === "Demo" ? "3D Demo" : summary ? "Build Summary" : page}
            </h2>
            {count > 0 && page !== "Demo" && page !== "Auto Builder" && (
              <button
                className="save-pc"
                onClick={savedCurrent ? () => showLibrary(true) : saveToLibrary}
              >
                {savedCurrent ? (
                  <>
                    <Check />
                    Saved in Build Library
                  </>
                ) : (
                  <>
                    <Save />
                    Save to Build Library
                  </>
                )}
              </button>
            )}
            {page === "Demo" && (
              <button className="primary" onClick={shuffle}>
                <Shuffle />
                Shuffle build
              </button>
            )}
            {(page === "PC Builder" || (page === "Demo" && count > 0)) && (
              <button
                className={count && !ok ? "review-shortcut" : undefined}
                onClick={startDemo}
              >
                {ok
                  ? "View my PC in 3D"
                  : count
                    ? "Review my build"
                    : "View 3D Demo"}
              </button>
            )}

            {page === "Demo" || page === "Auto Builder" ? (
              <button onClick={builder}>
                Open builder <ArrowRight />
              </button>
            ) : count > 0 ? (
              <button onClick={reset}>
                <RotateCcw />
                Reset Build
              </button>
            ) : null}
          </div>
          {page === "Auto Builder" ? (
            <AutoBuilder
              simple={simple}
              existing={count > 0}
              install={(pc, view) => {
                set(pc);
                choose("cpus");
                go(view ? "Simulator" : "Compatibility");
              }}
            />
          ) : sim ? (
            <Suspense fallback={<Loading label="Opening the 3D workshop" />}>
              {page === "Demo" && (
                <p className="demo-spec">
                  {demo.cases?.brand} {demo.cases?.name} · {demo.cpus?.name} ·{" "}
                  {demo.gpus?.name} · {money(check(demo).total)}
                </p>
              )}
              <Scene
                key={page === "Demo" ? demo.cases?.id : "own"}
                build={page === "Demo" ? demo : build}
                settings={settings}
                adjust={adjust}
                finish={(img) => {
                  if (page === "Demo") {
                    if (
                      count &&
                      !confirm(
                        "Replace your current parts with this demo build?",
                      )
                    )
                      return;
                    set(demo);
                    builder();
                  } else {
                    capture(img);
                    go("Summary");
                  }
                }}
                demoMode={page === "Demo"}
              />
            </Suspense>
          ) : summary && ok ? (
            <BuildSummary
              pc={build as Required<Build>}
              name={name}
              rename={rename}
              shot={shot}
              edit={edit}
              revisit={() => go("Simulator")}
              review={() => go("Compatibility")}
            />
          ) : (
            <div className={"layout " + (review ? "report" : "")}>
              {!review ? (
                <>
                  <button
                    className="mobile-build"
                    onClick={() => go("Compatibility")}
                  >
                    <span>{count}/9 parts · {watts} W
                      <strong>{errors.length ? "Review conflicts" : nextPart ? "Next · " + label(nextPart) : "Review build"}</strong>
                    </span>
                    <b>{money(total)}</b><ArrowRight />
                    <progress aria-label="Parts selected" value={count} max={9} />
                  </button>

                  <aside>
                    <small>Components</small>
                    {keys.map((k) => {
                      const Icon = icons[k];
                      return (
                        <button
                          key={k}
                          className={(key === k ? "chosen " : "") + (conflicts.has(k) ? "has-conflict" : "")}
                          aria-pressed={key === k}
                          title={conflicts.get(k)?.join(" ")}
                          ref={(el) => {
                            if (el && key === k && el.parentElement) {
                              const rail = el.parentElement;
                              if (rail.scrollWidth > rail.clientWidth)
                                rail.scrollLeft =
                                  el.offsetLeft - rail.offsetLeft - 16;
                            }
                          }}
                          onClick={() => {
                            choose(k);
                            window.scrollTo(0, 0);
                          }}
                        >
                          <Icon />
                          <span>{label(k)}</span>
                          {conflicts.has(k) ? (
                            <span aria-hidden="true" className="conflict-mark">!</span>
                          ) : build[k] ? (
                            <Check color="aquamarine" />
                          ) : (
                            <ChevronRight />
                          )}
                        </button>
                      );
                    })}
                  </aside>
                  <section>
                    <Picker
                      key={key}
                      category={key}
                      build={build}
                      onPick={(p) => {
                        set({ ...build, [key]: p });
                        const next = keys.find((k) => k !== key && !build[k]);
                        if (next) choose(next);
                        window.scrollTo(0, 0);
                      }}
                    />
                  </section>
                </>
              ) : null}
              <article className="build-list">
                <h3>{count} of 9 parts selected</h3>
                <progress aria-label="Parts selected" value={count} max={9} />
                {!review && !errors.length && nextPart && (
                  <button className="next-part" onClick={() => {
                    choose(nextPart);
                    requestAnimationFrame(() => {
                      const search = document.getElementById("part-search");
                      search?.focus({ preventScroll: true });
                      search?.scrollIntoView({ block: "center" });
                    });
                  }}>
                    Next · {label(nextPart)} <ArrowRight />
                  </button>
                )}
                {!review && (
                  <div className="build-state" aria-live="polite">
                    <span
                      className={
                        errors.length
                          ? "text-rose-300"
                          : ok
                            ? "text-emerald-300"
                            : "text-sky-300"
                      }
                    >
                      {errors.length
                        ? errors.length + (errors.length === 1 ? " conflict" : " conflicts")
                        : ok
                          ? status
                          : missing.length + " left"}
                    </span>
                    {watts} W est.
                  </div>
                )}
                {keys.map((k) => {
                  const p = build[k];
                  return (
                    <div className={"row " + (p ? "filled" : "") + (conflicts.has(k) ? " has-conflict" : "")} key={k}>
                      {p && !review && <img alt="" src={p.image} />}
                      <button
                        className="plain text-left flex-1"
                        onClick={() => edit(k)}
                      >
                        <span>{label(k)}</span>
                        {conflicts.has(k) && <small className="conflict-text">Check fit</small>}
                        {p
                          ? p.brand + " " + p.name + " · " + p.color
                          : "+ Select"}
                        {p && review && <p>{specs(p)}</p>}
                      </button>
                      {p && (
                        <>
                          {money(p.price)}
                          <button
                            aria-label={"Remove " + label(k)}
                            className="plain"
                            onClick={() => {
                              const next = { ...build };
                              delete next[k];
                              set(next);
                              choose(k);
                              window.scrollTo(0, 0);
                            }}
                          >
                            <Trash2 />
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
                <h3 className="flex justify-between">
                  Total <em>{money(total)}</em>
                </h3>
                <p>
                  DynaQuest PC · PHP snapshot, Dec 21, 2026. Stock and prices
                  may change.
                </p>
                {!review && (
                  <button
                    className="primary w-full"
                    onClick={() => go("Compatibility")}
                  >
                    Check compatibility <ArrowRight />
                  </button>
                )}
              </article>
              {review && (
                <Compatibility
                  build={build}
                  status={status}
                  set={set}
                  builder={builder}
                  summary={() => go("Summary")}
                  simulate={() => go("Simulator")}
                />
              )}
            </div>
          )}

          {(review || summary) && ok && (
            <Performance
              build={build}
              apply={(next) => {
                set(next);
                go("Compatibility");
              }}
            />
          )}
        </main>
      )}
      {library && (
        <Library
          rename={rename}
          build={build}
          name={name}
          completed={completed}
          focusName={focusName}
          review={() => {
            showLibrary(false);
            focusSave(false);
            go("Compatibility");
          }}
          create={() => {
            showLibrary(false);
            focusSave(false);
            go("Auto Builder", true);
          }}
          close={() => {
            focusSave(false);
            showLibrary(false);
          }}
          load={(pc, title) => {
            set(pc);
            focusSave(false);
            rename(title);
            choose(keys.find((k) => !pc[k]) ?? "cpus");
            showLibrary(false);
            go("Compatibility");
          }}
        />
      )}
      {notice && (
        <div className="y-notice" role="status">
          <Check size={17} />
          {notice}
        </div>
      )}
      <footer className="wrap flex justify-between items-center flex-wrap">
        <Logo />
        <span className="credit">
          <CodeXml size={18} />
          Developed by <b>Yory</b>
        </span>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
