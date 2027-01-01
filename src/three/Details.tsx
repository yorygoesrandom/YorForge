import { useRotor } from "./useRotor";
import marks from "./marks.json";
import { useMemo, useEffect } from "react";
import { useTexture } from "@react-three/drei/core/Texture.js";
import * as T from "three";
import type { Build } from "../catalog";
type XYZ = [number, number, number];
function usePaintedTexture(
  draw: (ctx: CanvasRenderingContext2D) => void,
  key: string,
) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 384;
    draw(canvas.getContext("2d")!);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, [key]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
export function Mark({
  p,
  w,
  h,
  text,
  ink = "#f8fafc",
  base = "#14161c",
  angle = 0,
}: {
  p: XYZ;
  w: number;
  h: number;
  text: string;
  ink?: string;
  base?: string;
  angle?: number;
}) {
  const map = usePaintedTexture((ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 768, 384);
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const icon = Object.entries(marks).find(
      ([name]) => name.toUpperCase() === text.toUpperCase(),
    )?.[1];
    if (icon) {
      ctx.save();
      ctx.translate(384, 192);
      ctx.scale(Math.min(29, (28 * h) / w), 14);
      ctx.translate(-12, -12);
      ctx.fill(new Path2D(icon.path));
      ctx.restore();
    } else {
      ctx.font = text === "YorForge" ? "260px Arial" : "bold 260px Arial";
      ctx.fillText(text, 384, 208, 705);
    }
  }, [text, ink, base, w, h].join("/"));
  return (
    <mesh position={p} rotation-z={angle}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={map} />
    </mesh>
  );
}
export function PCB({
  board,
  p,
  w,
  h,
}: {
  board: Required<Build>["motherboards"];
  p: XYZ;
  w: number;
  h: number;
}) {
  const source = useTexture(board.texture || board.image);
  const map = useMemo(() => {
    const copy = source.clone();
    const [u, v, width, height] = board.uv;
    copy.offset.set(u, v);
    copy.repeat.set(width, height);
    copy.colorSpace = T.SRGBColorSpace;
    copy.anisotropy = 8;
    copy.needsUpdate = true;
    return copy;
  }, [source, board]);
  useEffect(() => () => map.dispose(), [map]);
  const traces = usePaintedTexture((ctx) => {
    ctx.fillStyle = "#13171f";
    ctx.fillRect(0, 0, 768, 384);
    for (let i = 0; i < 116; i++) {
      const x = i * 7,
        y = 46 + ((i * 41) % 282);
      ctx.lineWidth = 1;
      ctx.strokeStyle = i % 7 ? "#313946" : "#515258";
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, y - 27);
      ctx.lineTo(x + 47, y);
      ctx.lineTo(x + 47, 384);
      ctx.stroke();
      ctx.fillStyle = "#917c51";
      ctx.fillRect(x + 46, y, 3, 2);
    }
    for (let i = 0; i < 380; i++) {
      const x = (i * 137) % 746,
        y = (i * i * 7 + 193 * i) % 370;
      ctx.fillStyle = "#8e9499";
      ctx.fillRect(x, y, 12, 3);
      ctx.fillStyle = "#232530";
      ctx.fillRect(x + 2, y, 8, 3);
    }
  }, board.id);
  return (
    <mesh position={p}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial
        map={board.texture ? map : traces}
        roughness={0.59}
      />
    </mesh>
  );
}
export function Grille({
  brand,
  model,
  x,
  finish,
}: {
  brand: string;
  model: string;
  x: number;
  finish: string;
}) {
  const map = usePaintedTexture((ctx) => {
    ctx.fillStyle = finish;
    ctx.fillRect(0, 0, 768, 384);
    ctx.globalCompositeOperation = "destination-out";
    const spacing = model.includes("6500D") ? 13 : model.startsWith("3200D") ? 17 :
      model.includes("Gungnir") ? 8 : model.includes("Forge") ? 11 : 7;
    for (let y = 0; y < 384; y += spacing)
      for (let u = 0; u < 768; u += spacing) {
        ctx.beginPath();
        if (model.startsWith("3200D")) {
          ctx.moveTo(u, y);
          ctx.lineTo(u + 15, y + 7);
          ctx.lineTo(u, y + 15);
        } else if (model.includes("6500D")) {
          ctx.roundRect(u, y, 10, 10, 2);
        } else {
          const offset = (y / spacing) % 2 ? spacing / 2 : 0;
          ctx.arc(u + offset, y, spacing * 0.43, 0, Math.PI * 2);
        }
        ctx.fill();
      }
  }, model + finish);
  return (
    <group position={[x, 0, 0]} rotation-y={Math.PI / 2}>
      <mesh rotation-z={Math.PI / 2} raycast={() => {}}>
        <planeGeometry args={[4.35, model.includes("6500D") ? 2.13 : 1.94]} />
        <meshStandardMaterial
          transparent
          opacity={0.78}
          map={map}
          depthWrite={false}
        />
      </mesh>
      {model === "Timber M Ash" && Array.from({ length: 15 }, (_, i) => (
        <mesh key={i} position={[(i - 7) * 0.128, 0.13, 0.02]}>
          <boxGeometry args={[0.057, 4.04, 0.038]} />
          <meshStandardMaterial color={i % 3 === 0 ? "#af8056" : "#c99c70"} roughness={0.82} />
        </mesh>
      ))}
      {brand === "Fractal Design" &&
        [0, 1, 2, 3].map((i) => (
          <mesh
            key={i}
            position={[0, 1.56 - i * 1.03, 0.012]}
            rotation-z={i % 2 ? 0.44 : -0.44}
          >
            <boxGeometry args={[2.05, 0.035, 0.025]} />
            <meshStandardMaterial color="#394352" />
          </mesh>
        ))}
      <Mark text={brand.toUpperCase()} p={[0, -1.98, 0.04]} w={1.04} h={0.15} />
    </group>
  );
}

const bladeOutline = new T.Shape();
bladeOutline.moveTo(-0.13, 0.2);
bladeOutline.bezierCurveTo(-0.35, 0.49, -0.27, 0.81, -0.05, 0.961);
bladeOutline.quadraticCurveTo(0.17, 0.97, 0.386, 0.865);
bladeOutline.quadraticCurveTo(-0.027, 0.624, 0.107, 0.2);
bladeOutline.closePath();
const bladeGeometry = new T.ExtrudeGeometry(bladeOutline, {
  depth: 0.022,
  bevelThickness: 0.012,
  bevelSize: 0.01,
  bevelSegments: 1,
  curveSegments: 7,
});
function Rotor({
  speed,
  x,
  r,
  brand,
  white,
}: {
  speed: number;
  x: number;
  r: number;
  brand: string;
  white: boolean;
}) {
  const rotor = useRotor(-speed * 0.2);
  return (
    <group position={[x, 0, 0.015]} scale={r}>
      <mesh>
        <circleGeometry args={[1.02, 48]} />
        <meshStandardMaterial color="#060708" />
      </mesh>
      <group ref={rotor}>
        {Array.from({ length: 10 }, (_, i) => (
          <group rotation-z={(i * Math.PI) / 5} key={i}>
            <mesh
              position-z={0.032}
              rotation-y={-0.17}
              geometry={bladeGeometry}
            >
              <meshStandardMaterial
                color={white ? "#ebedf0" : "#33363b"}
                roughness={0.45}
                metalness={0.35}
              />
            </mesh>
          </group>
        ))}
      </group>
      <mesh position-z={0.085}>
        <torusGeometry args={[0.966, 0.031, 6, 48]} />
        <meshStandardMaterial color="#282a30" />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-z={0.086}>
        <cylinderGeometry args={[0.308, 0.308, 0.15, 32]} />
        <meshStandardMaterial color="#1d1f26" />
      </mesh>
      <mesh position-z={0.166}>
        <torusGeometry args={[0.282, 0.013, 5, 32]} />
        <meshStandardMaterial color="#bbb" />
      </mesh>
      <Mark text={brand} p={[0, 0, 0.17]} w={0.433} h={0.235} base="#1d1f26" />
    </group>
  );
}
export function GPUFace({
  part,
  speed,
}: {
  part: Required<Build>["gpus"];
  speed: number;
}) {
  const photo = useTexture(part.texture || part.image);
  const w = part.specs.length / 100,
    h = part.specs.width / 100;
  const n = Math.min(part.specs.fans, 3),
    white = part.color === "White";
  const surface = useMemo(() => {
    const tex = photo.clone();
    const [u, v, width, height] = part.uv;
    tex.offset.set(u, v);
    tex.repeat.set(width, height);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }, [photo, part]);
  useEffect(() => () => surface.dispose(), [surface]);
  return (
    <>
      <mesh>
        <planeGeometry args={[w, h * 0.93]} />
        {part.texture ? (
          <meshStandardMaterial map={surface} />
        ) : (
          <meshStandardMaterial color={white ? "#dee4f5" : "#3b4047"} />
        )}
      </mesh>
      {Array.from({ length: n }, (_, i) => (
        <Rotor
          key={i}
          speed={speed}
          x={w * ((i + 0.5) / n - 0.5)}
          r={Math.min((w / n) * 0.465, h * 0.433)}
          brand={part.brand}
          white={white}
        />
      ))}
      {part.specs.fans === 4 && (
        <group position-z={-part.specs.thickness / 100} rotation-x={Math.PI}>
          <Rotor
            speed={speed}
            x={w * 0.3}
            r={0.49}
            brand={part.brand}
            white={white}
          />
        </group>
      )}
    </>
  );
}
