// D × W × H in mm. References and modeled limits are in HARDWARE.md.
type Profile = {
  mm: [number, number, number];
  front: number;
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
  "Sky Two": { mm: [430, 215, 490], front: 0, side: true, rear: true, glass: true },
  "MPG Gungnir 300R": { mm: [505, 235, 510], front: 3, rear: true },
  "MAG Forge 120A Airflow": { mm: [411.6, 210, 498], front: 3, roof: 2, rear: true },
  "6500D Airflow": { mm: [481, 328, 496], front: 0, dual: true },
  "3200D RS": rs,
  "3200D RS ARGB": rs,
  "Lancool 205M Mesh": { mm: [402.5, 210, 400], front: 2, compact: true },
};

export type Point = [number, number, number];
export const rearY = 1.04;
export const roofZ = 0.27;
export const roofSpan = (profile: Profile) => profile.compact || profile.roof ? 2.4 : 3.6;
export const roofX = (span: number) => span > 3 ? 0.08 : -0.13;
type Mount = {
  face: "Front" | "Side" | "Rear" | "Shroud" | "Roof";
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
  const right = profile.mm[0] / 200 - 0.23;
  const capacity = profile.compact || profile.side ? 2 : 3;
  const count = profile.side ? 2 : Math.max(profile.front, Math.min(kit, capacity));
  const rear = profile.rear || kit > capacity;
  const roof = radiator ? 0 : profile.roof ?? 0;
  const total = count + Number(rear) + Number(!!profile.side) + roof;
  const stockAt = (i: number) => (i - (start % total) + total) % total >= kit;
  const pitch = profile.compact ? 1.4 : 1.2;
  for (let i = 0; i < count; i++) {
    const stock = stockAt(i);
    mounts.push({
      face: profile.side ? "Side" : "Front",
      position: profile.side
        ? [right - 0.32, 1.412 - i * 1.25, -0.81]
        : [right + 0.21, ((count - 1) / 2 - i) * pitch, 0],
      size: stock && profile.compact ? 140 : 120, stock, exhaust: false,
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
