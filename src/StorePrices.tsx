import { money } from "./catalog";
import { checked, offersFor } from "./retailers";
import "./stores.css";

const date = new Date(checked).toLocaleDateString("en-PH", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
});

export function StorePrices({source, expanded = false}: {source:string; expanded?:boolean}) {
  const rows = offersFor(source);
  if (!rows) return expanded ? <a href={source} target="_blank" rel="noreferrer">Retail listing ↗</a> : null;
  const best = rows[0];
  return <details className="store-prices" open={expanded}>
    <summary>Compare {rows.length} stores{best.available && " · from " + money(best.price)}</summary>
    <small>Checked <time dateTime={checked}>{date}</time> · PHP</small>
    {rows.map(row => <a key={row.url} href={row.url} target="_blank" rel="noreferrer">
      <span>{row.store} ↗<small>{row.available ? "In stock" : "Out of stock"}</small></span>
      <span>{row.available ? money(row.price) : "—"}{row.lowest && <strong>Lowest</strong>}</span>
    </a>)}
    <small>Build totals use catalog estimates. Confirm stock, promotions and delivery fees at checkout.</small>
  </details>;
}
