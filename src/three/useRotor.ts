import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, type Group } from "three";

// Integrate the changing shaft speed so low frame rates still give a smooth coast.
export function useRotor(target: number) {
  const rotor = useRef<Group>(null!);
  const speed = useRef(0);
  useFrame((_, dt) => {
    const rate = Math.abs(target) > Math.abs(speed.current) ? 4.2 : 1.9;
    const next = MathUtils.damp(speed.current, target, rate, dt);
    rotor.current.rotation.z += target * dt + (speed.current - next) / rate;
    speed.current = next;
  });
  return rotor;
}
