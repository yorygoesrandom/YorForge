import {restoreDesk} from "./deskSetup.ts";
import {adapterIds,adapterKeys,readAdapter,restoreAdapter} from "./adapters.ts";
import { localId, localPart } from "./ownership.ts";
import { resolvePart } from "./drives.ts";
import { keys, type Build } from "./catalog.ts";

export const draftKey = "yorforge.draft.v1";
export const sharePrefix = "#pc=v1.";
export function encodeParts(pc: Build, local=false) {
  return keys.flatMap(k => pc[k] ? [local ? localId(pc[k]!) : pc[k]!.id] : []).concat(Object.values(adapterIds(pc,local)),pc.desk?[pc.desk.id]:[]).join(".");
}
// Resolve only local catalog IDs. Never accept a price, URL or spec from a link.
export function decodeParts(text: string, local=false): Build | null {
  if (!text || text.length > 512) return null;
  const resolve=local ? localPart : resolvePart;
  const ids = text.split(".");
  if (ids.length > keys.length+adapterKeys.length+1) return null;
  const pc: Build = {};
  for (const id of ids) {
    if(id.startsWith("desk-")){
      const setup=restoreDesk(id);
      if(!setup || pc.desk) return null;
      pc.desk=setup;
      continue;
    }
    const adapter=readAdapter(id,local);
    if(adapter){
      if(pc[adapter]) return null;
      pc[adapter]=restoreAdapter(adapter,id);
      continue;
    }
    const k = keys.find(key => resolve(key, id));
    if (!k || pc[k]) return null;
    Object.assign(pc, { [k]: resolve(k, id) });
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
  if (encodeParts(action.pc,true) === encodeParts(h.now.pc,true)) return { ...h, now: action };
  return { past: [...h.past.slice(-39),h.now], now: action, future: [] };
}
export function restoreDraft(): History {
  let now: Snapshot = { pc: {}, name: "My YorForge PC" };
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey) || "null");
    const pc = typeof draft?.parts === "string" && decodeParts(draft.parts,true);
    if (pc && typeof draft.name === "string") now = { pc, name: draft.name.slice(0,80) };
  } catch { /* Storage can be disabled. Keep the builder usable in memory. */ }
  return { now, past: [], future: [] };
}
