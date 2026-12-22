import { ShadowPool } from "./Studio";
import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";

export function Turntable({
  children,
  auto,
  reset,
  dragging,
}: {
  children: ReactNode;
  auto: boolean;
  reset: number;
  dragging: { current: boolean };
}) {
  const platform = useRef<Group>(null!);
  const previous = useRef(reset),
    returning = useRef(false);
  useFrame((_, dt) => {
    if (previous.current !== reset) {
      returning.current = true;
      const yaw = platform.current.rotation.y;
      platform.current.rotation.y = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      previous.current = reset;
    }
    if (dragging.current) returning.current = false;
    if (returning.current) {
      platform.current.rotation.y *= Math.exp(-dt * 10);
      if (
        Math.abs(platform.current.rotation.y) < 0.002 ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        platform.current.rotation.y = 0;
        returning.current = false;
      }
    } else if (auto && !dragging.current)
      platform.current.rotation.y -= Math.min(dt, 0.05) * 0.16;
  });
  return (
    <group ref={platform} position-y={0.48}>
      {children}
      <group position-y={-2.495}>
        <mesh position-y={-0.152}>
          <cylinderGeometry args={[2.94, 2.86, 0.145, 128]} />
          <meshStandardMaterial color="#1e2946" metalness={0.35} />
        </mesh>
        <ShadowPool />
        <mesh receiveShadow position-y={-0.055}>
          <cylinderGeometry args={[2.97, 2.97, 0.11, 128]} />
          <meshStandardMaterial
            color="#242e48"
            roughness={0.34}
            metalness={0.42}
          />
        </mesh>
        <mesh position-y={-0.126}>
          <cylinderGeometry args={[2.957, 2.957, 0.032, 128]} />
          <meshBasicMaterial color="#647aff" toneMapped={false} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.005}>
          <ringGeometry args={[2.777, 2.8, 160]} />
          <meshBasicMaterial color="#669aff" />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <group key={i} rotation-y={(Math.PI * i) / 4}>
            <mesh rotation-x={-Math.PI / 2} position-y={0.008}>
              <ringGeometry args={[2.84, 2.9, 24, 1, 0, i % 2 ? 0.16 : 0.42]} />
              <meshBasicMaterial color={i % 2 ? "#a179ff" : "#9ddaff"} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
