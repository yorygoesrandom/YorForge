import { kitsOf } from "../memory";
import { drivesOf } from "../drives";
import { Loading, Tip } from "../Yory";
import { useAssemblyAudio } from "./useAssemblyAudio";
import "./studio.css";
import { views, useCameraRig } from "./useCameraRig";
import {
  Maximize,
  Minimize,
  SlidersHorizontal,
  Wind,
  Box,
  PanelRightClose,
  ScanEye,
} from "lucide-react";
import { Performance } from "../Performance";
import { initial, type Lab } from "./Lab";
import { mountPlan } from "../chassis";
import { coolingEstimate } from "../hardware";
import { placement } from "../placement";
import { Suspense, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ProductPhoto } from "../ProductPhoto";
import { useLayoutEffect } from "react";
import type { PerspectiveCamera } from "three";
import { OrbitControls } from "@react-three/drei/core/OrbitControls.js";
import { useProgress } from "@react-three/drei/core/Progress.js";
import type { OrbitControls as Controls } from "three-stdlib";
import {
  Power,
  Pause,
  Play,
  Plus,
  Minus,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import { keys, specs, type Build, type Key } from "../catalog";
import Tower, {
  sequence,
  colors,
  tune,
  type Zone,
  type Tune,
  type Settings,
} from "./Tower";
import { Studio } from "./Studio";
import { Turntable } from "./Turntable";

function FitView() {
  const { width, height } = useThree((state) => state.size);
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  useLayoutEffect(() => {
    camera.fov =
      (2 * Math.atan(Math.max(0.42, (0.355 * height) / width)) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  }, [width, height, camera]);
  return null;
}
export default function Scene({
  build,
  settings: s,
  adjust,
  finish,
  demoMode,
}: {
  build: Build;
  settings: Settings;
  adjust: (s: Settings) => void;
  finish: (img: string) => void;
  demoMode: boolean;
}) {
  const drives = drivesOf(build.storage);
  const [driveIndex, selectDrive] = useState(0);
  const [focus, pick] = useState<Key | null>(null),
    [reset, resetView] = useState(0),
    dragging = useRef(false),
    controls = useRef<Controls>(null!),
    snap = useRef<() => string>(() => ""),
    [ready, setReady] = useState(false);
  const { loaded, total, active: loadingAssets } = useProgress();
  const [supported] = useState(() => {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!context;
  });
  const lightMode =
    s.lightMode ??
    (navigator.hardwareConcurrency <= 4 ||
      matchMedia("(pointer: coarse)").matches);
  const stageRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useLayoutEffect(() => {
    let inView = true;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    document.addEventListener("visibilitychange", sync);
    observer.observe(stageRef.current!);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      observer.disconnect();
    };
  }, []);
  const update = (change: Partial<Settings>) => adjust({ ...s, ...change });
  const [zone, target] = useState<Zone | "All">("All");
  const active = zone === "All" ? s : tune(s, zone);
  const { fanCount, side } = placement(build);
  const caseId = build.cases!.id,
    kitId = build.fans!.id;
  const fanLayout =
    s.fanLayout?.caseId === caseId && s.fanLayout.kitId === kitId
      ? { ...s.fanLayout, start: s.fanLayout.start % fanCount }
      : { caseId, kitId, start: 0, reverse: false };
  const mounts = mountPlan(build.cases!.name, build.fans!.specs.count,
    !!build.coolers!.specs.radiator, fanLayout.start);
  const exhausting = (m: (typeof mounts)[number]) => m.exhaust !== (!m.stock && fanLayout.reverse);
  const running = tune(s, "Case").speed > 0 ? mounts : [];
  const intakes = running.filter((m) => !exhausting(m)).length;
  const radiatorFans = tune(s, "CPU").speed && build.coolers!.specs.radiator
    ? build.coolers!.specs.fans : 0;
  const lit =
    zone === "All" ||
    (zone === "CPU"
      ? build.coolers?.name.includes("ARGB") ||
        build.coolers?.specs.lighting === "ARGB"
      : zone === "Memory"
        ? kitsOf(build.ram).some(k=>k.name.includes("RGB"))
        : zone === "Case"
          ? build.fans?.specs.lighting === "ARGB" ||
            build.cases?.name.includes("Velox") ||
            (fanCount > (build.fans?.specs.count ?? 0) &&
              build.cases?.name !== "3200D RS")
          : false);
  function apply(change: Partial<Tune>) {
    const overrides = { ...s.overrides };
    if (zone === "All") {
      for (const key of Object.keys(overrides) as Zone[]) {
        const z = { ...overrides[key] };
        for (const k of Object.keys(change)) delete z[k as keyof Tune];
        overrides[key] = z;
      }
      update({ ...change, overrides });
    } else
      update({
        overrides: { ...overrides, [zone]: { ...overrides[zone], ...change } },
      });
  }
  const rig = useCameraRig(controls);
  const workspace = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLElement>(null);
  const [full, expand] = useState(false),
    [collapsed, hide] = useState(false),
    [angle, setAngle] = useState<string>("Perspective");
  useLayoutEffect(() => {
    const changed = () =>
      expand(document.fullscreenElement === workspace.current);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) expand(false);
    };
    document.addEventListener("fullscreenchange", changed);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  async function fullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (full) {
      expand(false);
      return;
    }
    try {
      await workspace.current!.requestFullscreen();
    } catch {
      expand(true);
    }
  }
  function preset(name: keyof typeof views) {
    setAngle(name);
    pick(null);
    resetView((v) => v + 1);
    update({ auto: false });
    rig.glide(views[name]);
  }
  const zoom = (n: number) => {
    const o = controls.current;
    if (!o) return;
    rig.stop();
    o.object.position.sub(o.target).multiplyScalar(n).add(o.target);
    o.update();
  };
  const inspect = (key: Key | null) => {
    pick(key);
    if (key) {
      hide(false);
      setAngle("");
      update({ auto: false });
      resetView((n) => n + 1);
      if (panel.current) panel.current.scrollTop = 0;
      if (window.innerWidth <= 960 && !full)
        stageRef.current?.scrollIntoView({ block: "center" });
      if (key === "coolers" && build.coolers?.specs.radiator)
        rig.glide([1.15, -0.85, 7.4], 1.35);
      else if (key === "cpus" || key === "ram" || key === "coolers")
        rig.glide([0.4, 1.6, 7.3], 1.2);
      else if (key === "gpus" || key === "storage")
        rig.glide([0.7, 0.8, 8], 0.45);
      else if (key === "psus") rig.glide([1, -0.65, 8], -0.65);
      else rig.glide(views.Perspective);
    } else if (focus) {
      setAngle("Perspective");
      rig.glide(views.Perspective);
    }
  };
  const [lab, configure] = useState(initial),
    standard = sequence(lab).filter(k => build[k] && (k !== "fans" || build.fans?.specs.count)).flatMap(k => k === "storage" ? drives.map(() => k) : [k]),
    loop = lab.mode === "Loop",
    tank = lab.mode === "Tank",
    experimental = loop || tank;
  const cooling = coolingEstimate(build as Required<Build>, fanLayout.start, fanLayout.reverse,
    tune(s,"Case").speed, tune(s,"CPU").speed, loop);
  const allowed =
    (build.cases?.specs.topRadiators as readonly number[] | undefined)?.includes(360) &&
    ["AM4", "AM5", "LGA1700"].includes(build.cpus!.specs.socket);
  function change(v: Partial<Lab>) {
    configure({ ...lab, ...v });
    if (v.mode) {
      begin(-1);
      target("All");
      update({ airflow: false });
    }
  }
  function toggle(
    a: string,
    b: string,
    value: boolean,
    set: (x: boolean) => void,
  ) {
    return (
      <div className="flex gap-1 mt-2">
        {[a, b].map((l, i) => (
          <button
            key={l}
            aria-pressed={value === !!i}
            className={"flex-1 !p-2 text-xs " + (value === !!i ? "chosen" : "")}
            onClick={() => set(!!i)}
          >
            {l}
          </button>
        ))}
      </div>
    );
  }
  const sound = useAssemblyAudio();
  const [step, stepTo] = useState(-1),
    [moving, move] = useState(false);
  const [custom, arrange] = useState<typeof standard | null>(null);
  const [attempt, resetDrag] = useState(0);
  const [cable, plug] = useState(0);
  const [prepared, prepare] = useState(false);
  const [waiting, promptAction] = useState(false);
  const [missed, setMissed] = useState(false);
  const order = custom ?? standard;
  const slot = order.slice(0, Math.max(0, step)).filter(k => k === "storage").length;
  const bay = drives[slot]?.specs.bay;
  const lessons: Record<Key, string> = {
    cpus: "If the CPU rocks, stop. Line up the corner triangle and socket notches before lowering it.",
    motherboards: "Check the rear ports and each screw hole. Remove any extra standoff under the board before fastening it.",
    ram: "If a clip stays open, compare the notch with the slot divider. Press evenly at both ends.",
    gpus: "If the card sits crooked, check the rear slot covers and the PCIe latch before reseating it.",
    storage: bay ? "Secure the drive. Connect the narrow SATA data cable to the motherboard and the wide power plug to the PSU." : "Insert the drive at an angle, then lower the free end onto the matching standoff.",
    fans: "Look for the airflow arrow on the frame. Leave the intake and exhaust clear of cables.",
    coolers: "Check the mounting kit and remove protective film. Tighten opposite screws in small turns.",
    psus: "Check that the fan faces a vent and use the modular cables supplied for this power supply.",
    cases: "Check the panel tabs before sliding the cover into place.",
  };
  const guided = step >= 0,
    current = order[step],
    part = current === "storage" ? drives[slot] : current && build[current];
  const hints: Record<(typeof order)[number], string> = {
    psus: build.cases?.specs.maxPsuMM ? "Attach the power supply to the upper bracket and leave space for the GPU." : "Slide the power supply into the rear opening.",
    motherboards: tank
      ? "Position the board on the tank mounting rails."
      : "Align the rear ports and standoff holes with the case tray.",
    cpus: "Match the corner marker and lower the CPU into the socket.",
    storage: bay ? (tank ? "Keep the SATA drive outside the tank." : "Seat the drive in the " + bay + " tray, then connect SATA data and power.") : "Align the keyed edge with the M.2 connector.",
    ram: "Line up the notches with the listed DIMM positions.",
    fans: "Fit the selected fans to the case mounts.",
    coolers: build.coolers?.specs.radiator
      ? build.cases?.specs.sideRadiators ? "Secure the radiator to the side bracket and seat the pump." : "Align the pump over the CPU and the radiator with the top mounts."
      : "Center the heatsink base on the CPU.",
    gpus: tank
      ? "Seat the graphics card on the primary PCIe connector inside the tank."
      : "Align the graphics card with the primary PCIe slot and rear openings.",
  };
  const action =
    current === "cpus"
      ? "Lift retention lever"
      : current === "ram"
        ? "Open memory clips"
        : current === "coolers"
          ? "Apply thermal paste"
          : current === "motherboards" || (current === "storage" && !bay)
            ? "Turn screwdriver"
            : null;
  function manualDrop() {
    setMissed(false);
    if (action && !prepared) promptAction(true);
    else move(true);
  }
  function startInstall() {
    setMissed(false);
    promptAction(false);
    prepare(true);
    move(true);
  }
  function canPick(key: (typeof order)[number]) {
    const placed = order.slice(0, step);
    if (key === "psus" || key === "motherboards" || key === "fans" || (key === "storage" && bay)) return true;
    if (!placed.includes("motherboards")) return false;
    if (key === "coolers")
      return (
        placed.includes("cpus") &&
        (!loop || !lab.gpu || placed.includes("gpus"))
      );
    return true;
  }
  function begin(n: number) {
    setMissed(false);
    promptAction(false);
    prepare(false);
    plug(0);
    if (n < 0) arrange(null);
    pick(null);
    move(false);
    stepTo(n);
    if (n >= 0 && window.innerWidth <= 960 && !full)
      stageRef.current?.scrollIntoView({ block: "center" });
    resetView((v) => v + 1);
    setAngle(n < 0 ? "Perspective" : "");
    rig.glide(
      n < 0 ? views.Perspective : [n === 0 && !tank ? -6 : 2.4, 1.6, 11],
    );
    if (panel.current) panel.current.scrollTop = 0;
  }
  const inspected = drives[driveIndex] ?? drives[0];
  const p = focus === "storage" ? inspected : focus && build[focus];
  return (
    <div
      ref={workspace}
      className={
        "controls studio" +
        (full ? " immersive" : "") +
        (collapsed && !guided ? " closed" : "")
      }
    >
      <section>
        <div className="stage relative" ref={stageRef}>
          {!supported ? (
            <article>
              WebGL 2 is unavailable. Enable hardware acceleration or try
              another browser. You can still export the parts list.
            </article>
          ) : (
            <>
              {!ready && (
                <Loading
                  label={
                    loadingAssets
                      ? "Loading your components"
                      : "Preparing the first frame"
                  }
                  loaded={loaded}
                  total={total}
                />
              )}
              <Canvas
                frameloop={visible || moving ? "always" : "demand"}
                shadows={lightMode ? false : "soft"}
                dpr={lightMode ? 0.85 : [1, 1.5]}
                gl={{ antialias: true, preserveDrawingBuffer: false }}
                camera={{ position: [6.35, 2.65, 9.1], fov: 39 }}
                onCreated={({ gl, scene, camera }) => {
                  snap.current = () => {
                    gl.render(scene, camera);
                    return gl.domElement.toDataURL("image/png");
                  };
                }}
              >
                <FitView />
                <Suspense fallback={null}>
                  <Ready done={setReady} />
                  <Studio lightMode={lightMode} />
                  <Turntable
                    auto={!guided && s.auto}
                    reset={reset}
                    dragging={dragging}
                  >
                    <Tower
                      lab={lab}
                      build={(focus === "storage" ? {...build, storage: inspected} : build) as Required<Build>}
                      settings={guided ? { ...s, on: false } : s}
                      assembly={
                        guided
                          ? {
                              step,
                              order,
                              attempt,
                              cable,
                              free: !!custom,
                              prepared,
                              stopCamera: rig.stop,
                              drop: manualDrop,
                              missed: () => setMissed(true),
                              moving,
                              cue: sound.play,
                              done: () => {
                                move(false);
                                prepare(false);
                                if (!part) {
                                  plug(cable + 1);
                                  return;
                                }
                                if (step === 0) begin(1);
                                else stepTo(step + 1);
                              },
                            }
                          : undefined
                      }
                      focus={focus}
                      pick={guided ? () => {} : inspect}
                    />
                  </Turntable>
                </Suspense>
                <OrbitControls
                  ref={controls}
                  onStart={() => {
                    rig.stop();
                    setAngle("");
                    dragging.current = true;
                  }}
                  onEnd={() => {
                    dragging.current = false;
                  }}
                  enablePan={false}
                  minDistance={4}
                  maxDistance={20}
                  makeDefault
                />
              </Canvas>
            </>
          )}
          {guided && waiting && (
            <button className="mount-action" onClick={startInstall}>
              {action}
            </button>
          )}
          {supported && (
            <>
              <div className="viewbar">
                <div
                  className="presets"
                  role="group"
                  aria-label="Camera presets"
                >
                  {(Object.keys(views) as (keyof typeof views)[]).map(
                    (name) => (
                      <button
                        key={name}
                        aria-label={name + " view"}
                        aria-pressed={angle === name && !s.auto}
                        onClick={() => preset(name)}
                      >
                        {name === "Perspective" ? <Box /> : name}
                      </button>
                    ),
                  )}
                </div>
                <div className="stage-actions">
                  {!guided && (
                    <button
                      title={collapsed ? "Show settings" : "Hide settings"}
                      aria-label={collapsed ? "Show settings" : "Hide settings"}
                      onClick={() => hide(!collapsed)}
                    >
                      {collapsed ? <SlidersHorizontal /> : <PanelRightClose />}
                    </button>
                  )}
                  <button
                    title={full ? "Exit fullscreen" : "Fullscreen"}
                    aria-label={full ? "Exit fullscreen" : "Fullscreen"}
                    onClick={fullscreen}
                  >
                    {full ? <Minimize /> : <Maximize />}
                  </button>
                </div>
              </div>
              <div className="camera-dock">
                <button
                  title="Auto rotate"
                  aria-label="Auto rotate"
                  aria-pressed={s.auto && !guided}
                  disabled={guided}
                  onClick={() => update({ auto: !s.auto })}
                >
                  {s.auto ? <Pause /> : <Play />}
                  <span>Auto rotate</span>
                </button>
                {!guided && !tank && (
                  <button
                    title="Airflow"
                    aria-label="Airflow"
                    className={s.airflow ? "chosen" : ""}
                    aria-pressed={!!s.airflow}
                    onClick={() => {
                      inspect(null);
                      if (!s.airflow) {
                        resetView((n) => n + 1);
                        rig.glide([2.7, 1.6, 11]);
                        setAngle("");
                      }
                      update({ airflow: !s.airflow });
                    }}
                  >
                    <Wind />
                    <span>Airflow</span>
                  </button>
                )}
                <button aria-label="Zoom in" onClick={() => zoom(0.85)}>
                  <Plus />
                </button>
                <button aria-label="Zoom out" onClick={() => zoom(1.18)}>
                  <Minus />
                </button>
                <button
                  aria-label="Reset camera"
                  title="Reset camera"
                  onClick={() => {
                    rig.glide(views.Perspective);
                    setAngle("Perspective");
                    resetView((n) => n + 1);
                    pick(null);
                  }}
                >
                  <RotateCcw />
                  <span>Reset camera</span>
                </button>
              </div>
            </>
          )}
        </div>
        <p className={guided ? "assembly-hint" : undefined}>
          {guided
            ? <>
                <span className="pick-hint">Drag the part inside the blue brackets</span>
                <span className="move-hint">Move to the dashed ring</span>
                <span className="release-hint">Release to install</span>
              </>
            : "Drag to orbit · Scroll to zoom"}{" "}
          {guided
            ? "· Power disconnected"
            : experimental
              ? "· Concept preview"
              : "· Click a part to inspect"}
        </p>
        {s.airflow && !guided && (
          <p>
            {focus ? (
              "Select Full assembly to see airflow."
            ) : !s.on ? (
              "Power off · Airflow paused"
            ) : (
              <>
                <span className="text-cyan-300">Intake · {intakes}</span>{" / "}
                <span className="text-orange-300">Exhaust · {running.length - intakes + (loop ? (tune(s, "CPU").speed ? 3 : 0) : radiatorFans)}</span>
                {" · Active case and radiator fans. Illustrative paths only."}
                <br />
                {cooling.balance} · ~{cooling.heat} W estimated component load.
                {" "}Balance uses fan size and speed. Filters, radiator resistance and room temperature vary.
                {build.cases?.name.includes("Velox") && " · Air passes around the front glass through side vents."}
                {side && (fanLayout.reverse
                  ? " · Kit direction reversed. Stock fans keep their original direction."
                  : " · Side vents feed the case. Lower mesh feeds the fan below the graphics card.")}
                {side && supported && (
                  <button
                    className="plain text-cyan-300"
                    onClick={() => {
                      if (angle === "Vents") return preset("Interior");
                      setAngle("Vents");
                      resetView((v) => v + 1);
                      update({ auto: false });
                      rig.glide([4.5, 1.4, -10]);
                    }}
                  >
                    {angle === "Vents" ? "Show interior" : "Show side vents"}
                  </button>
                )}
              </>
            )}
          </p>
        )}
        {!guided && !experimental && <Performance build={build} />}
      </section>
      <article ref={panel} className="console">
        {guided ? (
          <div>
            <div className="text-sky-300 text-xs tracking-widest font-bold">
              {custom ? "FREE ASSEMBLY" : "GUIDED ASSEMBLY"} ·{" "}
              {Math.min(step + 1, order.length + 1)} / {order.length + 1}
            </div>
            <div className="flex gap-1 my-4">
              {[...order, "cables"].map((k, i) => (
                <span
                  key={i}
                  className={
                    "h-1 flex-1 rounded " +
                    (i < step
                      ? "bg-emerald-300"
                      : i === step
                        ? "bg-sky-400"
                        : "bg-slate-700")
                  }
                />
              ))}
            </div>
            {custom && part && (
              <label>
                Choose next part
                <select
                  disabled={moving || waiting}
                  value={current}
                  onChange={(e) => {
                    const k = e.target.value as (typeof order)[number];
                    arrange([
                      ...order.slice(0, step),
                      k,
                      ...order.slice(step).filter((_,i,rest) => i !== rest.indexOf(k)),
                    ]);
                    prepare(false);
                  }}
                >
                  {[...new Set(order.slice(step))].map((k) => (
                    <option key={k} value={k} disabled={!canPick(k)}>
                      {build[k]?.category}
                      {canPick(k) ? "" : " (locked)"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div aria-live="polite">
              {loop && current === "coolers" ? (
                <>
                  <h3>Custom loop</h3>
                  <Tip>
                    Fit the CPU block, top radiator, reservoir and{" "}
                    {lab.soft ? "soft" : "hard"} tubing
                    {lab.gpu ? " with GPU return" : ""}.
                  </Tip>
                </>
              ) : part ? (
                <>
                  <h3>{part.category}{current === "storage" && drives.length > 1 && " · " + (slot + 1) + " of " + drives.length}</h3>
                  <ProductPhoto storageSlot={current === "storage" ? slot : undefined} part={part} category={current} build={build} />
                  <strong>
                    {part.brand} {part.name} · {part.color}
                  </strong>
                  {!custom && <Tip>{hints[current]}</Tip>}
                  {current === "fans" && (
                    <fieldset disabled={moving}>
                      <label>
                        First kit mount
                        <select
                          value={fanLayout.start}
                          onChange={(e) =>
                            update({
                              fanLayout: {
                                ...fanLayout,
                                start: Number(e.target.value),
                              },
                            })
                          }
                        >
                          {mounts.map(({face}, i) => (
                            <option value={i} key={i}>
                              {face === "Shroud" ? "Above power supply" : face === "Rear" ? face
                                : face + " " + (1 + mounts.slice(0, i).filter((m) => m.face === face).length)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Kit airflow
                        <select
                          value={Number(fanLayout.reverse)}
                          onChange={(e) =>
                            update({
                              fanLayout: {
                                ...fanLayout,
                                reverse: !!Number(e.target.value),
                              },
                            })
                          }
                        >
                          <option value="0">Standard direction</option>
                          <option value="1">Reverse selected kit</option>
                        </select>
                      </label>
                    </fieldset>
                  )}
                  <p className="!text-sky-300">
                    {tank && current === "gpus"
                      ? "Tank fit unverified"
                      : tank && current === "motherboards"
                        ? build.motherboards?.specs.format
                        : current === "fans" && fanLayout.start
                          ? "Kit begins at " + mounts[fanLayout.start].face.toLowerCase() + " mount"
                          : current === "storage" ? placement({...build, storage: drives[slot]}).notes.storage : placement(build).notes[current]}
                  </p>
                </>
              ) : (
                <>
                  {tank ? (
                    <>
                      <h3>Fill & seal</h3>
                      <p>
                        Preview the sealed tank with simulated dielectric fluid
                        and {lab.two ? "a condenser" : "circulation"}.
                      </p>
                    </>
                  ) : (
                    <>
                      <h3>Connect & close</h3>
                      <p>
                        {cable === 0
                          ? "Drag the motherboard power harness to the board socket."
                          : cable === 1 && build.gpus
                            ? "Connect the graphics card power lead."
                            : build.gpus ? "Power leads connected. Close the panel to finish." : "Power connected. Plug your display into the motherboard."}
                      </p>
                    </>
                  )}
                </>
              )}
            </div>
            {!moving && !waiting && (
              <details key={step + "-" + missed} open={missed} className="studio-fold">
                <summary>{missed ? "Missed the mount · Try again" : "What if it doesn’t fit?"}</summary>
                <p>{part ? lessons[current] : tank ? "Keep the chamber sealed before starting circulation." : "Match the connector key and latch. CPU and GPU power leads are not interchangeable."}</p>
                {missed && <p>Drag the part to the dashed ring. Release when the ring turns solid.</p>}
              </details>
            )}
            {part && !moving && !waiting && (
              <p>
                Drag inside the blue brackets. Release when the dashed ring turns solid. Orbit from empty space.
              </p>
            )}

            <button
              className="primary w-full"
              disabled={moving || waiting}
              onClick={() => {
                if (part) startInstall();
                else {
                  sound.play("snap");
                  begin(-1);
                }
              }}
            >
              {moving
                ? "Installing…"
                : part
                  ? "Auto install " +
                    (loop && current === "coolers"
                      ? "custom loop"
                      : part.category)
                  : "Complete assembly"}
              <ArrowRight />
            </button>
            <div className="tools">
              <button
                disabled={moving || (step === 0 && !waiting)}
                onClick={() => {
                  if (waiting) {
                    promptAction(false);
                    begin(step);
                    resetDrag((v) => v + 1);
                  } else if (cable) plug(cable - 1);
                  else begin(step - 1);
                }}
              >
                Undo step
              </button>
              <button onClick={() => begin(-1)}>Exit guide</button>
              <button
                aria-pressed={sound.enabled}
                disabled={sound.failed}
                onClick={sound.toggle}
              >
                {sound.failed
                  ? "Audio unavailable"
                  : sound.enabled
                    ? "Sound on"
                    : "Sound off"}
              </button>
            </div>
          </div>
        ) : (
          <>
            {!experimental && (
              <div className="inspection">
                {" "}
                <label className="block mt-4">
                  <small>
                    <ScanEye size={16} />
                    Inspect component
                  </small>
                  <select
                    value={focus || ""}
                    onChange={(e) => inspect((e.target.value as Key) || null)}
                  >
                    <option value="">Full assembly</option>
                    {keys.filter(k => build[k]).map((k) => (
                      <option key={k} value={k}>
                        {build[k]?.category} · {build[k]?.brand}{" "}
                        {build[k]?.name} · {build[k]?.color}
                      </option>
                    ))}
                  </select>
                </label>
                {p && (
                  <>
                    {focus === "storage" && drives.length > 1 && (
                      <select aria-label="Inspect drive" value={driveIndex} onChange={e=>selectDrive(Number(e.target.value))}>
                        {drives.map((d,i)=><option key={i} value={i}>{i ? "Drive " + (i+1) : "System"} · {d.name}</option>)}
                      </select>
                    )}
                    <ProductPhoto storageSlot={focus === "storage" ? driveIndex : undefined} part={p} category={focus!} build={build} />
                    <h3>
                      {p.brand} {p.name} · {p.color}
                    </h3>
                    <p>
                      {focus && (
                        <strong className="block text-sky-300">
                          {focus === "fans" ? fanCount + " mounted case fans" : focus === "storage" ? placement({...build, storage: inspected}).notes.storage : placement(build).notes[focus]}
                        </strong>
                      )}
                      {specs(p)}{" "}
                      {focus === "gpus" && " · Card rotated for inspection"}{" "}
                      {focus === "cpus" && " · Cooler hidden for inspection"}
                      {focus === "fans" && " · " + mounts.filter(m => m.stock).length + " factory fans retained, " + mounts.filter(m => !m.stock).length + " from your kit."}
                      {focus === "psus" &&
                        build.cases?.name.includes("6500D") &&
                        " · PSU moved out of the rear chamber for inspection"}
                    </p>
                    {focus === "fans" && <ul className="mount-list">
                      {mounts.map((m, i) => <li key={i}>
                        <span>{m.face} · {m.size} mm · {m.stock ? "Stock" : "Kit"}</span>
                        <b className={exhausting(m) ? "text-orange-300" : "text-cyan-300"}>
                          {exhausting(m) ? "Exhaust" : "Intake"}
                        </b>
                      </li>)}
                    </ul>}
                  </>
                )}
              </div>
            )}
            {supported && (
              <details open className="preview-picker studio-fold">
                <summary>Cooling preview</summary>
                <div className="flex gap-1 mt-2">
                  {(["Stock", "Loop", "Tank"] as const).map((mode, i) => (
                    <button
                      key={mode}
                      disabled={mode === "Loop" && !allowed}
                      className={
                        "!p-2 text-xs " + (lab.mode === mode ? "chosen" : "")
                      }
                      aria-pressed={lab.mode === mode}
                      onClick={() => change({ mode })}
                    >
                      {["Original", "Custom loop", "Immersion"][i]}
                    </button>
                  ))}
                </div>
                {!allowed && !tank && (
                  <p>
                    Loop preview requires a 360 mm top mount and AM4, AM5 or
                    LGA1700.
                  </p>
                )}
                {experimental && (
                  <>
                    <p className="!text-amber-200">
                      Concept only · Excluded from pricing and fit approval.
                      Return to Original to finish.
                    </p>
                    {(!tank || !lab.two) && (
                      <button
                        className="w-full !p-2 text-xs"
                        aria-pressed={lab.traces}
                        onClick={() => change({ traces: !lab.traces })}
                      >
                        {lab.traces ? "Hide flow markers" : "Show flow markers"}
                      </button>
                    )}
                    {tank ? (
                      <>
                        {toggle("Single-phase", "Two-phase", lab.two, (two) =>
                          change({ two }),
                        )}
                        <p>
                          Dedicated tank · External power ·{" "}
                          {lab.two
                            ? "Vapor rises from submerged components. Condensate drips from the overhead coil."
                            : "A pump circulates liquid through the side heat exchanger and bottom manifold."}{" "}
                          External heat rejection is off-screen. Tank dimensions
                          and material compatibility are unverified. No case,
                          fans or conventional cooler.
                        </p>
                      </>
                    ) : (
                      <>
                        {toggle("Hardline", "Soft tubing", lab.soft, (soft) =>
                          change({ soft }),
                        )}
                        {build.gpus && toggle("CPU only", "CPU + GPU", lab.gpu, (gpu) =>
                          change({ gpu }),
                        )}
                        {toggle(
                          "Cylinder",
                          "Flat reservoir",
                          lab.flat,
                          (flat) => change({ flat }),
                        )}
                        {toggle("Translucent", "Opaque", lab.opaque, (opaque) =>
                          change({ opaque }),
                        )}
                        <label className="flex items-center justify-between mt-2">
                          Coolant
                          <input
                            type="color"
                            value={lab.color}
                            className="!w-16 !p-0"
                            onChange={(e) => change({ color: e.target.value })}
                          />
                        </label>
                        <label>
                          Tube offset
                          <input
                            type="range"
                            value={lab.route}
                            onChange={(e) => change({ route: +e.target.value })}
                          />
                        </label>
                        <p>
                          <a
                            className="underline"
                            href="https://www.corsair.com/us/en/p/custom-liquid-cooling/cx-9070008-ww/hydro-x-series-icue-xh305i-rgb-pro-custom-cooling-kit-black-cx-9070008-ww"
                            target="_blank"
                            rel="noreferrer"
                          >
                            Corsair XH305i RGB PRO reference
                          </a>{" "}
                          · Pump → {lab.gpu ? "GPU → " : ""}XC7 CPU block → XR5
                          radiator →{" "}
                          {lab.flat ? "flat reservoir" : "XD5 reservoir"}.{" "}
                          {lab.soft
                            ? "Soft tubing and compression fittings"
                            : "Hardline tubing and rigid fittings"}
                          . Variants are illustrative. Verify pump space, bends,
                          fittings
                          {lab.gpu ? " and exact GPU PCB block" : ""}.
                        </p>
                      </>
                    )}
                  </>
                )}
              </details>
            )}
            {supported && (
              <>
                <button
                  disabled={!ready}
                  className="w-full mb-3 guide-start"
                  onClick={() => begin(0)}
                >
                  Guided assembly <ArrowRight />
                </button>
                <button
                  className="w-full mb-3"
                  disabled={!ready}
                  onClick={() => {
                    arrange([...standard]);
                    begin(0);
                  }}
                >
                  Free assembly
                </button>
              </>
            )}
            {supported && (
              <label className="render-choice">
                <input
                  type="checkbox"
                  checked={lightMode}
                  onChange={(e) => update({ lightMode: e.target.checked })}
                />
                <span>
                  Lightweight 3D
                  <small>
                    Lower resolution and fewer shadows for slower devices
                  </small>
                </span>
              </label>
            )}
            <button
              className={"w-full " + (s.on ? "chosen" : "")}
              onClick={() => update({ on: !s.on })}
            >
              <Power />
              Power {s.on ? "on" : "off"}
            </button>
            {!experimental && (
              <>
                <details open className="studio-fold">
                <summary>Fan speed & lighting</summary>
                <div className="flex gap-1 my-3 flex-wrap">
                  {(["All", "Case", "CPU", "GPU", "Memory"] as const).filter(z => z !== "GPU" || build.gpus).map(
                    (z) => (
                      <button
                        key={z}
                        aria-pressed={zone === z}
                        className={
                          "!px-1 !py-2 text-xs " + (zone === z ? "chosen" : "")
                        }
                        onClick={() => target(z)}
                      >
                        {z}
                      </button>
                    ),
                  )}
                </div>
                {zone !== "All" && (
                  <small>
                    {zone === "CPU"
                      ? build.coolers?.name
                      : zone === "Case"
                        ? fanCount + " case fans"
                        : zone === "GPU"
                          ? build.gpus?.name
                          : build.ram?.name}
                  </small>
                )}
                {lit ? (
                  <>
                    <div className="tools">
                      {[...Object.keys(colors), "Rainbow"].map((color) => (
                        <button
                          key={color}
                          aria-label={color}
                          title={color}
                          style={{
                            background:
                              colors[color] ||
                              "linear-gradient(120deg,red,gold,lime,blue,violet)",
                            borderRadius: "50%",
                            outline:
                              active.color === color
                                ? "2px solid white"
                                : "none",
                            outlineOffset: 3,
                          }}
                          aria-pressed={active.color === color}
                          onClick={() => apply({ color, effect: "Steady" })}
                        />
                      ))}
                    </div>
                    <div className="flex gap-2 items-center my-3">
                      <input
                        aria-label="Custom color"
                        type="color"
                        className="!w-9 !p-0"
                        value={
                          colors[active.color] ??
                          (active.color === "Rainbow"
                            ? "#168aff"
                            : active.color)
                        }
                        onChange={(e) =>
                          apply({ color: e.target.value, effect: "Steady" })
                        }
                      />
                      {(["Steady", "Pulse", "Off"] as const).map((effect) => (
                        <button
                          key={effect}
                          className={
                            "!p-2 text-xs " +
                            ((active.effect ?? "Steady") === effect
                              ? "chosen"
                              : "")
                          }
                          onClick={() => apply({ effect })}
                        >
                          {effect}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1 items-center text-xs">
                      Light{" "}
                      {[25, 50, 75, 100].map((brightness) => (
                        <button
                          key={brightness}
                          className={
                            "!p-1 " +
                            ((active.brightness ?? 100) === brightness
                              ? "chosen"
                              : "")
                          }
                          onClick={() => apply({ brightness })}
                        >
                          {brightness}%
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p>No adjustable RGB on this model.</p>
                )}
                {zone !== "Memory" && (
                  <label className="block mt-4">
                    Fan speed · {active.speed}%
                    <input
                      type="range"
                      value={active.speed}
                      onChange={(e) => apply({ speed: +e.target.value })}
                    />
                  </label>
                )}
                <div className="tools">
                  {zone !== "Memory" &&
                    (
                      [
                        ["Quiet", 30],
                        ["Balanced", 55],
                        ["Boost", 90],
                      ] as const
                    ).map(([label, speed]) => (
                      <button
                        key={label}
                        className={
                          "!p-2 text-xs " +
                          (active.speed === speed ? "chosen" : "")
                        }
                        onClick={() => apply({ speed })}
                      >
                        {label}
                      </button>
                    ))}
                </div>
                {Object.keys(s.overrides ?? {}).length > 0 && (
                  <button
                    className="mt-2 text-xs"
                    onClick={() => update({ overrides: {} })}
                  >
                    Sync all zones
                  </button>
                )}
                </details>
                <p>
                  {demoMode ? "Example PC" : "Your selected parts"} ·
                  Illustrative 3D models. Select a part for its product photo.
                </p>
                <button
                  className="primary w-full commit"
                  disabled={supported && !ready}
                  onClick={() => finish(snap.current())}
                >
                  {demoMode ? "Use demo build" : "Finish build"}
                  <ArrowRight />
                </button>
              </>
            )}
          </>
        )}
      </article>
    </div>
  );
}
function Ready({ done }: { done: (ready: boolean) => void }) {
  useLayoutEffect(() => {
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => done(true));
    });
    return () => cancelAnimationFrame(id);
  }, [done]);
  return null;
}
