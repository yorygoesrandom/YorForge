import { PartTip } from "./Yory";
import Comparison from "./Comparison";
import { Search, Plus, Check, ArrowLeftRight, Scale, X } from "lucide-react";
import { useState } from "react";
import {
  catalog,
  money,
  specs,
  type Key,
  type Part,
  type Build,
} from "./catalog";
import { ProductPhoto } from "./ProductPhoto";
import { check } from "./check";
export function Picker({
  category,
  build,
  onPick,
}: {
  category: Key;
  build: Build;
  onPick: (p: Part) => void;
}) {
  const all: Part[] = catalog[category];
  const [query, search] = useState(""),
    [cooling, setCooling] = useState("All"),
    [finish, paint] = useState(""),
    [brand, filter] = useState(""),
    [match, toggle] = useState(false);
  const [sort, order] = useState("Featured"),
    [pair, mark] = useState<Part[]>([]);
  const [comparing, showComparison] = useState(false);
  function reset() {
    paint("");
    filter("");
    search("");
    toggle(false);
    setCooling("All");
    order("Featured");
  }
  const options = (field: "brand" | "color") =>
    Array.from(new Set(all.map((p) => p[field]))).sort();
  const selected = build[category];
  const baseline = check({ ...build, [category]: undefined }).errors;
  const products = all.filter(
    (p) =>
      (!finish || finish === p.color) &&
      (cooling === "All" || ("type" in p.specs && p.specs.type === cooling)) &&
      (!brand || p.brand === brand) &&
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((term) =>
          (p.brand + " " + p.name + " " + p.color + " " + specs(p))
            .toLowerCase()
            .includes(term),
        ) &&
      (!match || !check({ ...build, [category]: p }).errors.length),
  );
  if (sort !== "Featured")
    products.sort((a, b) =>
      sort === "Price ↑"
        ? a.price - b.price
        : sort === "Price ↓"
          ? b.price - a.price
          : a.name.localeCompare(b.name),
    );
  return (
    <div className="picker">
      <h3>
        Select {all[0].category}{" "}
        <span className="text-sm text-slate-400">
          {products.length} of {all.length}
        </span>
      </h3>
      <PartTip category={category} build={build} />
      {category === "coolers" && (
        <div className="flex gap-2 mt-4" role="group" aria-label="Cooling type">
          {["All", "Air", "Liquid AIO"].map((t) => (
            <button
              key={t}
              className={"flex-1 !px-2 " + (cooling === t ? "chosen" : "")}
              aria-pressed={cooling === t}
              onClick={() => setCooling(t)}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      <div className="search-parts">
        <Search size={17} />
        <input
          aria-label="Search parts"
          type="search"
          placeholder="Search model, brand or specs"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="filter-parts">
        <select
          className="!mt-0 min-w-0"
          aria-label="Brand"
          value={brand}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All brands</option>
          {options("brand").map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          className="!mt-0 min-w-0"
          aria-label="Finish"
          value={finish}
          onChange={(e) => paint(e.target.value)}
        >
          <option value="">All finishes</option>
          {options("color").map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          {["Featured", "Price ↑", "Price ↓", "Model A–Z"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="filter-bottom">
        <label className="text-sm text-slate-300 flex gap-2 items-center">
          <input
            type="checkbox"
            className="!w-auto"
            checked={match}
            onChange={(e) => toggle(e.target.checked)}
          />
          Only show compatible choices
        </label>
        {products.length > 0 &&
          (query ||
            finish ||
            brand ||
            match ||
            cooling !== "All" ||
            sort !== "Featured") && (
            <button className="plain" onClick={reset}>
              Clear filters
            </button>
          )}
      </div>
      {!products.length && (
        <article>
          <p>No matches. Try another finish or check existing conflicts.</p>
          <button onClick={reset}>Clear filters</button>
        </article>
      )}
      {pair.length > 0 && (
        <div className="compare-bar">
          <Scale size={18} />
          <span>
            {pair.length === 1
              ? "Pick one more to compare"
              : "2 parts selected"}
          </span>
          <button
            disabled={pair.length < 2}
            onClick={() => showComparison(true)}
          >
            Compare
          </button>
          <button aria-label="Clear comparison" onClick={() => mark([])}>
            <X />
          </button>
        </div>
      )}
      {comparing && (
        <Comparison
          pair={pair}
          category={category}
          build={build}
          close={() => showComparison(false)}
          onPick={onPick}
        />
      )}
      <div className="part-grid">
        {products.map((p) => (
          <article
            key={p.id}
            className={"product " + (selected?.id === p.id ? "chosen" : "")}
          >
            <ProductPhoto
              part={p}
              category={category}
              build={build}
              onPick={onPick}
            />
            <div className="part-info">
              <small>{p.brand}</small>
              <h3>{p.name}</h3>
              <div className="flex items-center gap-2 mt-2 text-sm text-slate-300">
                {p.color !== "Standard" && (
                  <span
                    className="rounded-full w-4 h-4 border border-slate-500"
                    style={{
                      background:
                        (
                          {
                            "Morocco Blue": "#426082",
                            Graphite: "#54565e",
                          } as Record<string, string>
                        )[p.color] ?? p.color,
                    }}
                  />
                )}
                {p.color}
              </div>
              <div className="spec-tags">
                {specs(p)
                  .split(" · ")
                  .slice(0, 3)
                  .map((v, i) => (
                    <span key={i}>{v}</span>
                  ))}
              </div>
              <details>
                <summary>Full specs</summary>
                <p>
                  {specs(p)} · {p.watts} W estimated
                </p>
              </details>
              {category !== "coolers" &&
                check({ ...build, [category]: p })
                  .errors.filter((t) => !baseline.includes(t))
                  .map((t) => (
                    <p key={t} className="!text-rose-300">
                      {t}
                    </p>
                  ))}
              {category === "coolers" && "type" in p.specs && (
                <CoolingFit
                  build={build}
                  cooler={p as Required<Build>["coolers"]}
                />
              )}
            </div>
            <label className="compare-check">
              <input
                type="checkbox"
                checked={pair.includes(p)}
                disabled={pair.length === 2 && !pair.includes(p)}
                onChange={() =>
                  mark(
                    pair.includes(p)
                      ? pair.filter((a) => a !== p)
                      : [...pair, p],
                  )
                }
              />
              Compare
            </label>
            <div className="pick-action">
              <b>{money(p.price)}</b>
              <button
                onClick={() => onPick(p)}
                disabled={selected?.id === p.id}
              >
                {selected?.id === p.id ? (
                  <Check />
                ) : selected ? (
                  <ArrowLeftRight />
                ) : (
                  <Plus />
                )}
                {selected?.id === p.id
                  ? "Selected"
                  : selected
                    ? "Replace"
                    : "Select"}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
function CoolingFit({
  build,
  cooler,
}: {
  build: Build;
  cooler: Required<Build>["coolers"];
}) {
  const { errors } = check({
    cpus: build.cpus,
    cases: build.cases,
    coolers: cooler,
  });
  const s = cooler.specs;
  if (errors.length)
    return <p className="!text-rose-300">{errors.join(" ")}</p>;
  if (!build.cases) return <p>Choose a case to check clearance.</p>;
  return (
    <p className="!text-emerald-300">
      {s.radiator
        ? "Fits the top mount"
        : "Fits with " +
          (build.cases.specs.coolerMM - s.height!) +
          " mm to spare"}
      {build.cpus ? " · Socket matches" : " · CPU pending"}
    </p>
  );
}
