import snapshot from "./data/retailers.json" with { type: "json" };

const stores = new Map([
  ["dynaquestpc.com", "DynaQuest"],
  ["ecommerce.datablitz.com.ph", "DataBlitz"],
  ["pcx.com.ph", "PC Express"],
  ["easypc.com.ph", "EasyPC"],
]);

export const checked = snapshot.checked;
export type Offer = (typeof snapshot.listings)[number][number];

export function rankOffers(rows: Offer[]) {
  const sorted = [...rows].sort((a,b) =>
    Number(b.available) - Number(a.available) || a.price - b.price);
  const compare = sorted[1]?.available;
  return sorted.map(row => ({
    ...row,
    store: stores.get(new URL(row.url).hostname),
    lowest: !!compare && row.available && row.price === sorted[0].price,
  }));
}

// The first URL is the catalog variant, including its exact color or capacity.
const listings = new Map(snapshot.listings.map(rows => [rows[0].url, rankOffers(rows)]));
export function offersFor(source: string) {
  return listings.get(source);
}
