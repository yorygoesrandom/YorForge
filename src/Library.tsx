import { useMemo, useState, useRef, useEffect } from "react";
import { X, Copy, Pencil, Trash2, FolderOpen, Save, Scale } from "lucide-react";
import { requiredKeys, keys, catalog, money, type Build, type Key } from "./catalog";
import {restoreDesk} from "./deskSetup";
import {owned} from "./ownership";
import {adapters,adapterIds,adapterKeys,readAdapter,restoreAdapter} from "./adapters";
import { localPart, localId } from "./ownership";
import { drivesOf } from "./drives";
import { check } from "./check";
import "./library.css";

const store = "yorforge.library.v1";
const savedKeys=[...keys,...adapterKeys,"desk"] as const;
type Item = { id: string; name: string; parts: Partial<Record<typeof savedKeys[number], string>> };
function ids(pc: Build):Item["parts"] {
  return {...Object.fromEntries(keys.filter(k=>pc[k]).map(k=>[k,localId(pc[k]!)])),...adapterIds(pc,true),...(pc.desk?{desk:pc.desk.id}:{})};
}
function restore(item: Item) {
  const pc: Build = {};
  const missing: string[] = [];
  for (const k of keys) {
    if (!item.parts[k]) continue;
    const part = localPart(k, item.parts[k]);
    if (part) Object.assign(pc, { [k]: part });
    else missing.push(catalog[k][0].category);
  }
  for(const k of adapterKeys){
    const id=item.parts[k];
    if(id && readAdapter(id,true)===k) pc[k]=restoreAdapter(k,id);
  }
  if(item.parts.desk){
    const setup=restoreDesk(item.parts.desk);
    if(setup) pc.desk=setup;
    else missing.push("Accessories");
  }
  return { ...item, pc, missing, report: check(pc) };
}
function read(): Item[] | null {
  try {
    const data = JSON.parse(localStorage.getItem(store) ?? "[]");
    return Array.isArray(data) &&
      data.every(
        (v) =>
          typeof v.id === "string" &&
          typeof v.name === "string" &&
          v.parts &&
          typeof v.parts === "object",
      )
      ? data
      : null;
  } catch {
    return null;
  }
}
function signature(pc: Build) {
  return JSON.stringify(ids(pc));
}
export function useBuildCount(build: Build) {
  const [saved, refresh] = useState(read);
  useEffect(() => {
    const update = () => refresh(read());
    window.addEventListener("storage", update);
    window.addEventListener("librarychange", update);
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener("librarychange", update);
    };
  }, []);
  return useMemo(() => {
    const complete = new Set(
      (saved ?? [])
        .map(restore)
        .filter((x) => x.report.ok)
        .map((x) => signature(x.pc)),
    );
    const current=ids(build);
    const savedCurrent = saved?.find((x) =>
      savedKeys.every(k=>x.parts[k]===current[k]),
    );
    if (check(build).ok) complete.add(signature(build));
    return { completed: complete.size, savedCurrent };
  }, [saved, build]);
}
export default function Library({
  rename,
  review,
  create,
  focusName,
  completed,
  build,
  name,
  close,
  load,
}: {
  rename: (title: string) => void;
  review: () => void;
  create: () => void;
  focusName: boolean;
  completed: number;
  build: Build;
  name: string;
  close: () => void;
  load: (pc: Build, name: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, set] = useState(read);
  const [title, type] = useState(name);
  const [editing, edit] = useState("");
  const [pair, compare] = useState<string[]>([]);
  const [filter, setFilter] = useState("All");
  const [notice, say] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
    if (focusName)
      dialog.current?.querySelector<HTMLInputElement>("form input")?.select();
    const refresh = (e: StorageEvent) => {
      if (e.key === store || e.key === null) {
        set(read());
        compare([]);
        edit("");
        say("Library refreshed from another tab.");
      }
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  function commit(next: Item[], message: string) {
    try {
      if (!items || JSON.stringify(read()) !== JSON.stringify(items)) {
        say("Library changed. Reopen it to refresh.");
        return false;
      }
      localStorage.setItem(store, JSON.stringify(next));
      window.dispatchEvent(new Event("librarychange"));
      set(next);
      say(message);
      return true;
    } catch {
      say(
        "Could not save. Check browser storage permissions and available space.",
      );
      return false;
    }
  }
  const current = ids(build);
  const count = Object.keys(current).length;
  const list = useMemo(() => (items ?? []).map(restore), [items]);
  const match = list.find((x) => savedKeys.every(k=>x.parts[k]===current[k]));
  const compared = list.filter((x) => pair.includes(x.id));
  const group = (x: (typeof list)[number]) =>
    x.missing.length || x.report.errors.length ? "Needs review"
      : x.report.ok ? "Complete" : "Drafts";
  const visible = filter === "All" ? list : list.filter((x) => group(x) === filter);
  function open(item: ReturnType<typeof restore>) {
    if (
      count &&
      !list.some((x) => savedKeys.every(k=>x.parts[k]===current[k]))
    ) {
      if (
        !commit(
          [
            {
              name: name + " (backup)",
              parts: current,
              id: crypto.randomUUID(),
            },
            ...items!,
          ],
          "",
        )
      )
        return;
    }
    load(item.pc, item.name);
  }
  return (
    <dialog
      ref={dialog}
      className="vault"
      aria-label="Build Library"
      onClose={close}
    >
      <div className="vault-head">
        <h3>
          <FolderOpen /> Build Library
        </h3>
        <button
          aria-label="Close library"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
      </div>
      <div className="vault-body">
        <section className="library-current">
          <small>Current PC {count > 0 && (match ? "· Saved" : "· Unsaved")}</small>
          <h3>
            {count ? keys.filter(k=>build[k]).length + " of " + requiredKeys(build).length + " parts selected" + (build.wifi || build.bluetooth ? " + USB adapters" : "") + (build.desk ? " + "+build.desk.items.length+" accessories" : "") : "No parts selected yet"}
          </h3>
          <p>
            {match
              ? "Saved as " + match.name
              : count
                ? "Save this parts list to revisit it in this browser. You can save an unfinished PC too."
                : "A build is a list of parts for one PC. Start with your budget and YorForge can pick the parts for you."}
          </p>
          <button onClick={count ? review : create}>
            {count ? "Review current PC" : "Help me choose parts"}
          </button>
        </section>
        {items === null ? (
          <p role="alert">
            Library unavailable. Check browser storage. Existing data was left
            untouched.
          </p>
        ) : (
          <>
            {((count > 0 && !match) || editing) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!title.trim()) return;
                  const next = editing
                    ? items.map((x) =>
                        x.id === editing ? { ...x, name: title.trim() } : x,
                      )
                    : [
                        {
                          id: crypto.randomUUID(),
                          parts: current,
                          name: title.trim(),
                        },
                        ...items,
                      ];
                  if (
                    commit(
                      next,
                      editing
                        ? "Build renamed."
                        : "Saved to Build Library. You can reopen this PC below.",
                    )
                  ) {
                    if (!editing || match?.id === editing) rename(title.trim());
                    if (!editing) setFilter("All");
                    edit("");
                    type(name);
                  }
                }}
              >
                <label>
                  {editing ? "Rename build" : "Name your PC"}
                  <input
                    aria-label="Library build name"
                    maxLength={80}
                    required
                    value={title}
                    onChange={(e) => type(e.target.value)}
                  />
                </label>
                <button className="primary" disabled={!title.trim()}>
                  <Save />
                  {editing ? "Save name" : "Save to Build Library"}
                </button>
                {editing && (
                  <button
                    type="button"
                    onClick={() => {
                      edit("");
                      type(name);
                    }}
                  >
                    Cancel
                  </button>
                )}
              </form>
            )}
            <div role="status">{notice}</div>
            <h3>Saved PCs · {list.length}</h3>
            <p>
              My Builds counts {completed} unique complete {completed === 1 ? "PC" : "PCs"}, including your current PC.
              Saved copies count once. Drafts still need parts.
            </p>
            {list.length > 0 && (
              <div className="vault-filters" role="group" aria-label="Filter saved PCs">
                {["All", "Drafts", "Complete", "Needs review"].map((name) => (
                  <button key={name} aria-pressed={filter === name}
                    onClick={() => { setFilter(name); compare([]); }}>
                    {name} · {name === "All" ? list.length : list.filter((x) => group(x) === name).length}
                  </button>
                ))}
              </div>
            )}
            {list.length === 0 ? (
              <p>Your saved PCs will appear here.</p>
            ) : !visible.length ? (
              <p>No saved PCs in this group. Choose All to see every saved PC.</p>
            ) : visible.length > 1 ? (
              <h4>
                <Scale /> Choose two PCs to compare · {pair.length}/2
              </h4>
            ) : null}
            {compared.length === 2 && (
              <div className="vault-compare">
                <div>
                  {compared.map((x) => (
                    <b key={x.id}>{x.name}</b>
                  ))}
                </div>
                <div>
                  {compared.map((x) => (
                    <span key={x.id}>
                      {x.report.ownedValue>0 && "To buy · "}{money(x.report.total)} · {x.report.watts} W
                    </span>
                  ))}
                </div>
                <p>
                  Price difference ·{" "}
                  {money(
                    Math.abs(
                      compared[0].report.total - compared[1].report.total,
                    ),
                  )}
                </p>
                {compared.some(x=>x.pc.desk) && <section className={compared[0].parts.desk!==compared[1].parts.desk?"diff":""}>
                  <small>Accessories</small>
                  <div>{compared.map(x=><span key={x.id}>{x.pc.desk ? x.pc.desk.items.map(p=>p.name).join(" + ")+" · "+money(x.pc.desk.price) : "—"}</span>)}</div>
                </section>}
                {adapterKeys.filter(k=>compared.some(x=>x.pc[k])).map(k=>
                  <section key={k} className={compared[0].parts[k]!==compared[1].parts[k]?"diff":""}>
                    <small>{adapters[k].category}</small>
                    <div>{compared.map(x=><span key={x.id}>{x.pc[k] ? x.pc[k].name+" · "+(owned(x.pc[k])?"Owned":money(x.pc[k].price)) : "—"}</span>)}</div>
                  </section>)}
                {keys.map((k) => (
                  <section
                    key={k}
                    className={
                      compared[0].parts[k] !== compared[1].parts[k]
                        ? "diff"
                        : ""
                    }
                  >
                    <small>{catalog[k][0].category}</small>
                    <div>
                      {compared.map((x) => (
                        <span key={x.id}>
                          {k === "storage" && x.pc.storage ? drivesOf(x.pc.storage).map(d => d.brand + " " + d.name).join(" + ") : x.pc[k]
                            ? x.pc[k].brand +
                              " " +
                              x.pc[k].name +
                              " · " +
                              x.pc[k].color
                            : x.parts[k]
                              ? "Unavailable"
                              : "—"}
                        </span>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
            {visible.map((x) => {
              const { pc, report, id } = x;
              const image = pc.cases ?? pc.gpus ?? keys.map(k=>pc[k]).find(Boolean);
              return (
                <section className="vault-item" key={id}>
                  {image && <img alt={image.name} src={image.image} />}
                  <div>
                    <h3>{x.name}</h3>
                    {pc.desk && <details><summary>{pc.desk.items.length} accessories · {money(pc.desk.price)}</summary>{pc.desk.items.map(p=><p key={p.source}>{p.type} · {p.name} · {money(p.price)}</p>)}</details>}
                    <b>{report.ownedValue>0 && "To buy · "}{money(report.total)}</b> ·{" "}
                    {requiredKeys(pc).length - report.missing.length}/{requiredKeys(pc).length} parts ·{" "}
                    {report.watts} W
                    <div>
                      {[pc.cpus?.name, pc.gpus?.name,pc.wifi?.name,pc.bluetooth?.name]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                    <div
                      className={
                        report.errors.length ||
                        report.warnings.length ||
                        x.missing.length
                          ? "attention"
                          : report.ok
                            ? "ready"
                            : ""
                      }
                    >
                      {x.missing.length
                        ? "Unavailable · " + x.missing.join(", ")
                        : report.errors.length
                          ? report.errors.length + " conflicts"
                          : report.warnings.length
                            ? (report.ok ? "Complete" : "Draft") +
                              " · " +
                              report.warnings.length +
                              " warnings"
                            : report.ok
                              ? "Complete"
                              : "Draft"}
                    </div>
                  </div>
                  <div className="vault-buttons">
                    {visible.length > 1 && <label>
                      <input
                        type="checkbox"
                        checked={pair.includes(id)}
                        disabled={pair.length === 2 && !pair.includes(id)}
                        onChange={() =>
                          compare(
                            pair.includes(id)
                              ? pair.filter((v) => v !== id)
                              : [...pair, id],
                          )
                        }
                      />
                      Compare
                    </label>}
                    <button
                      disabled={!!x.missing.length}
                      onClick={() => open(x)}
                    >
                      Open
                    </button>
                    <button
                      aria-label="Rename"
                      title="Rename"
                      onClick={() => {
                        edit(id);
                        type(x.name);
                        say("");
                        requestAnimationFrame(() =>
                          dialog.current?.querySelector("input")?.select(),
                        );
                      }}
                    >
                      <Pencil /> Rename
                    </button>
                    <button
                      aria-label="Duplicate"
                      title="Duplicate"
                      onClick={() =>
                        commit(
                          [
                            {
                              ...items.find((v) => v.id === id)!,
                              id: crypto.randomUUID(),
                              name: x.name + " (copy)",
                            },
                            ...items,
                          ],
                          "Build duplicated.",
                        )
                      }
                    >
                      <Copy /> Duplicate
                    </button>
                    <button
                      aria-label="Delete"
                      title="Delete"
                      onClick={() => {
                        if (
                          confirm("Delete " + x.name + " from this browser?") &&
                          commit(
                            items.filter((v) => v.id !== id),
                            "Build removed.",
                          )
                        ) {
                          compare(pair.filter((v) => v !== id));
                          if (editing === id) {
                            edit("");
                            type(name);
                          }
                        }
                      }}
                    >
                      <Trash2 /> Delete
                    </button>
                  </div>
                </section>
              );
            })}
          </>
        )}
        <p>
          Saved only in this browser. Clearing site data removes saved PCs.
          Prices follow the catalog. Opening a saved PC backs up unsaved parts.
          Simulator views and settings stay separate.
        </p>
      </div>
    </dialog>
  );
}
