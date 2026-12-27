import { catalog, keys, type Build } from "./catalog.ts";

export const draftKey = "yorforge.draft.v1";
export const sharePrefix = "#pc=v1.";
export function encodeParts(pc: Build) {
  return keys.flatMap(k => pc[k] ? [pc[k]!.id] : []).join(".");
}
// Resolve only local catalog IDs. Never accept a price, URL or spec from a link.
export function decodeParts(text: string): Build | null {
  if (!text || text.length > 512) return null;
  const ids = text.split(".");
  if (ids.length > keys.length) return null;
  const pc: Build = {};
  for (const id of ids) {
    const k = keys.find(key => catalog[key].some(p => p.id === id));
    if (!k || pc[k]) return null;
    Object.assign(pc, { [k]: catalog[k].find(p => p.id === id) });
  }
  return pc;
}
export type Snapshot = { pc: Build; name: string };
export type History = { past: Snapshot[]; now: Snapshot; future: Snapshot[] };
export function change(h: History, action: Snapshot | "undo" | "redo"): History {
  if (action === "undo") {
    const prev = h.past.at(-1);
    return prev ? { past: h.past.slice(0,-1), now: prev, future: [h.now, ...h.future] } : h;
  }
  if (action === "redo") {
    return h.future.length ? { past: [...h.past,h.now], now: h.future[0], future: h.future.slice(1) } : h;
  }
  if (encodeParts(action.pc) === encodeParts(h.now.pc)) return { ...h, now: action };
  return { past: [...h.past.slice(-39),h.now], now: action, future: [] };
}
export function restoreDraft(): History {
  let now: Snapshot = { pc: {}, name: "My YorForge PC" };
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey) || "null");
    const pc = typeof draft?.parts === "string" && decodeParts(draft.parts);
    if (pc && typeof draft.name === "string") now = { pc, name: draft.name.slice(0,80) };
  } catch { /* Storage can be disabled. Keep the builder usable in memory. */ }
  return { now, past: [], future: [] };
}
