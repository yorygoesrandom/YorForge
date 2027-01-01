import { kitsOf } from "../memory";
import { drivesOf } from "../drives";
import { chassisProfiles, sceneMM } from "../chassis.ts";
import { mountPlan, roofX, roofZ } from "../chassis";
import { boardSize, radiatorSize } from "../hardware";
import { usePlacement, type Placement } from "./usePlacement";
import { useRotor } from "./useRotor";
import { Loop, Tank, type Lab } from "./Lab";
import { placement } from "../placement";
import { Glass, Hardware, Sleeve } from "./Studio";
import { GPUFace, PCB, Mark, Grille } from "./Details";
import { useRef, useMemo, useEffect, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import type { Key, Build } from "../catalog";

type XYZ = [number, number, number];
export type Zone = "Case" | "CPU" | "Memory" | "GPU";
export type Tune = {
  color: string;
  speed: number;
  effect?: "Steady" | "Pulse" | "Off";
  brightness?: number;
};
export type Settings = Tune & {
  airflow?: boolean;
  lightMode?: boolean;
  fanLayout?: {
    caseId: string;
    kitId: string;
    start: number;
    reverse: boolean;
  };
  overrides?: Partial<Record<Zone, Partial<Tune>>>;
  on: boolean;
  auto: boolean;
};
export function tune(s: Settings, key: Zone): Tune {
  return {
    speed: s.speed,
    color: s.color,
    effect: s.effect ?? "Steady",
    brightness: s.brightness ?? 100,
    ...s.overrides?.[key],
  };
}
function Flow({
  p,
  d,
  route,
  speed,
  travel = 0.68,
  hot = false,
}: {
  p: XYZ;
  d: XYZ;
  route?: XYZ[];
  speed: number;
  travel?: number;
  hot?: boolean;
}) {
  const ref = useRef<T.Group>(null!),
    phase = useRef(0);
  const direction = useMemo(() => new T.Vector3(...d), [d]);
  const path = useMemo(() => route && new T.CatmullRomCurve3(
    route.map((point) => new T.Vector3(...point)),
  ), [route]);
  const up = useMemo(() => new T.Vector3(0, 1, 0), []);
  useFrame((_, dt) => {
    phase.current = (phase.current + dt * speed * 0.015) % 1;
    if (path) {
      path.getPointAt(phase.current, ref.current.position);
      ref.current.quaternion.setFromUnitVectors(up, path.getTangentAt(phase.current, direction));
      return;
    }
    ref.current.position
      .set(...p)
      .addScaledVector(direction, phase.current * travel);
  });
  const color = hot ? "#ff914f" : "#00fbd1";
  return (
    <group
      visible={speed > 0}
      ref={ref}
      quaternion={new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        direction,
      )}
    >
      <mesh renderOrder={30}>
        <cylinderGeometry args={[0.046, 0.046, 0.4, 10]} />
        <meshBasicMaterial transparent depthWrite={false} color="#092439" />
      </mesh>
      <mesh renderOrder={30} position-y={0.26}>
        <coneGeometry args={[0.131, 0.24, 12]} />
        <meshBasicMaterial transparent depthWrite={false} color="#092439" />
      </mesh>
      <mesh renderOrder={31}>
        <cylinderGeometry args={[0.027, 0.027, 0.38, 10]} />
        <meshBasicMaterial
          transparent
          opacity={0.88}
          depthWrite={false}
          color={color}
        />
      </mesh>
      <mesh renderOrder={31} position-y={0.26}>
        <coneGeometry args={[0.096, 0.19, 12]} />
        <meshBasicMaterial transparent depthWrite={false} color={color} />
      </mesh>
    </group>
  );
}
export const colors: Record<string, string> = {
  Blue: "#168aff",
  Purple: "#a545ff",
  Red: "#ff2148",
  Green: "#23ff93",
  White: "#ffffff",
};
const repeat = (n: number, fn: (i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => fn(i));
function Block({
  p,
  s,
  c = "#242b39",
  led,
}: {
  p: XYZ;
  s: XYZ;
  c?: string;
  led?: T.Material;
}) {
  return (
    <mesh position={p} material={led}>
      <boxGeometry args={s} />
      {!led && (
        <meshStandardMaterial color={c} metalness={0.46} roughness={0.42} />
      )}
    </mesh>
  );
}
// A radial falloff texture avoids a full-screen bloom pass on integrated GPUs.
function haloMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  [0.16, 0.4, 0.95, 0.15, 0].forEach((alpha, i) =>
    grad.addColorStop(
      [0, 0.46, 0.59, 0.74, 1][i],
      "rgba(255,255,255," + alpha + ")",
    ),
  );
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}
const glow = haloMap();
const outline = new T.Shape();
outline.moveTo(-0.11, 0.18);
outline.bezierCurveTo(-0.58, 0.42, -0.29, 0.91, -0.19, 0.91);
outline.quadraticCurveTo(0.16, 0.98, 0.453, 0.779);
outline.quadraticCurveTo(0.017, 0.71, 0.126, 0.16);
outline.closePath();
const impeller = new T.ExtrudeGeometry(outline, {
  depth: 0.021,
  curveSegments: 7,
  bevelThickness: 0.009,
  bevelSize: 0.008,
  bevelSegments: 1,
});
// One shared, open frame for stock fans. The rotor sits inside the bore.
const stockFrame = (() => {
  const frame = new T.Shape();
  frame.moveTo(-1, -1);
  frame.lineTo(1, -1);
  frame.lineTo(1, 1);
  frame.lineTo(-1, 1);
  frame.closePath();
  const bore = new T.Path();
  bore.absarc(0, 0, 0.93, 0, Math.PI * 2, true);
  frame.holes.push(bore);
  return new T.ExtrudeGeometry(frame, {
    depth: 0.31, bevelEnabled: false, curveSegments: 20,
  }).translate(0, 0, -0.21);
})();
function Fan({
  p,
  r,
  side = false,
  upward = false,
  lit = false,
  frame = "#151720",
  blade = "#343944",
  badge = "",
  insert,
  halo = false,
  led,
  speed,
}: {
  p: XYZ;
  r: number;
  side?: boolean;
  upward?: boolean;
  lit?: boolean;
  frame?: string;
  blade?: string;
  badge?: string;
  insert?: Required<Build>["fans"];
  halo?: boolean;
  led: T.MeshBasicMaterial;
  speed: number;
}) {
  const reverse = insert?.name.includes("Reverse");
  const rotor = useRotor((reverse ? 1 : -1) * speed * 0.22);
  return (
    <group position={p} rotation-y={side ? Math.PI / 2 : 0}
      rotation-x={upward ? -Math.PI / 2 : 0} scale={r}>
      {insert ? (
        <Hardware part={insert} />
      ) : (
        <>
          <mesh geometry={stockFrame}>
            <meshStandardMaterial color={frame} />
          </mesh>
          {[-1, 1].map((sign) => (
            <group key={sign} rotation-z={sign * Math.PI / 4}>
              <Block p={[0, 0, -0.14]} s={[2.66, 0.065, 0.05]} c={frame} />
            </group>
          ))}
        </>
      )}
      {lit && (
        <mesh position-z={0.18} raycast={() => {}}>
          <planeGeometry args={[3.1, 3.1]} />
          <meshBasicMaterial
            ref={(m) => {
              if (m) m.color = led.color;
            }}
            map={glow}
            blending={T.AdditiveBlending}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}
      <group ref={rotor} scale-x={reverse ? -1 : 1}>
        {repeat(9, (i) => (
          <group rotation-z={(i * Math.PI * 2) / 9} key={i}>
            <mesh geometry={impeller} rotation-y={0.185} position-z={0.045}>
              <meshStandardMaterial
                color={blade}
                metalness={0.22}
                ref={(m) => {
                  if (m && lit) m.emissive = led.color;
                }}
                emissiveIntensity={0.37}
                roughness={0.29}
              />
            </mesh>
          </group>
        ))}
      </group>
      <mesh rotation-x={Math.PI / 2} position-z={0.075}>
        <cylinderGeometry args={[0.24, 0.24, 0.19, 32]} />
        <meshStandardMaterial color="#292f41" />
      </mesh>
      <mesh position-z={0.173}>
        <torusGeometry args={[0.204, 0.009, 6, 36]} />
        <meshStandardMaterial
          color="#99a6b8"
          metalness={0.84}
          roughness={0.29}
        />
      </mesh>
      {badge && <Mark p={[0, 0, 0.174]} text={badge} w={0.34} h={0.16} />}
      {lit &&
        (halo ? [0.22, 0.89, 0.966] : [0.24, 0.905]).map((radius, i) => (
          <mesh key={i} position-z={i ? 0.105 : 0.178} material={led}>
            <torusGeometry args={[radius, i === 1 ? 0.047 : 0.015, 6, 48]} />
          </mesh>
        ))}
      {repeat(4, (i) => (
        <mesh
          key={i}
          position={[i % 2 ? 0.87 : -0.87, i > 1 ? 0.87 : -0.87, 0.01]}
        >
          <ringGeometry args={[0.021, 0.054, 12]} />
          <meshStandardMaterial
            color="#8e9aa7"
            metalness={0.72}
            roughness={0.32}
          />
        </mesh>
      ))}
    </group>
  );
}
function Wire({
  points,
  white = false,
  radius = 0.026,
}: {
  points: XYZ[];
  white?: boolean;
  radius?: number;
}) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  return (
    <mesh>
      <tubeGeometry args={[path, 36, radius, 8, false]} />
      <Sleeve color={white ? "#d4dae4" : "#363947"} />
    </mesh>
  );
}
function LiquidCooler({
  sideMount = false,
  part,
  x,
  frame,
  led,
  speed,
  on,
}: {
  sideMount?: boolean;
  part: Required<Build>["coolers"];
  x: number;
  frame: string;
  led: T.MeshBasicMaterial;
  speed: number;
  on: boolean;
}) {
  const count = part.specs.fans,
    span = count * 1.2,
    center = roofX(span),
    lit = part.specs.lighting === "ARGB";
  const white = part.color === "White",
    tube = white ? "#d0d4dd" : "#191b25";
  const lcd = part.name.includes("LCD"),
    square = part.brand === "MSI";
  return (
    <group name="AIO">
      <group rotation-x={sideMount ? Math.PI/2 : 0} position={sideMount ? [0,1.34,-1.14] : [0,0,0]}>
      <Hardware part={part} p={[center, 2.165 - radiatorSize(part).thickness/200, roofZ]} />
      <Mark
        p={[center, 2.04, roofZ + 0.639]}
        text={part.brand.toUpperCase()}
        w={0.99}
        h={0.124}
      />
      <group rotation-x={Math.PI / 2} position={[center, 1.765, roofZ]}>
        {repeat(count, (i) => (
          <Fan
            key={i}
            p={[(i - (count - 1) / 2) * 1.2, 0, 0]}
            r={0.59}
            frame={frame}
            blade={white ? "#e2e5ed" : "#777e93"}
            speed={speed}
            led={led}
            lit={lit}
            halo={lit}
          />
        ))}
      </group>
      </group>
      <group position={[x, 1.06, -0.39]}>
        {repeat(4, (i) => (
          <mesh
            key={i}
            position={[i % 2 ? 0.317 : -0.317, i > 1 ? 0.317 : -0.317, -0.118]}
            rotation-x={Math.PI / 2}
          >
            <cylinderGeometry args={[0.038, 0.038, 0.09, 8]} />
            <meshStandardMaterial
              color="#adb5bf"
              metalness={0.86}
              roughness={0.3}
            />
          </mesh>
        ))}
        <Block p={[0, 0, -0.206]} s={[0.68, 0.68, 0.13]} c="#5f6571" />
        {square ? (
          <Block p={[0, 0, 0]} s={[0.71, 0.71, 0.48]} c={frame} />
        ) : (
          <mesh rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.39, 0.39, 0.48, 48]} />
            <meshStandardMaterial color={frame} />
          </mesh>
        )}
        <mesh position-z={0.245}>
          <circleGeometry args={[0.326, 48]} />
          <meshStandardMaterial color="#090d16" />
        </mesh>
        {lit && (
          <mesh material={led} position-z={0.258}>
            <torusGeometry args={[0.326, 0.025, 8, 56]} />
          </mesh>
        )}
        {part.name.includes("INF") &&
          repeat(3, (i) => (
            <mesh key={i} material={led} position-z={0.254}>
              <torusGeometry args={[0.24 - i * 0.03, 0.006, 6, 48]} />
            </mesh>
          ))}
        {on && lcd ? (
          <>
            <Mark
              text="YorForge"
              p={[0, 0.078, 0.267]}
              w={0.42}
              h={0.115}
              ink="#93caff"
            />
            <Mark
              text={part.specs.radiator + " mm"}
              p={[0, -0.074, 0.267]}
              w={0.39}
              h={0.123}
            />
          </>
        ) : (
          !lcd && (
            <Mark text={part.brand} p={[0, 0, 0.266]} w={0.36} h={0.114} />
          )
        )}
      </group>
      {repeat(2, (i) => {
        const u = center + span / 2 + 0.09;
        const outlet = roofZ + 0.43 - i * 0.24;
        const path = new T.CatmullRomCurve3(
          (sideMount ? [
            [x + i*0.14, 0.76, -0.34], [x+0.22, 0.53+i*0.1, 0.14],
            [0.12,0.40+i*0.1,0.33], [u,0.37+i*0.15,0.43],
            [u,1.34-outlet,0.79],
          ] : [
            [x + 0.07 + i * 0.15, 0.76, -0.34],
            [x + 0.24 + i * 0.14, 0.47 + i * 0.09, 0.18],
            [x + 0.78 + i * 0.14, 0.4 + i * 0.16, 0.84 - i * 0.22],
            [u - 0.32, 0.97 + i * 0.14, outlet + 0.18],
            [u, 1.39, outlet],
            [u, 1.93, outlet],
          ]).map(([x, y, z]) => new T.Vector3(x, y, z)),
        );
        return (
          <group key={i}>
            <mesh>
              <tubeGeometry args={[path, 40, 0.052, 10, false]} />
              <Sleeve color={white ? tube : "#333742"} />
            </mesh>
            <mesh rotation-x={sideMount ? Math.PI/2 : 0} position={sideMount ? [u,1.34-outlet,0.75] : [u, 1.874, outlet]}>
              <cylinderGeometry args={[0.055, 0.055, 0.15, 16]} />
              <meshStandardMaterial color="#727987" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
export const order = [
  "psus",
  "motherboards",
  "cpus",
  "storage",
  "ram",
  "fans",
  "coolers",
  "gpus",
] as const;
export function sequence(l: Lab): readonly (typeof order)[number][] {
  return l.mode === "Tank"
    ? ["motherboards", "cpus", "storage", "ram", "gpus"]
    : l.mode === "Loop"
      ? [
          "psus",
          "motherboards",
          "cpus",
          "storage",
          "ram",
          "fans",
          "gpus",
          "coolers",
        ]
      : order;
}
function Screw({ p }: { p: XYZ }) {
  return (
    <group position={p}>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.047, 0.044, 0.025, 16]} />
        <meshStandardMaterial
          color="#c2ceda"
          metalness={0.7}
          roughness={0.29}
        />
      </mesh>
      <Block p={[0, 0, 0.013]} s={[0.061, 0.011, 0.003]} c="#181d28" />
      <Block p={[0, 0, 0.013]} s={[0.011, 0.061, 0.003]} c="#181d28" />
    </group>
  );
}
function Driver() {
  return (
    <group>
      <mesh rotation-x={Math.PI / 2} position-z={0.52}>
        <cylinderGeometry args={[0.036, 0.024, 1.04, 16]} />
        <meshStandardMaterial
          color="#dae4fa"
          metalness={0.87}
          roughness={0.23}
        />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-z={1.54}>
        <capsuleGeometry args={[0.13, 0.84, 6, 18]} />
        <meshStandardMaterial color="#192539" roughness={0.56} />
      </mesh>
      {[1.1, 1.94].map((z) => (
        <mesh key={z} position-z={z}>
          <torusGeometry args={[0.127, 0.018, 8, 24]} />
          <meshStandardMaterial color="#599eff" />
        </mesh>
      ))}
      {repeat(6, (i) => (
        <group key={i} rotation-z={(i * Math.PI) / 3}>
          <Block
            p={[0, 0.127, 1.54]}
            s={[0.042, 0.02, 0.65]}
            c={i === 0 ? "#c5faff" : "#348eff"}
          />
        </group>
      ))}
      <Block p={[0, 0, 2.09]} s={[0.125, 0.035, 0.025]} c="#66dfff" />
    </group>
  );
}
type Assembly = Placement & {
  attempt: number;
  order: readonly Key[];
  cable: number;
  prepared: boolean;
  cue: (cue: import("./useAssemblyAudio").Cue) => void;
  step: number;
  moving: boolean;
  done: () => void;
};
function Insert({
  anchor,
  mount,
  assembly,
  children,
  kind,
}: {
  anchor: XYZ;
  mount?: XYZ;
  assembly: Assembly;
  children: ReactNode;
  kind: Key | "power";
}) {
  const lever = useRef<T.Group>(null!),
    clips = useRef<T.Group>(null!),
    paste = useRef<T.Mesh>(null!),
    ssd = useRef<T.Group>(null!);
  const group = useRef<T.Group>(null!),
    elapsed = useRef(0);
  const origin = usePlacement(group, anchor, assembly, kind === "psus");
  const tool = useRef<T.Group>(null!);
  const latch = kind === "ram" || kind === "gpus" || kind === "power";
  useFrame((_, dt) => {
    if (!assembly.moving) return;
    const end = mount ? 2.28 : 1.06;
    const prev = elapsed.current;
    if (prev >= end) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const t = (elapsed.current = reduced
      ? end
      : Math.min(end, prev + Math.min(dt, 0.15)));
    const ease = T.MathUtils.smoothstep;
    // Approach the connector, align, then press the last few millimeters into place.
    const gap = 1 - 0.963 * ease(t, 0, 0.72) - 0.037 * ease(t, 0.81, 0.94);
    if (kind === "psus") {
      const align = 1 - ease(t, 0, 0.42);
      group.current.position.set(
        -0.86 * (1 - ease(t, 0.42, 0.94)) + (origin.current.x + 0.86) * align,
        origin.current.y * align,
        origin.current.z * align,
      );
    } else {
      // Align the edge connector before the final straight seating motion.
      const align = 1 - ease(t, 0, 0.52);
      const seat = kind === "gpus" || kind === "ram" || kind === "motherboards";
      group.current.position.copy(origin.current).multiplyScalar(gap);
      if (seat) {
        group.current.position.x = origin.current.x * align;
        group.current.position.y = origin.current.y * align;
        group.current.position.z += Math.sin(Math.PI * ease(t, 0, 0.74)) * 0.17;
      }
      if (kind === "ram" || kind === "gpus")
        group.current.position.z += 0.012 * Math.sin(Math.PI * ease(t, 0.94, 1.06));
    }
    const opening = ease(t, 0, 0.24) * (1 - ease(t, 0.81, 1.04));
    if (lever.current) lever.current.rotation.x = opening * 1.23;
    if (clips.current) clips.current.scale.y = 1 + opening * 0.13;
    if (paste.current)
      paste.current.scale.setScalar(
        ease(t, 0, 0.27) * (1 - ease(t, 0.64, 0.92)),
      );
    if (ssd.current) ssd.current.rotation.y = -0.32 * (1 - ease(t, 0.34, 0.94));
    if (prev < 0.94 && t >= 0.94) assembly.cue(latch ? "snap" : "seat");
    if (mount && tool.current && !reduced) {
      const driver = tool.current;
      driver.visible = t > 0.95 && t < end;
      const turns = ease(t, 1.26, 1.58) + ease(t, 1.64, 1.96);
      driver.position.set(...mount);
      driver.position.z +=
        0.014 + 1.7 * (1 - ease(t, 0.95, 1.26) + ease(t, 1.96, end));
      driver.rotation.z = -Math.PI * turns;
      driver.scale.setScalar(ease(t, 0.95, 1.12) * (1 - ease(t, 2.08, end)));
      for (const beat of [1.26, 1.64])
        if (prev < beat && t >= beat) assembly.cue("turn");
    }
    if (t === end) assembly.done();
  });
  return (
    <>
      <group ref={group}>
        {kind === "storage" && mount ? (
          <group
            ref={ssd}
            position={[anchor[0] - 0.4, anchor[1], anchor[2]]}
            rotation-y={-0.32}
          >
            <group position={[0.4 - anchor[0], -anchor[1], -anchor[2]]}>
              {children}
            </group>
          </group>
        ) : (
          children
        )}
      </group>
      {kind === "cpus" && (
        <group
          ref={lever}
          position={[anchor[0] + 0.274, anchor[1] - 0.24, anchor[2] + 0.045]}
        >
          <Block p={[0, 0.252, 0]} s={[0.028, 0.52, 0.028]} c="#c1cae0" />
          <Block p={[0.041, 0.5, 0]} s={[0.1, 0.031, 0.03]} c="#c1cae0" />
        </group>
      )}
      {kind === "ram" && (
        <group ref={clips} position={[anchor[0], anchor[1], -0.745]}>
          {[-1, 1].map((d) => (
            <Block
              key={d}
              p={[0, d * 0.685, 0]}
              s={[0.08, 0.094, 0.127]}
              c="#bbc4d5"
            />
          ))}
        </group>
      )}
      {kind === "coolers" && (
        <mesh ref={paste} position={[anchor[0], 1.09, -0.66]} scale={0}>
          <sphereGeometry args={[0.066, 16, 12]} />
          <meshStandardMaterial color="#adb7bf" roughness={0.84} />
        </mesh>
      )}
      {mount && (
        <group ref={tool} visible={false}>
          <Driver />
        </group>
      )}
    </>
  );
}
function PowerPlug({
  assembly,
  index,
  anchor,
  children,
}: {
  assembly?: Assembly;
  index: number;
  anchor: XYZ;
  children: ReactNode;
}) {
  if (!assembly || assembly.cable > index) return <>{children}</>;
  if (assembly.cable < index) return null;
  return (
    <Insert assembly={assembly} kind="power" anchor={anchor}>
      {children}
    </Insert>
  );
}
export default function Tower({
  build,
  preview,
  settings,
  focus,
  pick,
  assembly,
  lab,
}: {
  lab: Lab;
  preview?: Build;
  assembly?: Assembly;
  build: Required<Build>;
  settings: Settings;
  focus: Key | null;
  pick: (k: Key) => void;
}) {
  const { cases, ram, gpus, motherboards, fans, coolers, psus, storage, cpus } =
    build;

  const paint = (p: { color: string }, base = "#191d27") =>
    (
      ({
        White: "#e6edf6",
        Silver: "#a9afbd",
        "Morocco Blue": "#3a6088",
        Graphite: "#434956",
        Green: "#215b39",
      }) as Record<string, string>
    )[p.color] || base;
  const shell = paint(cases);
  const {
    side: sideIntake,
    dual,
    fanCount: caseFanCount,
    gpuY,
    dimmOffsets,
  } = placement({ cases, ram, gpus, motherboards, fans, coolers });
  const [length, width, height] = sceneMM(chassisProfiles[cases.name]);
  const velox = cases.name.includes("Velox");
  const vertical = !!chassisProfiles[cases.name].vertical && lab.mode !== "Tank";
  const itx = motherboards.specs.format === "Mini-ITX";
  const sfx = psus.specs.format === "SFX";
  const w = lab.mode === "Tank" ? 4.52 : vertical ? 3.04 : length / 100 - 0.46,
    left = -w / 2,
    right = w / 2;
  const frontGlass = chassisProfiles[cases.name].glass;
  const yScale = lab.mode === "Tank" || vertical ? 1 : height / 482;
  const gpu = (gpus?.specs.length ?? 0) / 100,
    depth = (gpus?.specs.width ?? 0) / 100,
    thickness = (gpus?.specs.thickness ?? 0) / 100;
  const board = boardSize(motherboards);
  const bw = board.width / 100;
  const bh = board.height / 100;
  const halo = /MR120|TL-M12|FLEX/i.test(fans.name);
  const fin = 0.6,
    airHeight = coolers.specs.height ?? 0;
  const intel = cpus.brand === "Intel";
  const ramHeight = ram.name.includes("RGB") ? 0.42 : 0.345;
  const zones = useMemo(
    () =>
      Array.from(
        { length: 7 },
        () => new T.MeshBasicMaterial({ color: "#111522", toneMapped: false }),
      ),
    [],
  );
  useEffect(
    () => () => zones.forEach((material) => material.dispose()),
    [zones],
  );
  const led = zones[0],
    cpu = tune(settings, "CPU"),
    chassis = tune(settings, "Case"),
    memory = tune(settings, "Memory"),
    gpuTune = tune(settings, "GPU");
  const cpuSpeed = settings.on ? cpu.speed : 0;
  const tank = lab.mode === "Tank",
    loop = lab.mode === "Loop",
    wetGPU = loop && lab.gpu;
  const showFlow = !tank && settings.airflow && settings.on && !focus;
  const light = useRef<T.PointLight>(null!),
    boardLight = useRef<T.PointLight>(null!),
    power = useRef(preview && settings.on ? 1 : 0);
  useFrame(({ clock }, dt) => {
    power.current = T.MathUtils.damp(power.current, settings.on ? 1 : 0, 5, dt);
    zones.forEach((mat, i) => {
      const profile = i === 6 ? cpu : i === 1 || i === 2 ? memory : chassis;
      const gain =
        profile.effect === "Off"
          ? 0
          : ((profile.brightness ?? 100) / 100) *
            (profile.effect === "Pulse"
              ? 0.55 + 0.45 * Math.sin(clock.elapsedTime * 2.4)
              : 1);
      if (profile.color === "Rainbow")
        mat.color.setHSL(
          (0.544 + clock.elapsedTime * 0.028 + i * 0.056) % 1,
          1,
          0.59,
          T.SRGBColorSpace,
        );
      else mat.color.set(colors[profile.color] ?? profile.color);
      mat.color.multiplyScalar(power.current * 1.8 * gain).addScalar(0.003);
    });
    const tint = light.current.color.setRGB(0, 0, 0);
    const local = boardLight.current.color.setRGB(0, 0, 0);
    if (
      velox ||
      ((!preview || preview.fans) && fans.specs.lighting !== "None") ||
      (caseFanCount > fans.specs.count && cases.name !== "3200D RS")
    )
      tint.add(led.color);
    if ((!preview || preview.ram) && kitsOf(ram).some(k=>k.name.includes("RGB"))) local.add(zones[1].color);
    if ((!preview || preview.coolers) && (coolers.name.includes("ARGB") || coolers.specs.lighting === "ARGB"))
      if (!loop && !tank) local.add(zones[6].color);
    light.current.intensity = tank ? 0 : 1.85;
    boardLight.current.intensity = 0.86;
  });
  const speed = settings.on ? chassis.speed : 0;
  const x = left + 0.12 + board.socketOffset / 100;
  const layout = settings.fanLayout;
  const customFans = layout?.caseId === cases.id && layout.kitId === fans.id;
  const firstFan = customFans ? layout.start % caseFanCount : 0;
  const mounts = mountPlan(cases.name, preview && !preview.fans ? 0 : fans.specs.count,
    loop || !!(preview ? preview.coolers : coolers)?.specs.radiator, firstFan);
  const psuPoint: XYZ = vertical ? [sfx ? 0.99 : 1.01,1.11,sfx ? -0.23 : -0.13]
    : dual ? [left + 0.815, -1.35, -1.53] : [left + (sfx ? 0.74 : 0.94), -1.732, 0.24];
  const drives = drivesOf(storage);
  function part(k: Key, children: ReactNode, drive?: { i: number; anchor: XYZ; sata: boolean }) {
    if (preview && !preview[k] && !(k==="fans" && preview.cases)) return null;
    const mount: XYZ | undefined =
      k === "motherboards"
        ? [left + 0.22 + bw - 0.19, 1.835, -0.803]
        : drive && !drive.sata
          ? [drive.anchor[0] + 0.39, drive.anchor[1], -0.695]
          : undefined;
    if (mount)
      children = (
        <>
          {children}
          <Screw p={mount} />
        </>
      );
    if (tank && ["coolers", "fans", "psus"].includes(k)) return null;
    if (assembly && k !== "cases" && !(k === "fans" && !fans.specs.count)) {
      let index = assembly.order.indexOf(k);
      for (let n = 0; drive && n < drive.i; n++) index = assembly.order.indexOf(k, index + 1);
      const anchors: Record<Exclude<Key, "cases">, XYZ> = {
        psus: psuPoint,
        motherboards: [left + 0.12 + bw / 2, 1.94 - bh / 2, -0.835],
        cpus: [x, 1.09, -0.743],
        storage: drive?.anchor ?? [x, 0.285, -0.754],
        ram: [x + dimmOffsets[0], 1.14, -0.83 + ramHeight / 2],
        fans: mounts[firstFan].position,
        coolers: [x, 1.09, -0.39],
        gpus: [left + 0.105 + gpu / 2, gpuY, gpuZ],
      };
      if (index > assembly.step) return null;
      if (index === assembly.step)
        return (
          <Insert
            anchor={anchors[k]}
            key={k + index + "-" + assembly.attempt}
            kind={k}
            assembly={assembly}
            mount={mount}
          >
            {children}
          </Insert>
        );
    }
    return (
      <group
        name={k}
        onClick={(e) => {
          e.stopPropagation();
          if (lab.mode === "Stock") pick(k);
        }}
        key={k + (drive?.i ?? "")}
      >
        {children}
      </group>
    );
  }
  const gx = left + 0.105 + gpu * 0.76;
  const gpuZ = depth / 2 - 0.678;
  const portX = left + 0.105 + gpu * 0.422;
  const portZ = gpuZ + depth / 2;
  const portY = gpuY + (wetGPU ? 0 : thickness * 0.11);
  const whiteCable = psus.color === "White";
  const clip = whiteCable ? "#a9b2c1" : "#171c26";
  const bendZ = Math.min(vertical ? 0.94 : 1.055, portZ + 0.46);
  const bendY = portY - 0.38;
  const boardX = left + bw;
  const behindTray = width <= 219 ? -0.945 : -0.968;

  return (
    <group
      rotation-z={vertical && !focus ? Math.PI/2 : 0}
      position={vertical && !focus ? [0.63,-0.46,0] : [-0.2, 2.495 * (yScale - 1), dual && !tank ? 0.47 : 0]}
      scale-y={yScale}
    >
      {showFlow &&
        (loop || coolers.specs.radiator ? (
          repeat(loop ? 3 : coolers.specs.fans, (i) => (
            <Flow
              key={i}
              p={vertical ? [roofX(2.4) + (i-0.5)*1.2,1.07,0.59] : [
                roofX(loop ? 3.6 : coolers.specs.fans * 1.2) +
                  (i - ((loop ? 3 : coolers.specs.fans) - 1) / 2) * 1.2,
                1.68,
                roofZ,
              ]}
              d={vertical ? [0,0,1] : [0, 1, 0]}
              travel={1.12}
              speed={cpuSpeed}
              hot
            />
          ))
        ) : (
          <Flow p={[x + 0.33, 1.09, 0.5]} d={[-1, 0, 0]} speed={cpuSpeed} hot />
        ))}
      {!focus && !tank && !assembly && (!preview || (preview.coolers && preview.motherboards)) && (
        <Wire radius={0.014} points={[
          [x - 0.22, 1.31, -0.49], [x - 0.34, 1.55, -0.48],
          [x + 0.02, 1.76, -0.48], [left + 0.12 + bw / 2 + 0.43, 1.873, -0.74],
        ]} />
      )}
      <pointLight
        ref={light}
        position={[right - 0.56, 0.3, 0.56]}
        distance={3.8}
      />
      <pointLight
        ref={boardLight}
        position={[x + 0.48, 1.26, 0.54]}
        distance={2.5}
      />
      {part(
        "cases",
        tank ? (
          <Tank
            cpu={x}
            gpu={gpus ? left + 0.105 + gpu * 0.5 : x}
            traces={lab.traces}
            width={w + 0.42}
            two={lab.two}
            filled={!assembly}
            on={settings.on}
          />
        ) : vertical ? (
          <>
            <Hardware part={cases} />
            <group rotation-z={-Math.PI/2} position={[-1.814,0.84,1.052]}>
              <Mark p={[0,0,0]} text="DeepCool" w={0.66} h={0.136} ink="#62e7d2" />
            </group>
          </>
        ) : (
          <>
            <Hardware part={cases} />
            {!frontGlass ? (
              <Grille brand={cases.brand} model={cases.name} finish={shell} x={right + 0.43} />
            ) : (
              <Glass
                w={width / 100 - 0.062}
                h={sideIntake ? 3.46 : 4.39}
                p={[right + 0.424, sideIntake ? 0.465 : 0, 1.13 - width / 200]}
                side
              />
            )}
            {!assembly && !preview && (
              <Glass
                w={w + (sideIntake ? 0.4 : 0)}
                h={sideIntake ? 3.46 : 4.39}
                p={[sideIntake ? 0.195 : 0, sideIntake ? 0.465 : 0, 1.14]}
              />
            )}
            {velox && (
              <Block
                p={[0.14, -1.372, 1.067]}
                s={[w - 0.43, 0.024, 0.016]}
                led={led}
              />
            )}
            <group
              position={[right + 0.44, -2.008, 0]}
              rotation-y={Math.PI / 2}
            >
              <Mark text={cases.brand} p={[0, 0, 0]} w={0.55} h={0.206} />
            </group>
            <mesh
              rotation-x={Math.PI / 2}
              position={[right + 0.095, 2.371, 0.933]}
              material={led}
            >
              <torusGeometry args={[0.09, 0.009, 5, 36]} />
            </mesh>
          </>
        ),
      )}
      {part(
        "motherboards",
        <>
          <Hardware
            part={motherboards}
            p={[left + 0.12 + bw / 2, 1.94 - bh / 2, -0.872]}
          />
          <Block
            p={itx ? [left + 0.97,0.336,-0.705] : [left + 1.18, 0.056, -0.705]}
            s={[1.56, 0.109, 0.134]}
            c="#343a42"
          />
          <PCB
            board={motherboards}
            p={[left + 0.12 + bw / 2, 1.94 - bh / 2, -0.835]}
            w={bw}
            h={bh}
          />
          <Mark
            p={[left + 0.308, 1.12, -0.6]}
            text={motherboards.brand}
            base="#242934"
            w={0.38}
            h={0.203}
            angle={Math.PI / 2}
          />
          <Mark
            p={[left + (itx ? 0.98 : 1.32), 1.817, -0.652]}
            text={motherboards.name}
            w={1.37}
            h={0.126}
          />
        </>,
      )}
      {part(
        "cpus",
        <>
          <Hardware part={cpus} p={[x, 1.09, -0.743]} />
          {tank && (
            <>
              <Block p={[x, 1.09, -0.59]} s={[0.59, 0.57, 0.09]} c="#b77752" />
              {repeat(12, (i) => (
                <Block
                  key={i}
                  p={[x + (i - 5.5) * 0.046, 1.09, -0.47]}
                  s={[0.02, 0.55, 0.15]}
                  c="#d0a088"
                />
              ))}
            </>
          )}
          <Mark
            p={[x, 1.15, -0.646]}
            text={intel ? "intel CORE" : "AMD RYZEN"}
            w={0.404}
            h={0.154}
            base="#bcc3cd"
            ink="#25282b"
          />
          <Mark
            p={[x, 1.01, -0.646]}
            text={cpus.name}
            w={0.404}
            h={0.124}
            base="#bcc3cd"
            ink="#25282b"
          />
        </>,
      )}
      {focus !== "cpus" &&
        part(
          "coolers",
          loop ? (
            <>
              <Loop
                lab={lab}
                x={x}
                right={right}
                gx={gx}
                y={gpuY}
                on={settings.on}
              />
              <group rotation-x={Math.PI / 2} position={[roofX(3.6), 1.79, roofZ]}>
                {repeat(3, (i) => (
                  <Fan
                    key={i}
                    p={[(i - 1) * 1.2, 0, 0]}
                    r={0.59}
                    led={zones[6]}
                    speed={cpuSpeed}
                    lit
                    halo
                  />
                ))}
              </group>
            </>
          ) : coolers.model.startsWith("included-") ? (
            <>
              <Hardware part={coolers} p={[x,1.09,-0.68+airHeight/200]} />
              <Fan p={[x,1.09,-0.68+airHeight/100-0.105]} r={0.46}
                frame="#1b2028" badge={coolers.brand} lit={coolers.model==="included-prism"}
                speed={cpuSpeed} led={zones[6]} />
            </>
          ) : coolers.specs.radiator ? (
            <LiquidCooler
              sideMount={vertical}
              part={coolers}
              x={x}
              frame={paint(coolers)}
              led={zones[6]}
              speed={cpuSpeed}
              on={settings.on}
            />
          ) : (
            <>
              <Hardware part={coolers} p={[x, 1.09, -0.68 + airHeight / 200]} />
              {repeat(coolers.specs.fans, (i) => (
                <Fan
                  key={i}
                  p={[x + (i ? -0.275 : coolers.name.includes("A510") ? 0.43 : 0.39), 1.09, 0.08]}
                  r={fin}
                  side
                  lit={coolers.name.includes("ARGB")}
                  frame={paint(coolers)}
                  blade={paint(coolers, "#454652")}
                  speed={cpuSpeed}
                  led={zones[6]}
                />
              ))}
              <Mark
                text={coolers.brand}
                p={[x, 1.09, airHeight / 100 - 0.68]}
                w={0.69}
                h={0.16}
                angle={Math.PI / 2}
                base={paint(coolers)}
                ink={coolers.color === "White" ? "#111" : "#ddd"}
              />
              {repeat(8, (i) => (
                <mesh
                  key={i}
                  position={[
                    x + (i % 2 ? 0.126 : -0.126),
                    1.09 +
                      (i < 4 ? 1 : -1) *
                        (fin - 0.132 - 0.112 * (Math.floor(i / 2) % 2)),
                    airHeight / 100 - 0.68,
                  ]}
                >
                  <sphereGeometry args={[0.043, 10, 6]} />
                  <meshStandardMaterial color={paint(coolers)} />
                </mesh>
              ))}
            </>
          ),
        )}
      {part(
        "ram",
        kitsOf(ram).flatMap(k=>Array.from({length:k.specs.sticks},()=>k)).map((ram,i) => {
          const ramHeight=ram.name.includes("RGB")?0.42:0.345;
          return (
          <group
            key={i}
            scale-x={motherboards.specs.slots === 2 ? 0.74 : 1}
            position={[x + dimmOffsets[i], 1.14, -0.83 + ramHeight / 2]}
          >
            <Hardware part={ram} />
            {ram.name.includes("RGB") ? (
              <Block
                p={[0, 0, ramHeight / 2]}
                s={[0.077, 1.295, 0.05]}
                led={zones[1 + i]}
              />
            ) : (
              <Mark
                p={[0, 0, ramHeight / 2 + 0.018]}
                text={ram.brand + " DDR" + ram.specs.DDR}
                w={0.76}
                h={0.082}
                angle={Math.PI / 2}
              />
            )}
          </group>
        )}),
      )}
      {drives.map((storage,i) => {
        const sata = !!storage.specs.bay;
        const hdd = storage.specs.interface === "SATA HDD";
        const prior = drives.slice(0,i).filter(d => !!d.specs.bay === sata);
        const n = prior.length;
        const active = assembly && assembly.order[assembly.step] === "storage" &&
          assembly.order.slice(0,assembly.step).filter(k=>k==="storage").length === i;
        const exposed = focus === "storage" || active;
        const hddCount = drives.filter(d => d.specs.interface === "SATA HDD").length;
        const sameType = prior.filter(d => d.specs.interface === storage.specs.interface).length;
        const tier = hdd ? sameType * 0.34 + 0.17 : hddCount * 0.34 + sameType * 0.15 + 0.075;
        // Move excess SSDs to the back of the motherboard tray.
        const rearTray = !hdd && !tank && !exposed && tier > 0.82;
        const stack = prior.reduce((y,d) => y + (d.specs.interface === "SATA HDD" ? 0.34 : 0.15), 0);
        const tray: XYZ = focus === "storage" ? [0, 0.3, 0.4]
          : tank ? [2.83, -1.65 + stack, 0.45]
          : vertical ? [1.72,0.83,active ? 1.3 : 0.04]
          : rearTray ? [left + 0.56 + (sameType % 3) * 0.82, 1.2 - Math.floor(sameType/3)*1.12, -0.99]
          : [right - 0.62, active ? -1.55 : -2.16 + tier, active ? 1.37 : dual ? -1.26 : 0.06];
        const mx = x + (n === 3 ? 0.93 : 0);
        const my = itx ? 0.565 + n * 0.05 : [0.285, -0.51, -0.89, -0.89][n] ?? 0.285;
        const anchor: XYZ = sata ? tray : [mx, my, itx && n ? -0.754 + n * 0.085 : -0.754];
        return part(
        "storage",
        sata ? (
          <group position={tray} rotation-y={vertical && !exposed ? Math.PI/2 : 0} rotation-x={vertical || exposed || tank || rearTray ? 0 : -Math.PI / 2}>
            <Hardware part={storage} />
            <Block p={[0, 0, hdd ? -0.15 : -0.06]} s={[hdd ? 1.08 : 0.77, hdd ? 1.5 : 1.04, 0.042]} c="#424c61" />
            <Mark p={[0, 0.15, hdd ? 0.16 : 0.06]} w={hdd ? 0.77 : 0.5} h={0.13} text={storage.brand} />
            <Mark p={[0, -0.02, hdd ? 0.16 : 0.06]} w={hdd ? 0.78 : 0.5} h={0.1} text={storage.name} />
            <Mark p={[0, -0.18, hdd ? 0.16 : 0.06]} w={0.49} h={0.09} text={storage.specs.interface} />
          </group>
        ) : <>
          <Hardware part={storage} p={anchor} />
          <Mark p={[mx, my + 0.04, anchor[2]+0.054]} w={0.77} h={0.106} text={storage.brand} />
          <Mark
            p={[mx, my - 0.055, anchor[2]+0.054]}
            w={0.77}
            h={0.094}
            text={storage.name}
            ink="#ff634e"
          />
        </>,
        { i, anchor, sata },
        );
      })}
      {gpus && part(
        "gpus",
        <group
          position={[
            left + 0.105 + gpu / 2,
            gpuY,
            focus === "gpus" ? 0.24 : gpuZ,
          ]}
          rotation-x={focus === "gpus" ? -Math.PI / 2 : 0}
        >
          {tank ? (
            <>
              <Block
                p={[0, 0.056 - gpuY - 0.035, 0]}
                s={[gpu, 0.07, depth]}
                c="#1a2835"
              />
              <Block
                p={[0, 0.056 - gpuY - 0.098, 0]}
                s={[gpu * 0.65, 0.105, depth * 0.8]}
                c="#b37855"
              />
              {repeat(28, (i) => (
                <Block
                  key={i}
                  p={[(i - 13.5) * gpu * 0.023, 0.056 - gpuY + 0.076, 0]}
                  s={[0.026, 0.15, depth * 0.8]}
                  c="#93a4b5"
                />
              ))}
              <Block p={[0, 0, depth / 2]} s={[gpu, 0.16, 0.045]} c="#233046" />
            </>
          ) : wetGPU ? (
            <>
              <Block p={[0, 0, 0]} s={[gpu, 0.18, depth]} c="#253445" />
              <Block
                p={[0, 0.092, 0]}
                s={[gpu * 0.88, 0.028, depth * 0.77]}
                c={lab.color}
              />
              <Block
                p={[gpu * 0.26 - 0.135, 0, 0.72 - gpuZ]}
                s={[0.55, 0.19, 0.23]}
                c="#526780"
              />
            </>
          ) : (
            <Hardware part={gpus} />
          )}
          <Mark
            p={[-gpu * 0.36, 0, depth / 2 + 0.034]}
            w={gpu * 0.245}
            h={0.207}
            text={gpus.brand}
          />
          <Mark
            p={[gpu * 0.24, 0, depth / 2 + 0.034]}
            w={gpu * 0.45}
            h={0.168}
            text={gpus.name.startsWith("Arc ") ? "INTEL ARC" : gpus.name.startsWith("GT 1030") ? "GEFORCE GT" : gpus.name.includes("RX ") ? "RADEON RX" : "GEFORCE RTX"}
          />
          {!wetGPU && !tank && (
            <group rotation-x={Math.PI / 2} position-y={-thickness / 2}>
              <GPUFace part={gpus} speed={settings.on ? gpuTune.speed : 0} />
            </group>
          )}
        </group>,
      )}
      {gpus && (!preview || preview.psus) && !assembly && !tank && !focus && !wetGPU && cases.name.startsWith("3200D") && (
        <group position={[left + gpu - 0.06, -1.218, portZ - 0.07]}>
          <Block p={[0, 0.033, 0]} s={[0.19, 0.066, 0.14]} c={shell} />
          <Block p={[0, (1.22 - thickness) / 2, 0]}
            s={[0.068, 1.22 - thickness, 0.078]} c="#657185" />
          <Block p={[0, 1.247 - thickness, 0]} s={[0.18, 0.054, 0.125]} c="#252b33" />
        </group>
      )}
      {part(
        "psus",
        <group
          position={focus === "psus" ? [0,-0.6,0.24] : psuPoint}
          rotation-x={dual && focus !== "psus" ? Math.PI / 2 : 0}
        >
          <Hardware part={psus} />
          <Mark p={[0, 0.111, sfx ? 0.647 : 0.767]} w={sfx ? 0.8 : 1.2} h={0.175} text={psus.brand} />
          <Mark p={[0, -0.117, sfx ? 0.647 : 0.767]} w={sfx ? 0.84 : 1.2} h={0.257} text={psus.name} />
        </group>,
      )}
      {part(
        "fans",
        mounts.map(({ face, position: pos, size, stock, exhaust }, i) => {
          if(preview && !preview.cases && stock) return null;
          const rear = face === "Rear", shroud = face === "Shroud", roof = face === "Roof";
          const reverse = !!(customFans && !stock && layout.reverse);
          const horizontal = roof || shroud || (vertical && rear);
          const dir = reverse ? -1 : 1;
          const axis: XYZ = horizontal ? [0, dir, 0] : face === "Side" ? [0, 0, dir] : [face === "Bottom" ? dir : -dir, 0, 0];
          const lead = face === "Side" ? 0.74 : face === "Front" && velox ? 0.13 : 0.39;
          const route: XYZ[] | undefined = !showFlow ? undefined :
            velox && face === "Front" ? [
              [right + 0.285, pos[1], 1.46], [right + 0.285, pos[1], 0.91],
              [right + 0.30, pos[1], 0.32], pos, [right - 0.73, pos[1], 0],
            ] : shroud ? [
              [right + 0.75, -1.73, 0.22], [right, -1.73, 0.22],
              [0.9, -1.64, 0.22], pos, [0.78, Math.min(-0.36, gpuY - thickness / 2 - 0.15), 0.22],
            ] : undefined;
          return (
            <group key={i}>
              {showFlow && (
                <Flow
                  route={reverse ? route?.reverse() : route}
                  p={[pos[0]-axis[0]*lead, pos[1]-axis[1]*lead, pos[2]-axis[2]*lead]}
                  travel={lead + (face === "Front" && velox && reverse ? 0.13 : 0.84)}
                  d={axis}
                  speed={speed}
                  hot={exhaust !== reverse}
                />
              )}
              <Fan
                p={pos}
                side={(!vertical && rear) || face === "Front" || face === "Bottom"}
                upward={horizontal}
                r={(size - 2) / 200}
                insert={stock ? undefined : fans}
                frame={stock ? shell : paint(fans)}
                blade={stock ? "#8d97b9" : paint(fans, "#747c94")}
                lit={
                  stock
                    ? cases.name !== "3200D RS"
                    : fans.specs.lighting !== "None"
                }
                halo={stock ? velox : halo}
                speed={reverse ? -speed : speed}
                led={zones[rear ? 0 : horizontal ? 5 : i + 3]}
              />
            </group>
          );
        }),
      )}
      {!tank &&
        !focus &&
        (!preview || (preview.cases && preview.psus && preview.motherboards)) &&
        (!assembly || assembly.step === assembly.order.length) && (
          <>
            <PowerPlug
              assembly={assembly}
              index={0}
              anchor={[boardX + 0.045, 1.095, -0.665]}
            >
              <Block p={[left + 0.65, 1.865, -0.66]} s={[0.19, 0.114, 0.15]} c={clip} />
              {repeat(4, (i) => {
                const pin = left + 0.65 + (i - 1.5) * 0.041;
                return <Wire key={i} radius={0.018} white={whiteCable} points={[
                  [pin, 1.865, -0.63], [pin, 1.91, -0.53], [pin, 2.018, -0.59],
                  [pin, 2.024, -0.84], [pin, 2.024, behindTray],
                ]} />;
              })}
              <Block
                p={[boardX + 0.045, 1.095, -0.665]}
                s={[0.15, 0.55, 0.19]}
                c={clip}
              />
              <Block
                p={[boardX + 0.185, 1.095, -0.515]}
                s={[0.065, 0.56, 0.104]}
                c={clip}
              />
              {repeat(12, (i) => {
                const y = 1.095 + (i - 5.5) * 0.042;
                return (
                  <Wire
                    key={i}
                    white={whiteCable}
                    radius={0.0195}
                    points={[
                      [boardX + 0.045, y, -0.71],
                      [boardX + 0.045, y, -0.575],
                      [boardX + 0.185, y, -0.515],
                      [vertical ? 0.54 : left + 2.70, y - 0.04, -0.655],
                      [vertical ? 0.68 : left + 2.70, y - 0.06, vertical ? -0.58 : behindTray],
                    ]}
                  />
                );
              })}
            </PowerPlug>
            {gpus && <PowerPlug
              assembly={assembly}
              index={1}
              anchor={[portX, portY, portZ + 0.063]}
            >
              {repeat(gpus.specs.pcie8Pin ?? 1, plug => (
                <group key={plug} position-x={plug * 0.39}>
              <Block
                p={[portX, portY, portZ + 0.063]}
                s={[0.326, 0.131, 0.167]}
                c={clip}
              />
              <Block
                p={[portX, portY + 0.07, portZ + 0.074]}
                s={[0.102, 0.036, 0.14]}
                c="#767b88"
              />
              <Block
                p={[portX, bendY, bendZ]}
                s={[0.362, 0.063, 0.089]}
                c={clip}
              />
              <Block
                p={vertical ? [0.38, 0.19, 0.83] : [-0.16, -1.03, 0.82]}
                s={[0.362, 0.066, 0.094]}
                c={clip}
              />
              {repeat(8, (i) => {
                const a = portX + (i - 3.5) * 0.039;
                return (
                  <Wire
                    key={"gpu" + i}
                    radius={0.018}
                    white={whiteCable}
                    points={vertical ? [
                      [a, portY, portZ + 0.1],
                      [a, portY, bendZ],
                      [0.38+a-portX, 0.19, 0.83],
                      [0.58+a-portX, 0.41, 0.56],
                      [0.75+a-portX, 0.72, 0.29],
                    ] : [
                      [a, portY, portZ + 0.1],
                      [a, portY, Math.min(portZ + 0.27, bendZ - 0.034)],
                      [a, portY - 0.096, bendZ - 0.019],
                      [a, bendY, bendZ],
                      [a - portX - 0.16, -1.03, 0.82],
                      [a - portX - 0.16, -1.27, 0.80],
                      [a - portX - 0.16, -1.47, dual ? 0.29 : 0.72],
                      ...(dual ? [[a - portX - 0.16, -1.72, -1.15] as XYZ] : []),
                    ]}
                  />
                );
              })}
                </group>
              ))}
            </PowerPlug>}
          </>
        )}
      {focus && (
        <group
          ref={(node) => {
            if (!node) return;
            const parent = node.parent!;
            const target = parent.children.find((c) => c.name === focus);
            if (target) {
              parent.updateWorldMatrix(true, true);
              const box = new T.Box3(),
                inverse = parent.matrixWorld.clone().invert();
              target.traverse((child) => {
                if (!(child instanceof T.Mesh) || child.material.map === glow)
                  return;
                const geometry = child.geometry;
                if (!geometry.boundingBox) geometry.computeBoundingBox();
                box.union(
                  geometry.boundingBox
                    .clone()
                    .applyMatrix4(
                      new T.Matrix4().multiplyMatrices(
                        inverse,
                        child.matrixWorld,
                      ),
                    ),
                );
              });
              box.expandByScalar(0.04);
              node.clear();
              node.add(new T.Box3Helper(box, 0x5fffff));
            }
          }}
        />
      )}
    </group>
  );
}
