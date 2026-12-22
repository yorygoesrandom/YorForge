import { useEffect, useLayoutEffect, useMemo } from "react";
import { useLoader, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import * as T from "three";
import models from "./models.json";
import type { Part } from "../catalog";

export const assets: Record<string, { file: string; mm?: number[] }> = models;
type XYZ = [number, number, number];
export function Hardware({ part, p = [0, 0, 0] }: { part: Part; p?: XYZ }) {
  const { scene } = useLoader(GLTFLoader, assets[part.model].file);
  const model = useMemo(() => {
    const copy = scene.clone();
    copy.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return copy;
  }, [scene]);
  return <primitive object={model} position={p} dispose={null} />;
}

export function Studio({ lightMode }: { lightMode: boolean }) {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    const generator = new T.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = generator.fromScene(room, 0.04, 0.1, 100, {
      size: lightMode ? 128 : 256,
    });
    scene.environment = env.texture;
    scene.environmentIntensity = 0.49;
    room.dispose();
    generator.dispose();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene, lightMode]);
  return (
    <>
      <hemisphereLight args={["#dfe9ff", "#554f75", 0.42]} />
      <directionalLight
        position={[4.5, 7, 5.5]}
        intensity={2.12}
        castShadow={!lightMode}
        shadow-mapSize={[1024, 1024]}
        shadow-normalBias={0.012}
        shadow-bias={-0.00025}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-camera-near={0.5}
        shadow-camera-far={19}
      />
      <directionalLight
        position={[-5, 2.5, 3]}
        color="#88baff"
        intensity={1.5}
      />
      <directionalLight position={[2, 3, -4]} color="#ad89ff" intensity={2.9} />
    </>
  );
}

// Fine twill mapped along the UVs of each tube, independent of cable length.
function weave() {
  const data = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const offset = (y * 64 + x) * 4;
      const ridge = Math.cos(
        ((x + (((x >> 3) + (y >> 3)) & 1 ? y : -y)) * Math.PI) / 4,
      );
      const value = 172 + ridge * 72;
      data.set([value, value, value, 255], offset);
    }
  const t = new T.DataTexture(data, 64, 64);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(4, 1);
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const fabric = weave();
export function Sleeve({ color }: { color: string }) {
  return (
    <meshStandardMaterial
      color={color}
      map={fabric}
      bumpMap={fabric}
      bumpScale={0.009}
      roughness={0.62}
      metalness={0.17}
    />
  );
}
export function Glass({
  w,
  h,
  p,
  side = false,
}: {
  w: number;
  h: number;
  p: XYZ;
  side?: boolean;
}) {
  return (
    <mesh
      position={p}
      rotation-y={side ? Math.PI / 2 : 0}
      raycast={() => {}}
      renderOrder={3}
    >
      <planeGeometry args={[w, h]} />
      <meshPhysicalMaterial
        transparent
        depthWrite={false}
        color="#6688ad"
        opacity={0.094}
        envMapIntensity={1.35}
        onBeforeCompile={(shader) => {
          // Reflected strip light fades as the panel faces away from the viewer.
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
            vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            float strip=1.0-smoothstep(.018,.11,abs(ray.x+.28*ray.y-.70));
            float rim=1.0-smoothstep(.015,.06,abs(ray.x-.12*ray.y+.83));
            float grazing=1.0-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
            float fresnel=pow(grazing,5.);
            outgoingLight+=vec3(.35,.46,.62)*strip+vec3(.24,.20,.38)*rim;
            diffuseColor.a+=fresnel*.43+grazing*grazing*.09+strip*.062+rim*.04;
            #include <opaque_fragment>
          `,
          );
        }}
        roughness={0.09}
        metalness={0.02}
        clearcoat={0.8}
        clearcoatRoughness={0.08}
        reflectivity={0.78}
        side={T.DoubleSide}
      />
    </mesh>
  );
}
export function ShadowPool() {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const c = canvas.getContext("2d")!;
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#000e");
    g.addColorStop(0.62, "#000a");
    g.addColorStop(1, "#0000");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(canvas);
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position-y={0.003} rotation-x={-Math.PI / 2} raycast={() => {}}>
      <planeGeometry args={[5.9, 3.75]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} />
    </mesh>
  );
}
