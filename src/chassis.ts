// D × W × H in mm. References and modeled limits are in HARDWARE.md.
type Profile = {
  mm: [number, number, number];
  front: number;
  frontSize?: 120 | 140;
  fanCheck?: "size" | "bundle";
  rearRoofOnly?: boolean;
  vertical?: boolean;
  longRoof?: boolean;
  rear?: boolean;
  roof?: number;
  side?: boolean;
  dual?: boolean;
  compact?: boolean;
  glass?: boolean;
};
const rs: Profile = { mm: [458, 219, 495], front: 3 };
export const chassisProfiles: Record<string, Profile> = {
  "MPG Velox 100R": { mm: [474, 231, 490], front: 3, rear: true, glass: true },
  "CH170 Digital": { mm: [250, 200, 380], vertical: true, compact: true, front: 0 },
  Masid: { mm: [280, 190, 375], front: 0, compact: true, glass: true, rearRoofOnly: true, fanCheck: "bundle" },
  "Neo M2 Steel": { mm: [365, 216, 405], front: 2, fanCheck: "size", frontSize: 120, rear: true, compact: true },
  "Neo M2 Omni": { mm: [365, 216, 405], front: 2, frontSize: 140, rear: true, compact: true },
  "Timber M Ash": { mm: [370, 220, 408], front: 3, frontSize: 120, rear: true, compact: true },
  "Titan M": { mm: [475, 225, 443], front: 3, frontSize: 120, rear: true, compact: true, longRoof: true },
  "Sky Two": { mm: [430, 215, 490], front: 0, side: true, rear: true, glass: true },
  "MPG Gungnir 300R": { mm: [505, 235, 510], front: 3, rear: true },
  "MAG Forge 120A Airflow": { mm: [411.6, 210, 498], front: 3, roof: 2, rear: true },
  "6500D Airflow": { mm: [481, 328, 496], front: 0, dual: true },
  "3200D RS": rs,
  "3200D RS ARGB": rs,
  "Lancool 205M Mesh": { mm: [402.5, 210, 400], front: 2, frontSize: 140, fanCheck: "size", compact: true },
};

// Leave room for the shared cable tray and connectors in the cutaway.
export const sceneMM = (p: Profile) => [Math.max(p.mm[0], p.rearRoofOnly ? 330 : 380), Math.max(210, p.mm[1]), p.mm[2]];
export type Point = [number, number, number];
export const rearY = 1.04;
export const roofZ = 0.27;
export const roofSpan = (profile: Profile) => (profile.compact && !profile.longRoof) || profile.roof ? 2.4 : 3.6;
export const roofX = (span: number) => span > 3 ? 0.14 : -0.13;
type Mount = {
  face: "Bottom" | "Front" | "Side" | "Rear" | "Shroud" | "Roof";
  position: Point;
  size: number;
  stock: boolean;
  exhaust: boolean;
};

// Keep installation order stable when the user changes the first kit mount.
export function mountPlan(name: string, kit: number, radiator: boolean, start = 0) {
  const profile = chassisProfiles[name];
  const mounts: Mount[] = [];
  if (!profile) return mounts;
  const right = sceneMM(profile)[0] / 200 - 0.23;
  if (profile.vertical) {
    // The local chassis is rotated a quarter turn in the scene. Keep the top drive bracket free.
    if (kit) mounts.push({face:"Bottom",position:[-1.55,1.07,0.07],size:120,stock:false,exhaust:false});
    for (let i = 0; i < Math.min(kit - 1, 2); i++)
      mounts.push({face:"Rear",position:[-0.75 + i*1.25,1.91,-0.16],size:120,stock:false,exhaust:true});
    return mounts;
  }
  if (profile.rearRoofOnly) {
    if (radiator) return mounts;
    if (kit) mounts.push({ face: "Rear", position: [-right + 0.202, rearY, 0.304], size: 120, stock: false, exhaust: true });
    for (let i = 0; i < Math.min(2, kit - 1); i++)
      mounts.push({ face: "Roof", position: [roofX(2.4) + (i - 0.5) * 1.2, 2, roofZ], size: 120, stock: false, exhaust: true });
    return mounts;
  }
  const capacity = profile.side || (profile.compact && profile.front < 3) ? 2 : 3;
  const count = profile.side ? 2 : Math.max(profile.front, Math.min(kit, capacity));
  const rear = profile.rear || kit > capacity;
  const roof = radiator ? 0 : profile.roof ?? 0;
  const total = count + Number(rear) + Number(!!profile.side) + roof;
  const stockAt = (i: number) => (i - (start % total) + total) % total >= kit;
  const pitch = profile.compact && count < 3 ? 1.4 : 1.2;
  for (let i = 0; i < count; i++) {
    const stock = stockAt(i);
    mounts.push({
      face: profile.side ? "Side" : "Front",
      position: profile.side
        ? [right - 0.32, 1.412 - i * 1.25, -0.81]
        : [right + 0.21, ((count - 1) / 2 - i) * pitch, 0],
      size: stock ? profile.frontSize ?? 120 : 120, stock, exhaust: false,
    });
  }
  if (rear) mounts.push({ face: "Rear", position: [-right + 0.202, rearY, 0.304],
    size: 120, stock: stockAt(mounts.length), exhaust: true });
  if (profile.side) mounts.push({ face: "Shroud", position: [0.78, -1.08, 0.22],
    size: 120, stock: stockAt(mounts.length), exhaust: false });
  for (let i = 0; i < roof; i++) mounts.push({
    face: "Roof", position: [roofX(2.4) + (i - 0.5) * 1.2, 2, roofZ],
    size: 120, stock: stockAt(mounts.length), exhaust: true,
  });
  return mounts;
}

// The factory layout precedes any kit replacement or roof radiator installation.
export function includedFans(name: string) {
  const profile = chassisProfiles[name];
  if (!profile || profile.fanCheck === "bundle") return "Fans unconfirmed — check with seller";
  const factory = mountPlan(name, 0, false);
  if (!factory.length) return "No fans included";
  const groups = new Map<string, number>();
  for (const { face, size } of factory) {
    const location = face === "Shroud" ? "PSU shroud" : face.toLowerCase();
    const key = size + " mm " + location;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  const layout = Array.from(groups, ([label, count]) => count + " × " + label).join(", ");
  return factory.length + " fans included: " + layout +
    (profile.fanCheck === "size" ? " (verify front size)" : "");
}
