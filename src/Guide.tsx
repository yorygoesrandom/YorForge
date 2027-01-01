import { useState } from "react";
import { ArrowRight, ArrowLeft, Check, Box } from "lucide-react";
import { showroom, type Build, type Key } from "./catalog";
import "./guide.css";
const steps = [
  [
    "cases",
    "Case",
    "Prepare the case",
    "The case houses the components and sets the space available for cooling and graphics.",
    "Open the side panel and locate the motherboard tray. Check the case supports your board size, graphics card length and cooler.",
  ],
  [
    "psus",
    "PSU",
    "Position the power supply",
    "The power supply (PSU) converts wall power into the voltages your PC uses.",
    "Find the PSU bay and line up the rear opening. Face the fan toward a vent and leave room for cables.",
  ],
  [
    "motherboards",
    "Board",
    "Align the motherboard",
    "The motherboard connects the processor, memory, storage and graphics card.",
    "Match the rear ports to the case opening. Check that each support post lines up with a mounting hole.",
  ],
  [
    "cpus",
    "CPU",
    "Seat the processor",
    "The processor (CPU) runs your apps and games.",
    "Check the socket type. Align the small triangle on the processor with the socket marker before lowering it into place.",
  ],
  [
    "storage",
    "Drive",
    "Fit the M.2 drive",
    "A solid-state drive (SSD) or hard disk drive (HDD) stores your files when the PC is off.",
    "Locate the M.2 slot and align the notch on the drive with the connector. Match the retaining clip or screw to the drive length.",
  ],
  [
    "ram",
    "RAM",
    "Place the memory",
    "Memory (RAM) temporarily holds the data your open apps need.",
    "Check the motherboard manual for the preferred slots. Align the notch on each stick with the ridge in its slot.",
  ],
  [
    "fans",
    "Fans",
    "Plan the airflow",
    "Case fans bring in cool air and carry warm air out.",
    "Look for airflow arrows on the fan frames. A common layout draws air in at the front and exhausts it at the rear.",
  ],
  [
    "coolers",
    "Cooler",
    "Mount the CPU cooler",
    "The cooler moves heat away from the processor.",
    "Center the heatsink over the processor. Check the tower height against the side panel and leave room for the RAM.",
  ],
  [
    "gpus",
    "GPU",
    "Align the graphics card",
    "The graphics card (GPU) creates the images you see in games and videos.",
    "Skip this step if using integrated graphics. Otherwise, find the primary full-length PCIe slot. Align the card with the rear openings and check the space for its power cable.",
  ],
] as const;
export const partRoles = Object.fromEntries(
  steps.map(([k, , , role]) => [k, role]),
) as Record<Key, string>;
export default function Guide({
  auto,
  library,
  builder,
  build,
  edit,
  review,
  simulate,
  ready,
}: {
  auto: () => void;
  library: () => void;
  builder: () => void;
  build: Build;
  edit: (key: Key) => void;
  review: () => void;
  simulate: () => void;
  ready: boolean;
}) {
  const [i, set] = useState(0);
  const [key, label, title, role, hint] = steps[i];
  const part = build[key] ?? showroom[key]!;
  const multiple = key === "storage" && build.storage?.drives;
  const bay = key === "storage" && build.storage?.specs.bay;
  const last = i === steps.length - 1;
  return (
    <section id="how">
      <small>First PC? Start here</small>
      <h2>How It Works</h2>
      <p>
        A build is a list of parts for one computer. Choosing parts here does
        not place an order.
      </p>
      <div className="learn-path">
        <article>
          <small>01 · Choose</small>
          <h3>What will you use it for?</h3>
          <p>
            Set your budget and pick a goal like gaming or school. Leave
            unfamiliar options on their defaults. Choose a suggested PC to
            continue.
          </p>
          <button className="primary" onClick={auto}>
            Help me choose parts <ArrowRight />
          </button>
        </article>
        <article>
          <small>02 · Check</small>
          <h3>Will the parts fit?</h3>
          <p>
            Choose each required part. A separate GPU is optional with integrated graphics. A conflict means the parts may not work
            together. Open the review to see what needs changing and try a
            suggested swap.
          </p>
          <button
            onClick={Object.values(build).some(Boolean) ? review : builder}
          >
            {Object.values(build).some(Boolean)
              ? "Check my parts"
              : "Pick parts myself"}
            <ArrowRight />
          </button>
        </article>
        <article>
          <small>03 · Assemble and save</small>
          <h3>Try your PC in 3D</h3>
          <p>
            Choose Guided assembly. Drag each part to its matching spot or use
            Auto install. Click Save to Build Library and name your PC to keep
            it in this browser.
          </p>
          <button onClick={ready ? simulate : library}>
            {ready ? "Open my PC in 3D" : "See my saved PCs"}
            <ArrowRight />
          </button>
        </article>
      </div>
      <h3 className="learn-title">What does each part do?</h3>
      <p>
        Choose a part below to see its job, a product photo and where it goes.
      </p>
      <article className="guide">
        <div className="guide-steps" role="group" aria-label="Assembly steps">
          {steps.map(([k, name], n) => (
            <button key={k} aria-pressed={i === n} onClick={() => set(n)}>
              <span aria-hidden="true">0{n + 1}</span>
              {name}
              {build[k] && <Check size={14} aria-label="Selected" />}
            </button>
          ))}
        </div>
        <div className="guide-body" aria-live="polite">
          <figure>
            <div>
              <img loading="lazy" src={part.image} alt={part.name} />
            </div>
            <figcaption>
              <small>{build[key] ? "Your selection" : "Example part"}</small>
              {part.brand} {part.name} · {part.color}
            </figcaption>
          </figure>
          <div>
            <small>
              Step {i + 1} of 9 · {label}
            </small>
            <h3>{multiple ? "Install each drive" : bay ? "Mount the SATA drive" : title}</h3>
            <p>{role}</p>
            <div className="guide-tip">
              <Box size={19} />
              {multiple ? "Install each NVMe SSD in a separate M.2 slot. Mount SATA drives in case trays and connect data and power to each. Choose the system drive when installing your OS." : bay ? "Secure the drive in a " + bay + " tray. Connect SATA data to the motherboard and SATA power to the power supply." : key === "coolers" &&
              "type" in part.specs &&
              part.specs.type === "Liquid AIO"
                ? build.cases?.specs.sideRadiators ? "Attach the 240 mm radiator to the side bracket and align the pump over the processor." : "Align the pump block over the processor. Check that the case supports the radiator size at the top and that the tubes reach without tight bends."
                : hint}
            </div>
            <button className="guide-pick" onClick={() => edit(key)}>
              {build[key] ? "Change" : "Choose"} {part.category}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
        <div className="guide-foot">
          <button disabled={!i} onClick={() => set(i - 1)}>
            <ArrowLeft />
            Back
          </button>
          {last ? (
            <button className="primary" onClick={ready ? simulate : review}>
              {ready ? "View in 3D" : "Review my build"}
              <ArrowRight />
            </button>
          ) : (
            <button className="primary" onClick={() => set(i + 1)}>
              Next step
              <ArrowRight />
            </button>
          )}
        </div>
      </article>
    </section>
  );
}
