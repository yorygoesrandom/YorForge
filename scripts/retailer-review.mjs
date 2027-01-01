import { createHash } from "node:crypto";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
import { pathToFileURL } from "node:url";

const hosts = ["dynaquestpc.com", "ecommerce.datablitz.com.ph", "pcx.com.ph", "easypc.com.ph"];
const catalog = "src/data/retailers.json";
const folder = "retailer-review.local";
const digest = data => createHash("sha256").update(JSON.stringify(data)).digest("hex");
const day = time => new Date(time + 8 * 3600000).toISOString().slice(0,10);
const validPrice = n => Number.isFinite(n) && n > 0 && n <= 10000000 && Math.abs(n * 100 - Math.round(n * 100)) < 0.000001;

export function endpoint(url) {
  const u = new URL(url);
  if (!hosts.includes(u.hostname) || u.origin !== "https://" + u.hostname ||
      !/^\/products\/[\p{L}0-9_-]+$/u.test(decodeURIComponent(u.pathname)) ||
      !/^\?variant=\d+$/.test(u.search) || u.username || u.password || u.hash)
    throw Error("Unexpected product URL");
  return u.origin + u.pathname + ".js";
}

export function readOffer(url, product) {
  const u = new URL(url);
  if (product.handle !== decodeURIComponent(u.pathname.split("/").pop())) throw Error("Listing changed");
  const matches = product.variants.filter(v => String(v.id) === u.searchParams.get("variant"));
  if (matches.length !== 1) throw Error("Variant missing or ambiguous");
  const [v] = matches;
  if (!Number.isSafeInteger(v.price) || !validPrice(v.price/100) || typeof v.available !== "boolean")
    throw Error("Invalid price or stock");
  return {url, price:v.price/100, available:v.available};
}

async function download(url) {
  for (let attempt=0; attempt<2; attempt++) {
    try {
      const response = await fetch(url,{redirect:"error",signal:AbortSignal.timeout(15000)});
      if (!response.ok) throw Error("HTTP " + response.status);
      return await response.json();
    } catch (error) {
      if (attempt) throw error;
      await delay(3000);
    }
  }
}

export async function collect(base, load=download, pause=700) {
  const cache = new Map();
  const errors = [];
  const updates = [];
  for (const row of base.listings.flat()) {
    try {
      const url = endpoint(row.url);
      if (!cache.has(url)) {
        if (cache.size && pause) await delay(pause);
        cache.set(url,load(url));
      }
      updates.push(readOffer(row.url,await cache.get(url)));
    } catch (error) {
      errors.push({url:row.url,reason:error.message});
    }
  }
  return {base:digest(base), time:Date.now(), updates, errors};
}

export function prepare(base, review, now=Date.now()) {
  if (review.base !== digest(base)) throw Error("Catalog changed. Run a fresh check.");
  if (!Number.isSafeInteger(review.time) || review.time>now || now-review.time>86400000 || day(review.time)<base.checked)
    throw Error("Expired or invalid check. Run a fresh check.");
  if (review.errors.length !== 0 || review.updates.length !== base.listings.flat().length)
    throw Error("Incomplete check. Resolve errors and rerun.");
  let i=0;
  const listings = base.listings.map(group=>group.map(({url})=>{
    const row=review.updates[i++];
    if (row.url!==url || !validPrice(row.price) || typeof row.available!=="boolean")
      throw Error("Listing mismatch or invalid price or stock");
    return {url,price:row.price,available:row.available};
  }));
  return {checked:day(review.time),listings};
}

export function report(base, review) {
  const original = new Map(base.listings.flat().map(r=>[r.url,r]));
  const changes = review.updates.filter(r=>!isDeepStrictEqual(original.get(r.url),r));
  const lines = ["## YorForge retailer review · "+day(review.time),
    review.updates.length+" listings checked · "+changes.length+" changes · "+review.errors.length+" errors",
    review.errors.length ? "**Blocked.** Resolve failed checks and rerun." : "Pending approval. Catalog estimates are unchanged.",
    "", "| Listing | PHP before → after | Stock before → after | Review |","|---|---:|---|---|"];
  const status = available => available ? "In stock" : "Out of stock";
  for (const row of changes) {
    const old=original.get(row.url);
    const flag=Math.abs(row.price-old.price)>=old.price*0.2 ? "Price moved 20% or more" : "";
    lines.push("| ["+new URL(row.url).hostname+" · "+row.url.split("/products/")[1]+"]("+row.url+") | "+old.price+" → "+row.price+" | "+status(old.available)+" → "+status(row.available)+" | "+flag+" |");
  }
  for (const e of review.errors) lines.push("", "- Failed check · "+e.url+" · "+e.reason);
  return lines.join("\n")+"\n";
}

async function main() {
  const [mode,approval] = process.argv.slice(2);
  const base=JSON.parse(await readFile(catalog,"utf8"));
  const file=folder+"/proposal.json";
  if (mode==="check") {
    await mkdir(folder,{recursive:true});
    const review=await collect(base);
    const summary=report(base,review);
    await writeFile(file,JSON.stringify(review,null,2)+"\n");
    await writeFile(folder+"/review.md",summary);
    console.log(summary);
    if (review.errors.length) process.exitCode=1;
    return;
  }
  if (!["review","apply"].includes(mode)) throw Error("Expected check, review or apply");
  const review=JSON.parse(await readFile(file,"utf8"));
  const next=prepare(base,review);
  const token=digest(review).slice(0,16);
  if (mode==="review") {
    console.log(report(base,review));
    console.log("To approve this proposal locally, run npm run prices:apply -- "+token);
    return;
  }
  if (approval!==token) throw Error("Review the exact proposal with npm run prices:review first.");
  const temp=folder+"/approved-"+process.pid+".local";
  await writeFile(temp,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
  await rename(temp,catalog);
  console.log("Applied locally. Inspect git diff before committing.");
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  await main().catch(e=>{console.error(e.message);process.exitCode=1});
