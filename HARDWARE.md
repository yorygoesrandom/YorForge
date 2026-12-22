# YorForge chassis reference

This audit covers the ten case entries currently in the catalog. Dimensions run from front to back, left to right and bottom to top, in millimetres. Roof sizes are the subset used by the current 120 mm fan radiator catalog. A case may support additional sizes.

| Case and reference | Depth × width × height | GPU / air cooler limit | Roof sizes in app | Default case fans before applying the kit |
| --- | --- | --- | --- | --- |
| [MSI MPG VELOX 100R](https://www.msi.com/PC-Case/MPG-VELOX-100R/Specification) | 474 × 231 × 490 | 380 / 175 | 240, 360 | Three front, one rear. Air enters beside the glass. |
| [Montech SKY TWO](https://www.montechpc.com/sky-two) | 430 × 215 × 490 | 400 / 168 | 240, 360 | Two side, one shroud, one rear. The bottom intake feeds the graphics card. |
| [MSI MPG GUNGNIR 300R AIRFLOW WHITE](https://www.msi.com/PC-Case/MPG-GUNGNIR-300R-AIRFLOW/Specification) | 505 × 235 × 510 | 360 / 175 | 240, 360 | Three front, one rear. |
| [MSI MAG FORGE 120A AIRFLOW](https://www.msi.com/PC-Case/MAG-FORGE-120A-AIRFLOW/Specification) | 411.6 × 210 × 498 | 330 / 160 | 240 | Three front, two roof, one rear. Mounting a radiator replaces the roof pair. |
| [Corsair 6500D AIRFLOW](https://www.corsair.com/ww/en/p/pc-cases/cc-9011259-ww/6500d-airflow-mid-tower-dual-chamber-pc-case-black-cc-9011259-ww) | 481 × 328 × 496 | 400 / 190 | 240, 360 | The app assumes a bare case. Only the selected kit appears. PSU uses the second chamber. |
| [Corsair 3200D RS and RS ARGB](https://www.corsair.com/us/en/explorer/diy-builder/cases/corsair-3200d/) | 458 × 219 × 495 | 375 with front fans / 165 | 240, 360 | Three front. The RS model retains unlit stock fans. [GPU support reference](https://www.corsair.com/us/en/explorer/diy-builder/cases/corsair-3200d-everything-you-need-to-know/) |
| [Lian Li LANCOOL 205M Mesh](https://lian-li.com/product/lancool-205/) | 402.5 × 210 × 400 | 350 / 160 | 240 | Two 140 mm front fans. The Mesh version is shorter than the 415 mm non-Mesh 205M. |

## How to inspect a build

1. In the simulator, select the case fans to see each mount, size, direction and whether it belongs to the kit. Guided assembly lets you change the first kit position and direction.
2. Return to Full assembly and turn on Airflow. Counts include running case and radiator fans. The tower cooler circulates internal air. Reversing a kit leaves the remaining factory fans unchanged.
3. On SKY TWO, use Show side vents to inspect the exterior and Show interior to follow the lower path. On VELOX, orbit around the front edge to see the side openings.

## Scope and limits

The profiles in `src/chassis.ts` drive the generated case dimensions, mounting positions and fit checks. Default fan placement follows the table. Kit replacement order, exhaust direction, grille pitch, cable openings, connector placement, GPU support and tube paths are modeling choices. The app covers a subset of possible mounts. Optional brackets and every vendor-specific motherboard port are outside this pass.

Meshes share a normalized vertical layout. One horizontal scene unit represents 100 mm. The renderer scales the tower vertically to fit each case. Clearances in the builder use the catalog limits and simplified component envelopes. The checks cover card length, modeled front and shroud interference, cooler height, radiator support and end tanks. Cable bend advice is an estimate. Check the actual connector, radiator thickness, DIMM height and installation sequence before buying parts.

The visualizer illustrates fan direction and selected paths. It does not calculate pressure, temperatures, turbulence or cooling performance. Custom loops and immersion remain concept previews.

Run `npm run models` after changes to the generator or case dimensions. Run `npm test` to check the profiles, fit rules, cable openings and vent geometry. Run `node --experimental-strip-types tests/chassis.js` against the local server described in QA.md to review the rendered cases.
