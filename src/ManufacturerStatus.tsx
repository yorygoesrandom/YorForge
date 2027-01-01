import { manufacturerEvidence, manufacturerStatus } from "./lifecycle";

export function ManufacturerStatus({id}: {id:string}) {
  const evidence = manufacturerEvidence(id);
  return <div className="manufacturer-status">
    <b>Manufacturer status · {manufacturerStatus(id)}</b>
    {evidence ? <a href={evidence.source} target="_blank" rel="noreferrer">
      Official source ↗ · Checked {evidence.checked}
    </a> : <span>Store stock alone can’t confirm whether production has ended.</span>}
  </div>;
}
