import { useRef, useLayoutEffect, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, Vector2, Raycaster, type Group } from "three";

type V = [number, number, number];
export type Placement = {
  moving: boolean;
  free: boolean;
  stopCamera: () => void;
  drop: () => void;
  missed: () => void;
};
export function usePlacement(
  group: RefObject<Group>,
  anchor: V,
  assembly: Placement,
  rearEntry: boolean,
) {
  const { camera, gl } = useThree();
  const latest = useRef(assembly);
  latest.current = assembly;
  const handle = useRef<HTMLDivElement | null>(null),
    target = useRef<HTMLDivElement | null>(null);
  const state = useRef({
    pointer: -1,
    delta: new Vector2(),
    point: new Vector2(),
    start: new Vector2(),
    goal: new Vector2(),
    grab: new Vector2(),
    locked: false,
    near: false,
  });
  const origin = useRef(new Vector3());
  const temp = useRef(new Vector3());
  const s = state.current;
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const stage = canvas.closest(".stage")!;
    function marker(cls: string, label: string) {
      const el = document.createElement("div");
      el.className = cls;
      el.setAttribute("aria-hidden", "true");
      el.textContent = label;
      stage.appendChild(el);
      return el;
    }
    const h = (handle.current = marker("grab-part", "Drag"));
    const t = (target.current = marker("seat-part", "Fit"));
    const ray = new Raycaster();
    function coords(e: PointerEvent) {
      const r = canvas.getBoundingClientRect();
      return new Vector2(e.clientX - r.left, e.clientY - r.top);
    }
    function down(e: PointerEvent) {
      if (
        e.button !== 0 ||
        s.pointer >= 0 ||
        latest.current.moving ||
        s.locked ||
        !e.isPrimary
      )
        return;
      const p = coords(e);
      ray.setFromCamera(
        new Vector2(
          (2 * p.x) / canvas.clientWidth - 1,
          1 - (2 * p.y) / canvas.clientHeight,
        ),
        camera,
      );
      if (
        p.distanceTo(s.grab) > 31 &&
        !ray.intersectObject(group.current, true).length
      )
        return;
      e.stopImmediatePropagation();
      e.preventDefault();
      latest.current.stopCamera();
      canvas.setPointerCapture(e.pointerId);
      s.pointer = e.pointerId;
      s.start.copy(p);
      s.delta.copy(s.grab).sub(p);
      s.point.copy(s.grab);
      h.textContent = "Move";
      t.hidden = false;
      t.dataset.state = "far";
      canvas.style.cursor = "grabbing";
    }
    function move(e: PointerEvent) {
      if (s.pointer !== e.pointerId) return;
      e.stopImmediatePropagation();
      const p = coords(e);
      s.point.copy(p).add(s.delta);
      const radius = Math.min(54, Math.max(30, canvas.clientWidth * 0.06));
      s.near =
        (s.point.distanceTo(s.goal) < radius ||
          p.distanceTo(s.goal) < radius * 0.78) &&
        p.distanceTo(s.start) > 8;
      t.dataset.state = s.near ? "near" : "far";
      t.textContent = s.near ? "Release" : "Fit";
      h.hidden = s.near;
    }
    function finish(e: PointerEvent) {
      if (e.pointerId !== s.pointer) return;
      if (e.type === "pointerup") move(e);
      s.pointer = -1;
      if (canvas.hasPointerCapture(e.pointerId))
        canvas.releasePointerCapture(e.pointerId);
      canvas.style.cursor = "";
      s.locked = e.type === "pointerup" && s.near;
      s.near = false;
      h.hidden = s.locked;
      t.hidden = s.locked || latest.current.free;
      h.textContent = "Drag";
      t.textContent = "Fit";
      t.dataset.state = "";
      if (s.locked) {
        if (rearEntry) origin.current.set(-0.86, 0, 0);
        else origin.current.set(0, 0, 0.35);
        group.current.position.copy(origin.current);
        latest.current.drop();
      } else if (e.type === "pointerup") latest.current.missed();
    }
    canvas.addEventListener("pointerdown", down, true);
    canvas.addEventListener("pointermove", move, true);
    const ends = ["pointerup", "pointercancel", "lostpointercapture"] as const;
    for (const event of ends) canvas.addEventListener(event, finish, true);
    return () => {
      canvas.removeEventListener("pointerdown", down, true);
      canvas.removeEventListener("pointermove", move, true);
      for (const event of ends) canvas.removeEventListener(event, finish, true);
      if (s.pointer >= 0 && canvas.hasPointerCapture(s.pointer))
        canvas.releasePointerCapture(s.pointer);
      canvas.style.cursor = "";
      h.remove();
      t.remove();
    };
  }, [camera, gl, group, s, rearEntry]);
  useFrame(() => {
    const h = handle.current,
      t = target.current;
    if (!h || !t) return;
    if (assembly.moving || s.locked) {
      h.hidden = t.hidden = true;
      return;
    }
    const parent = group.current.parent!;
    const w = gl.domElement.clientWidth,
      height = gl.domElement.clientHeight;
    if (!w || !height) return;
    const v = temp.current;
    // Project the mounting point through the current camera, including turntable and case transforms.
    parent.localToWorld(v.set(...anchor));
    if (rearEntry)
      parent.localToWorld(v.set(anchor[0] - 0.86, anchor[1], anchor[2]));
    const distance = v.distanceTo(camera.position);
    v.project(camera);
    s.goal.set(((v.x + 1) * w) / 2, ((1 - v.y) * height) / 2);
    if (s.pointer === -1) {
      s.point.set(
        rearEntry && s.goal.x - w * 0.17 > 96
          ? w * 0.17
          : s.goal.x > w / 2
            ? w * 0.24
            : w * 0.76,
        Math.max(88, Math.min(height - 95, s.goal.y)),
      );
      if (Math.abs(s.point.x - s.goal.x) < 90)
        s.point.x = s.goal.x > w / 2 ? w * 0.17 : w * 0.83;
      t.hidden = assembly.free;
    }
    s.grab.copy(s.near ? s.goal : s.point);
    const x = Math.max(24, Math.min(w - 24, s.grab.x)),
      y = Math.max(32, Math.min(height - 32, s.grab.y));
    h.style.transform =
      "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
    t.style.transform =
      "translate(" + s.goal.x + "px," + s.goal.y + "px) translate(-50%,-50%)";
    // Move on a camera-facing plane, then seat along the remaining depth at release.
    v.set((2 * x) / w - 1, 1 - (2 * y) / height, v.z)
      .unproject(camera)
      .lerp(camera.position, Math.min(0.38, (s.near ? 0.34 : 1.6) / distance));
    parent.worldToLocal(v);
    v.x -= anchor[0];
    v.y -= anchor[1];
    v.z -= anchor[2];
    if (s.near && rearEntry) v.set(-0.86, 0, 0);
    group.current.position.copy(v);
    origin.current.copy(v);
  });
  return origin;
}
