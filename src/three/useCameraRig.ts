import { useRef, useEffect, type RefObject } from "react";
import { Spherical, Vector3 } from "three";
import type { OrbitControls } from "three-stdlib";
export const views = {
  Perspective: [6.35, 2.65, 9.1],
  Interior: [0, 0.9, 10],
  Front: [10.4, 1, 0],
  Rear: [-10.4, 1, 0],
  Top: [0, 11, 0.06],
} as const;
export function useCameraRig(controls: RefObject<OrbitControls>) {
  const frame = useRef(0);
  const stop = () => cancelAnimationFrame(frame.current);
  useEffect(() => stop, []);
  function glide(
    position: readonly [number, number, number],
    height = 0,
    duration = 700,
  ) {
    const orbit = controls.current;
    if (!orbit) return;
    stop();
    const from = orbit.target.clone(),
      to = new Vector3(0, height, 0);
    const a = new Spherical().setFromVector3(
      orbit.object.position.clone().sub(from),
    );
    const b = new Spherical().setFromVector3(new Vector3(...position).sub(to));
    const delta = Math.atan2(
      Math.sin(b.theta - a.theta),
      Math.cos(b.theta - a.theta),
    );
    const start = performance.now();
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function tick(time: number) {
      const t = instant
          ? 1
          : Math.min(1, Math.max(0, (time - start) / duration)),
        ease = t * t * (3 - 2 * t);
      orbit.target.lerpVectors(from, to, ease);
      orbit.object.position
        .setFromSphericalCoords(
          a.radius + (b.radius - a.radius) * ease,
          a.phi + (b.phi - a.phi) * ease,
          a.theta + delta * ease,
        )
        .add(orbit.target);
      orbit.update();
      if (t < 1) frame.current = requestAnimationFrame(tick);
    }
    tick(start);
  }
  return { stop, glide };
}
