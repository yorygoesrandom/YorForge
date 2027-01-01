import { kitsOf, packMemory, resolveMemory, type Kit } from "./memory.ts";
import { factoryOptions, syncFans } from "./factoryFans.ts";
import { bundledCoolers, syncIncluded } from "./includedCoolers.ts";
import { catalog, type Build, type Drive, type Key, type Part, type Storage } from "./catalog.ts";

// A storage selection occupies one builder category. Its ordered IDs preserve duplicates.
export const maxDrives = 10;
export const drivesOf = (s?: Storage): Drive[] => s?.drives ?? (s ? [s] : []);
export const driveGB = (d: Drive) => parseFloat(d.specs.capacity) * (d.specs.capacity.endsWith("TB") ? 1000 : 1);
export function packDrives(list: Drive[]): Storage | undefined {
  if (list.length < 2) return list[0];
  const gb = list.reduce((sum,d) => sum + driveGB(d), 0);
  const capacity = gb % 1000 === 0 ? gb / 1000 + "TB" : gb + "GB";
  return {
    ...list[0], drives: [...list], id: list.map(d => d.id).join("~"),
    brand: "Storage", name: list.length + " drives · " + capacity, color: "Combined",
    price: list.reduce((sum,d) => sum + d.price, 0),
    watts: list.reduce((sum,d) => sum + d.watts, 0),
    specs: { capacity, interface: [...new Set(list.map(d => d.specs.interface))].join(" + ") },
  };
}
export function resolveStorage(id: string) {
  if (typeof id !== "string" || id.length > 512) return;
  const ids = id.split("~");
  if (ids.length > maxDrives) return;
  const list: Drive[] = [];
  for (const token of ids) {
    const d = catalog.storage.find(p => p.id === token);
    if (!d) return;
    list.push(d);
  }
  return packDrives(list);
}
export const resolvePart = (k: Key, id?: string) => k === "storage" && id
  ? resolveStorage(id) : k === "ram" && id?.includes("~") ? resolveMemory(id) : k === "fans" && id?.startsWith("factory-") ? factoryOptions.find(p=>p.id===id)
  : k === "coolers" && id?.startsWith("included-") ? bundledCoolers.find(p=>p.id===id) : catalog[k].find(p => p.id === id);

export function withPick(b: Build, k: Key, p: Part, slot?: number): Build {
  if(k==="ram" && slot!==undefined){
    const kits=[...kitsOf(b.ram)];
    kits.splice(slot,1,p as Kit);
    return {...b,ram:packMemory(kits)};
  }
  if (k === "cases") return syncFans({...b,cases:p as Build["cases"]});
  if (k === "cpus") return syncIncluded({...b,cpus:p as Build["cpus"]});
  if (k !== "storage" || slot === undefined) return { ...b, [k]: p };
  const drives = [...drivesOf(b.storage)];
  drives.splice(slot, 1, p as Drive);
  return { ...b, storage: packDrives(drives) };
}

export function driveCounts(list: Drive[]) {
  const hdd = list.filter(d => d.specs.interface === "SATA HDD").length;
  const ssd = list.filter(d => d.specs.interface === "SATA SSD").length;
  return { hdd, ssd, sata: hdd + ssd, nvme: list.length - hdd - ssd };
}

// Each remaining SATA maximum assumes that type gets first use of shared bays and ports.
export function storageRoom(build: Build) {
  const list = drivesOf(build.storage);
  const {nvme,ssd,hdd,sata} = driveCounts(list);
  const board = build.motherboards?.specs, box = build.cases?.specs;
  const remaining = Math.max(0,maxDrives-list.length);
  const ports = board ? Math.max(0,board.sataPorts-sata) : Infinity;
  const shared = box ? Math.max(0,box.comboBays-Math.max(0,ssd-box.ssdBays)-Math.max(0,hdd-box.hddBays)) : Infinity;
  const room = (bays:number) => Math.max(0,Math.min(remaining,ports,bays+shared));
  return {
    "M.2 NVMe": board ? Math.max(0,Math.min(remaining,board.m2Slots-nvme)) : remaining,
    "SATA SSD": box ? room(Math.max(0,box.ssdBays-ssd)) : room(Infinity),
    "SATA HDD": box ? room(Math.max(0,box.hddBays-hdd)) : room(Infinity),
  };
}

export function driveSummary(list: Drive[]) {
  const groups = [list.filter(d=>d.specs.interface!=="SATA HDD"),list.filter(d=>d.specs.interface==="SATA HDD")];
  return groups.map((group,i)=>{
    const gb = group.reduce((n,d)=>n+driveGB(d),0);
    return group.length ? group.length+" "+(i?"HDD":"SSD")+(group.length>1?"s":"")+" · "+gb.toLocaleString("en-US")+" GB" : "";
  }).filter(Boolean).join("  /  ");
}
