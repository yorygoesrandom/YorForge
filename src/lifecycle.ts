import records from "./data/manufacturer-status.json" with { type: "json" };

export type Evidence = {
  status: "Launched" | "Discontinued";
  source: string;
  checked: string;
};
type Registry = Readonly<Record<string, Evidence | undefined>>;

// Reviewed manufacturer evidence only. Stock and retailer prices are separate.
const registry = records as Registry;
export function manufacturerStatus(id: string, entries: Registry = registry) {
  return entries[id]?.status ?? "Unverified";
}

export function manufacturerEvidence(id: string) {
  return registry[id];
}

export function isCurrentCandidate(part: {id:string}, entries: Registry = registry) {
  return manufacturerStatus(part.id, entries) !== "Discontinued";
}

export function lifecycleWarning(part: {id:string; name:string}, entries: Registry = registry) {
  if (!isCurrentCandidate(part, entries))
    return part.name + " · Discontinued by the manufacturer. Stores may still have remaining stock.";
}

export function accessoryId(source: string) {
  return "dq-" + new URL(source).searchParams.get("variant");
}
