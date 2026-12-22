import { useLayoutEffect, useMemo, useRef } from "react";
import { roofX, roofZ } from "../chassis";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { Mark } from "./Details";
type V = [number, number, number];
export type Lab = {
  mode: "Stock" | "Loop" | "Tank";
  traces: boolean;
  soft: boolean;
  gpu: boolean;
  two: boolean;
  opaque: boolean;
  color: string;
  route: number;
  flat: boolean;
};
export const initial: Lab = {
  mode: "Stock",
  traces: false,
  soft: false,
  gpu: false,
  two: false,
  opaque: false,
  color: "#8bdbe6",
  route: 60,
  flat: false,
};
function Box({
  p,
  size,
  c = "#192335",
  alpha = 1,
}: {
  p: V;
  size: V;
  c?: string;
  alpha?: number;
}) {
  return (
    <mesh position={p}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={c}
        roughness={0.24}
        metalness={0.38}
        transparent={alpha < 1}
        opacity={alpha}
        depthWrite={alpha === 1}
      />
    </mesh>
  );
}
function Pipe({ points, lab, on }: { points: V[]; lab: Lab; on: boolean }) {
  const path = useMemo(() => {
    const v = points.map((p) => new T.Vector3(...p));
    if (lab.soft) return new T.CatmullRomCurve3(v);
    const path = new T.CurvePath<T.Vector3>();
    let last = v[0];
    v.slice(1, -1).forEach((p, i) => {
      const a = p.clone().lerp(v[i], Math.min(0.42, 0.09 / p.distanceTo(v[i]))),
        b = p
          .clone()
          .lerp(v[i + 2], Math.min(0.42, 0.09 / p.distanceTo(v[i + 2])));
      path.add(new T.LineCurve3(last, a));
      path.add(new T.QuadraticBezierCurve3(a, p, b));
      last = b;
    });
    path.add(new T.LineCurve3(last, v.at(-1)!));
    return path;
  }, [points, lab.soft]);
  const dots = useRef<T.Group>(null!),
    t = useRef(0);
  useFrame((_, dt) => {
    if (!on || !lab.traces) return;
    t.current += (dt * 0.75) / path.getLength();
    dots.current.children.forEach((m, i) =>
      path.getPointAt((t.current + i / 6) % 1, m.position),
    );
  });
  return (
    <>
      <mesh>
        <tubeGeometry args={[path, 96, 0.069, 12, false]} />
        <meshStandardMaterial
          transparent
          opacity={0.22}
          depthWrite={false}
          color="#cceeff"
          roughness={0.13}
        />
      </mesh>
      <mesh>
        <tubeGeometry args={[path, 96, 0.052, 12, false]} />
        <meshBasicMaterial
          transparent
          opacity={lab.opaque ? 1 : 0.58}
          color={lab.color}
        />
      </mesh>
      <group ref={dots} visible={on && lab.traces}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshBasicMaterial color="white" />
          </mesh>
        ))}
      </group>
      {[0, points.length - 1].map((i) => (
        <mesh
          key={i}
          position={points[i]}
          quaternion={new T.Quaternion().setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            new T.Vector3(...points[i ? i - 1 : 1])
              .sub(new T.Vector3(...points[i]))
              .normalize(),
          )}
        >
          <cylinderGeometry args={[0.106, 0.106, 0.19, 24]} />
          <meshStandardMaterial color="#161e2a" metalness={0.7} />
          {[-0.065, 0.05, 0.08].map((h) => (
            <mesh key={h} position-y={h}>
              <cylinderGeometry args={[0.11, 0.11, 0.013, 24]} />
              <meshStandardMaterial
                color="#b7c5d2"
                metalness={0.85}
                roughness={0.28}
              />
            </mesh>
          ))}
        </mesh>
      ))}
    </>
  );
}
function LoopRadiator() {
  const fins = useRef<T.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const matrix = new T.Matrix4();
    for (let i = 0; i < 120; i++)
      fins.current.setMatrixAt(i, matrix.makeTranslation((i - 59.5) * 0.03, 0, 0));
    fins.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <group position={[roofX(3.6), 2.02, roofZ]}>
      <instancedMesh ref={fins} args={[undefined, undefined, 120]}>
        <boxGeometry args={[0.009, 0.24, 1.1]} />
        <meshStandardMaterial color="#363b43" metalness={0.65} />
      </instancedMesh>
      {[-1, 1].map(sign => (
        <group key={sign}>
          <Box p={[sign * 1.89, 0, 0]} size={[0.18, 0.29, 1.21]} />
          <Box p={[0, 0, sign * 0.577]} size={[3.6, 0.29, 0.056]} />
        </group>
      ))}
      <Mark text="CORSAIR   /   XR5 360" p={[0, 0, 0.61]} w={1.24} h={0.12} />
    </group>
  );
}
export function Loop({
  lab,
  x,
  right,
  y,
  gx,
  on,
}: {
  lab: Lab;
  x: number;
  right: number;
  y: number;
  gx: number;
  on: boolean;
}) {
  const r = right - 0.55,
    z = 0.74 + lab.route * 0.0015;
  const port = roofX(3.6) + 1.89;
  const paths: V[][] = [
    [
      [r - 0.117, 0.27, lab.flat ? 0.68 : 0.77],
      [r - 0.117, 0.27, z + 0.15],
      [lab.gpu ? gx : x + 0.15, 0.27, z + 0.15],
      ...(lab.gpu
        ? ([
            [gx, y, z + 0.15],
            [gx, y, 0.76],
          ] as V[])
        : ([
            [x + 0.15, 0.94, z + 0.15],
            [x + 0.15, 0.94, -0.31],
          ] as V[])),
    ],
    [
      [x - 0.15, 1.24, -0.31],
      [x - 0.15, 1.24, .98],
      [x - 0.15, 1.46, .98],
      [port, 1.46, .98],
      [port, 1.46, 0.6],
      [port, 1.89, 0.6],
    ],
    [
      [port, 1.89, 0.02],
      [port, 1.52, 0.02],
      [r, 1.52, 0.02],
      [r, 1.52, 0.5],
      [r, 1.43, 0.5],
    ],
  ];
  if (lab.gpu)
    paths.push([
      [gx - 0.27, y, 0.76],
      [gx - 0.27, y, 1.02],
      [x + 0.15, y, 1.02],
      [x + 0.15, 0.94, 1.02],
      [x + 0.15, 0.94, -0.31],
    ]);
  return (
    <>
      <LoopRadiator />
      <Box p={[x, 1.09, -0.49]} size={[0.68, 0.64, 0.33]} />
      {[-1, 1].map((i) => (
        <group key={i}>
          <Box
            p={[x + i * 0.303, 1.09, -0.316]}
            size={[0.026, 0.56, 0.03]}
            c={lab.color}
          />
          {[-1, 1].map((j) => (
            <mesh
              key={j}
              position={[x + i * 0.27, 1.09 + j * 0.25, -0.31]}
              rotation-x={Math.PI / 2}
            >
              <cylinderGeometry args={[0.031, 0.031, 0.045, 8]} />
              <meshStandardMaterial color="#98a5b1" />
            </mesh>
          ))}
        </group>
      ))}
      <Mark text="XC7" p={[x, 1.09, -0.31]} w={0.3} h={0.1} />
      <group
        position={[r, 0.85, 0.5]}
        scale={lab.flat ? [1.3, 1, 0.66] : [1, 1, 1]}
      >
        <Box
          p={[0, 0.15, 0]}
          size={[0.073, 0.72, 0.073]}
          c="#becfe0"
          alpha={0.68}
        />
        <Box p={[0, -0.55, -0.41]} size={[0.43, 0.26, 0.34]} />
        <Box p={[0, -0.55, -0.6]} size={[0.47, 0.76, 0.05]} c="#394359" />
        <Mark
          text={lab.flat ? "PUMP" : "XD5"}
          p={[0.08, -0.55, 0.274]}
          w={0.18}
          h={0.068}
        />
        {[-0.39, 0.45].map((y) => (
          <Box key={y} p={[0, y, 0]} size={[0.55, 0.036, 0.55]} c="#828da1" />
        ))}
        {[-0.56, 0.53].map((i) => (
          <Box key={i} p={[0, i, 0]} size={[0.54, i < 0 ? 0.38 : 0.12, 0.54]} />
        ))}
        {[false, true].map((glass) => (
          <mesh key={String(glass)} position-y={glass ? 0.04 : 0}>
            {lab.flat ? (
              <boxGeometry
                args={glass ? [0.5, 0.91, 0.5] : [0.44, 0.78, 0.44]}
              />
            ) : (
              <cylinderGeometry
                args={glass ? [0.26, 0.26, 0.92, 32] : [0.226, 0.226, 0.78, 32]}
              />
            )}
            <meshStandardMaterial
              color={glass ? "#b9e4ff" : lab.color}
              transparent
              opacity={glass ? 0.23 : lab.opaque ? 1 : 0.66}
              roughness={0.14}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
      {paths.map((points, i) => (
        <Pipe key={i} points={points} lab={lab} on={on} />
      ))}
    </>
  );
}
function Line({
  a,
  b,
  r = 0.045,
  color = "#b46a42",
}: {
  a: V;
  b: V;
  r?: number;
  color?: string;
}) {
  const d = new T.Vector3(...b).sub(new T.Vector3(...a)),
    length = d.length();
  return (
    <mesh
      position={new T.Vector3(...a).lerp(new T.Vector3(...b), 0.5)}
      quaternion={new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        d.normalize(),
      )}
    >
      <cylinderGeometry args={[r, r, length, 16]} />
      <meshStandardMaterial color={color} roughness={0.26} metalness={0.72} />
    </mesh>
  );
}
export function Tank({
  cpu,
  gpu,
  traces,
  width,
  two,
  filled,
  on,
}: {
  cpu: number;
  gpu: number;
  traces: boolean;
  width: number;
  two: boolean;
  filled: boolean;
  on: boolean;
}) {
  const dots = useRef<T.Group>(null!),
    time = useRef(0);
  const edge = width / 2,
    hx = edge - 0.33;
  useFrame((_, dt) => {
    if (!filled || !on || (!two && !traces)) return;
    time.current += dt;
    dots.current.children.forEach((m, i) => {
      const u =
        (time.current * (two ? 0.31 + 0.12 * (i % 5) : 0.17) + i * 0.618) % 1;
      if (two) {
        const drop = i >= 96,
          source = i % 2 ? cpu : gpu,
          base = i % 2 ? 1.09 : 0.16;
        m.position.set(
          drop
            ? ((i % 11) - 5) * 0.31
            : source + 0.21 * Math.sin(i * 35) + 0.045 * Math.sin(u * 15 + i),
          drop ? 2.19 - 0.175 * u * u : base + (2.018 - base) * u,
          drop
            ? -0.9 + (i % 8) * 0.25
            : i % 2
              ? -0.36 + 0.12 * Math.cos(i)
              : 0.15 + 0.27 * Math.sin(i),
        );
        const radius = drop ? 0.021 : 0.012 + 0.028 * u;
        m.scale.set(radius, radius * (drop ? 1.6 : 0.88), radius);
      } else {
        const lift = Math.min(1, u / 0.72),
          across = Math.max(0, (u - 0.72) / 0.28);
        m.position.set(
          T.MathUtils.lerp(-edge + 0.32 + (i % 9) * 0.35, hx, across),
          -1.77 + 3.42 * lift,
          0.98 + 0.08 * Math.sin(i + u * 12),
        );
        m.scale.set(0.012, 0.024, 0.012);
      }
    });
  });
  return (
    <>
      {[-1, 1].map((i) => (
        <group key={i}>
          {(filled || i < 0) && (
            <Box
              p={[0, 0, i * 1.26]}
              size={[width, 4.75, 0.045]}
              alpha={0.12}
              c="#9ddfff"
            />
          )}
          <Box
            p={[-width / 2 + (i < 0 ? 0.5 : 2.12), -0.18, -1.015]}
            size={[0.115, 4.32, 0.18]}
            c="#637892"
          />
          <Box
            p={[-width / 2 + 1.31, i * 1.33 + 0.61, -1.015]}
            size={[1.78, 0.095, 0.18]}
            c="#637892"
          />
          <Box
            p={[(i * width) / 2, 0, 0]}
            size={[0.05, 4.75, 2.55]}
            alpha={0.19}
            c="#9ddfff"
          />
          {[-1, 1].map((j) => (
            <Box
              key={j}
              p={[(i * width) / 2, 0, j * 1.26]}
              size={[0.075, 4.8, 0.075]}
            />
          ))}
        </group>
      ))}
      <Box p={[0, -2.39, 0]} size={[width + 0.1, 0.19, 2.66]} />
      <Mark
        text={two ? "TWO PHASE" : "SINGLE PHASE"}
        p={[0, -2.38, 1.34]}
        w={1.2}
        h={0.113}
      />
      {filled &&
        two &&
        Array.from({ length: 8 }, (_, i) => {
          const z = -0.9 + i * 0.25,
            end = (edge - 0.2) * (i % 2 ? -1 : 1);
          return (
            <group key={i}>
              <Line a={[-end, 2.2, z]} b={[end, 2.2, z]} />
              {i < 7 && <Line a={[end, 2.2, z]} b={[end, 2.2, z + 0.25]} />}
            </group>
          );
        })}
      {two &&
        filled &&
        [-0.9, 0.85].map((z) => (
          <Line
            key={z}
            a={[-edge + 0.2, 2.2, z]}
            b={[-edge - 0.18, 2.2, z]}
            r={0.066}
          />
        ))}
      {!two && (
        <>
          <Box p={[hx, 0.14, 0]} size={[0.44, 1.65, 1.4]} c="#374559" />
          {Array.from({ length: 19 }, (_, i) => (
            <Box
              key={i}
              p={[hx, -0.61 + i * 0.083, 0]}
              size={[0.49, 0.034, 1.46]}
              c="#a5bac8"
            />
          ))}
          <Line a={[hx, 1.65, 0]} b={[hx, 0.92, 0]} r={0.112} color="#394b59" />
          <Line
            a={[hx, -0.65, 0]}
            b={[hx, -1.85, 0]}
            r={0.095}
            color="#394b59"
          />
          <Line
            a={[hx, -1.27, 0]}
            b={[hx, -1.27, 0.54]}
            r={0.225}
            color="#1c2b3b"
          />
          <Line
            a={[hx, -1.82, 0]}
            b={[-edge + 0.23, -1.82, 0]}
            r={0.085}
            color="#475869"
          />
          {Array.from({ length: 9 }, (_, i) => (
            <Line
              key={i}
              a={[-edge + 0.32 + i * 0.35, -1.82, 0]}
              b={[-edge + 0.32 + i * 0.35, -1.65, 0]}
              color="#a1b6c1"
            />
          ))}
          {[-0.44, 0.72].map((y) => (
            <Line key={y} a={[hx, y, 0]} b={[edge + 0.16, y, 0]} r={0.08} />
          ))}
        </>
      )}
      {filled && (
        <>
          <Box p={[0, 2.39, 0]} size={[width + 0.1, 0.14, 2.63]} />
          <Box
            p={[0, -0.13, 0]}
            size={[width - 0.05, 4.31, 2.46]}
            c="#79bccd"
            alpha={0.1}
          />
          <Box
            p={[0, 2.03, 0]}
            size={[width - 0.06, 0.025, 2.45]}
            c="#68efff"
            alpha={0.49}
          />
        </>
      )}
      <group ref={dots} visible={filled && on && (two || traces)}>
        {Array.from({ length: two ? 124 : 48 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshBasicMaterial color="#deffff" transparent opacity={0.82} />
          </mesh>
        ))}
      </group>
    </>
  );
}
