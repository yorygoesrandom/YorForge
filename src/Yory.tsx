import { partRoles } from "./Guide";
import type { ReactNode } from "react";
import type { Build, Key } from "./catalog";
import { Workshop } from "./Workshop";
import { check } from "./check";
import "./yory.css";

export function Tip({ children }: { children: ReactNode }) {
  return (
    <div className="y-tip">
      <span aria-hidden="true" />
      <div>
        <b>Yory</b>
        {children}
      </div>
    </div>
  );
}
export function PartTip({ build, category }: { build: Build; category: Key }) {
  const board = build.motherboards?.specs,
    chip = build.cpus?.specs,
    box = build.cases?.specs,
    card = build.gpus?.specs;
  const tips: Record<Key, string> = {
    cpus: board
      ? "Look for a " + board.socket + " CPU from a supported family."
      : "Choose the processor first to narrow down compatible motherboards.",
    gpus: box
      ? "Your case allows a GPU up to " +
        box.gpuMM +
        " mm long. Check power requirements too."
      : "Choose a card that fits your case and power supply.",
    motherboards: chip
      ? "Match your " +
        chip.socket +
        " socket and check support for " +
        chip.family +
        "."
      : "Match the CPU socket and series, then check the board size.",
    ram: board
      ? "Choose DDR" +
        board.DDR +
        " memory. Your board has " +
        board.slots +
        " slots and supports up to " +
        board.maxGB +
        " GB."
      : "Match the memory generation to the motherboard.",
    storage:
      "Choose enough space for your files. A 1 TB drive holds about twice as much as a 512 GB drive.",
    psus: card
      ? "Your GPU recommends a " +
        card.recommendedPSU +
        " W PSU. Check the full build estimate too."
      : "Leave power headroom for the graphics card and processor.",
    cases: card
      ? "Allow at least " +
        card.length +
        " mm for your graphics card, plus room for cables."
      : "Check the board size, GPU clearance and cooler mounts.",
    coolers: box?.sideRadiators ? "Use a 240 mm side radiator or an air cooler up to " + box.coolerMM + " mm tall." : box
      ? "Air cooler limit · " +
        box.coolerMM +
        " mm. Top radiator sizes · " +
        (box.topRadiators?.length
          ? box.topRadiators.join(" / ") + " mm"
          : "unverified") +
        "."
      : "Check socket support and case clearance before choosing a cooler.",
    fans: box?.sideRadiators ? "The bottom fan draws air in. Leave the top bracket free for a SATA drive." : build.cases?.name === "Sky Two"
      ? "Your SKY TWO draws air from the side and below the graphics card. Keep the rear fan blowing out."
      : "Check the mount size and fan count. Plan an intake path and an exhaust path.",
  };
  const report = check(build);
  const without = { ...build };
  delete without[category];
  const otherIssues = check(without).errors;
  const issue = report.errors.find((error) => !otherIssues.includes(error));
  const fitsAll = !otherIssues.length;
  return (
    <Tip>
      {issue && build[category] ? (
        <>
          <strong>{issue}</strong>{" "}
          {fitsAll ? "Try “Only show compatible choices” below to find a replacement." : tips[category]}
        </>
      ) : (
        <>{partRoles[category]} {tips[category]}</>
      )}
    </Tip>
  );
}
export function Loading({
  label,
  loaded,
  total,
}: {
  label: string;
  loaded?: number;
  total?: number;
}) {
  const measured =
    total !== undefined && total > 0 && loaded !== undefined && loaded < total;
  return (
    <div className="y-loading" role="status">
      <div aria-hidden="true">
        <Workshop />
      </div>
      <small>YorForge · Yory's workshop</small>
      <strong>{label}</strong>
      <progress
        aria-label={label}
        max={measured ? total : 1}
        value={measured ? loaded : undefined}
      />
      {measured && (
        <span>
          {loaded} of {total} assets loaded
        </span>
      )}
    </div>
  );
}
