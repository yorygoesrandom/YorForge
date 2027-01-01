import desk from "../src/data/desk.json" with {type:"json"};
// Read-only availability audit. A missing listing isn't an end-of-life announcement.
import { readFile } from "node:fs/promises";
import { catalog, availability } from "../src/catalog.ts";
import { setTimeout as wait } from "node:timers/promises";
const folder = process.argv[2];
const stock = new Map();
for (let page = 1; ; page++) {
  if (page > 100) throw Error("Incomplete feed: page limit reached");
  let products;
  if (folder)
    products = JSON.parse(
      await readFile(folder + "/stock" + page + ".local", "utf8"),
    );
  else {
    if (page > 1) await wait(1000);
    const result = await fetch(
      "https://dynaquestpc.com/products.json?limit=250" +
        (page > 1 ? "&page=" + page : ""),
      { signal: AbortSignal.timeout(30000) },
    );
    if (!result.ok) throw Error("Incomplete feed: " + result.status);
    products = (await result.json()).products;
  }
  if (!Array.isArray(products)) throw Error("Invalid product feed");
  const before = stock.size;
  for (const p of products)
    for (const v of p.variants)
      stock.set("dq-" + v.id, { ...v, handle: p.handle });
  if (products.length < 250) break;
  if (before === stock.size) throw Error("Feed pagination repeated");
}
const rows = Object.values(catalog)
  .flat()
  .filter((p) => p.id.startsWith("dq-"));
// Offline stockN files contain only DynaQuest listings.
const easy = [...catalog.cpus, ...catalog.gpus].filter(p=>/^(ep|db)-/.test(p.id));
for (const p of catalog.gpus.filter(p=>p.id.startsWith("nc-")))
  console.warn("Manual Netcodex stock check:", p.source);
if (folder && easy.length) console.warn("Offline audit skips EasyPC and DataBlitz listings:",easy.length);
if (!folder) for (const part of easy) {
  const url=new URL(part.source);
  url.search="";
  url.pathname+=".js";
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if (response.ok) {
    const product=await response.json();
    const variant=product.variants.find(v=>part.id.slice(0,3)+v.id===part.id);
    if (variant) stock.set(part.id,{...variant,handle:product.handle,price:Number(variant.price)/100});
  } else if (response.status!==404) throw Error("Retailer audit failed: "+response.status);
  rows.push(part);
}
const rakk = catalog.cases.filter(p => p.id.startsWith("rakk-"));
if (folder && rakk.length) console.warn("Offline audit skips RAKK listings:", rakk.length);
if (!folder) for (const part of rakk) {
  const response = await fetch("https://rakk.ph/wp-json/wc/store/v1/products/" + part.id.slice(5),
    { signal: AbortSignal.timeout(30000) });
  if (response.ok) {
    const item = await response.json();
    const url = new URL(item.permalink);
    if ("rakk-" + item.id === part.id && url.searchParams.get("attribute_color") === part.color)
      stock.set(part.id, { available: item.is_in_stock && item.is_purchasable,
        handle: url.pathname.slice(1), price: Number(item.prices.price) / 10 ** item.prices.currency_minor_unit });
  } else if (response.status !== 404) throw Error("RAKK audit failed: " + response.status);
  rows.push(part);
}
for (const item of desk) rows.push({...item,id:"dq-"+new URL(item.source).searchParams.get("variant"),brand:"",color:""});
let changes = 0;
for (const part of rows) {
  const v = stock.get(part.id);
  const reason = !v
    ? "Listing missing"
    : !v.available
      ? "Unavailable"
      : !part.source.includes("/" + v.handle + "?")
        ? "Link changed"
        : Number(v.price) !== part.price
          ? "Price changed to PHP " + v.price
          : "";
  const archived = availability[part.id];
  if ((reason === "Listing missing" && archived === "DynaQuest listing missing") ||
      (reason === "Unavailable" && archived?.startsWith("Out of stock at "))) continue;
  if (reason || archived) {
    changes++;
    console.log(reason || "Back in stock", part.brand, part.name, part.color, part.source);
  }
}
console.log(rows.length + " variants checked, " + changes + " require review.");
if (changes) process.exitCode = 1;
