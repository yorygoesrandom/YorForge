# YorForge chassis reference

## Budget hardware

The [ASUS CPU support list](https://www.asus.com/motherboards-components/motherboards/prime/prime-a520m-k/helpdesk_cpu?model2Name=PRIME-A520M-K) lists BIOS 2803 for the Ryzen 3 3200G and Ryzen 5 3400G. The [Prime A520M-K](https://www.asus.com/motherboards-components/motherboards/prime/prime-a520m-k/techspec/) has two DDR4 slots and HDMI. The [MSI PRO H610M-E DDR4](https://www.msi.com/Motherboard/PRO-H610M-E-DDR4/Specification) uses LGA1700 and two DDR4 slots. Both models use approximate PCB traces. The catalog uses manufacturer families for preliminary compatibility. Verify exact CPU revisions and firmware before buying.

## Component measurements

| Manufacturer reference | Dimensions in mm | Use in YorForge |
| --- | --- | --- |
| [Sapphire PULSE RX 9060 XT](https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9060-xt-16g-gddr6) | 240 × 111.25 × 46.08 | Card envelope |
| [Sapphire PURE RX 9060 XT](https://www.sapphiretech.com/en/consumer/pure-radeon-rx-9060-xt-16g-gddr6) | 240 × 124 × 46.1 | Separate card envelope |
| [MSI B650M Gaming WiFi](https://www.msi.com/Motherboard/B650M-GAMING-WIFI/Specification) | 226 × 243.84 | Board height rounded to 244. Socket offsets estimated |
| [MSI CoreLiquid A13 240](https://www.msi.com/Liquid-Cooling/MAG-CORELIQUID-A13-240/Specification) | 277 × 119.6 × 27.2 | Radiator and 390 mm hose reference |
| [ID-Cooling FX360 INF](https://www.idcooling.com/product/detail?id=505&name=FX360+INF) | 396 × 120 × 27 | Reference for the 360 class |

Profiles share approximate geometry where exact measurements are missing. The fit checks compare rectangular envelopes in the default mounting layout. Changing the kit position in the simulator can change physical clearances. Hose lengths are reference values, and the animated cables follow illustrative routes. Confirm fit using the exact revision and installation manuals.

The airflow comparison weights each active fan by diameter squared and speed setting, with separate totals for intake and exhaust. The displayed load sums component wattage estimates. Neither figure measures actual airflow, fan pressure or temperature.

## Cases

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

## Item 018 · Budget motherboard references

Retail IDs and PHP prices come from the DynaQuest snapshot. Dimensions are width × height in mm. Revision-specific firmware, power delivery and CPU support still need verification. Socket positions, board power and PCB details are illustrative.

- [Gigabyte A520M K V2](https://www.gigabyte.com/Motherboard/A520M-K-V2-rev-10/sp) · AM4 · 198 × 233 · [Retail listing](https://dynaquestpc.com/products/gigabyte-a520m-k-v2-am4-motherboard?variant=47516307489061)
- [Gigabyte B550M K](https://www.gigabyte.com/mn/Motherboard/B550M-K-rev-10/sp) · AM4 · 244 × 244 · [Retail listing](https://dynaquestpc.com/products/gigabyte-b550m-k-ultra-durable-am4-motherboard?variant=52537499484453)
- [ASUS B650M-AYW WiFi](https://www.asus.com/motherboards-components/motherboards/all-series/b650m-ayw-wifi/techspec/) · AM5 · 221 × 244 · [Retail listing](https://dynaquestpc.com/products/asus-b650m-ayw-wifi-ddr5-pcie-5-0-m-2-matx-amd-motherboard?variant=50880136053029)
- [Gigabyte B840M Eagle WiFi6](https://www.gigabyte.com/Motherboard/B840M-EAGLE-WIFI6-rev-10-11/sp) · AM5 · 244 × 244 · [Retail listing](https://dynaquestpc.com/products/gigabyte-b840m-eagle-wifi6-ddr5-am5-motherboard?variant=51970701164837)
- [ASUS Prime B650M-A II](https://www.asus.com/motherboards-components/motherboards/prime/prime-b650m-a-ii/techspec/) · AM5 · 244 × 244 · [Retail listing](https://dynaquestpc.com/products/asus-prime-b650m-a-ii-4-ddr5-am5-motherboard?variant=47122933186853)
- [ASRock H610M-HDV/M.2+ D5](https://www.asrock.com/mb/Intel/H610M-HDVM.2%2B%20D5/) · LGA1700 · 193 × 220 · [Retail listing](https://dynaquestpc.com/products/asrock-h610m-hdv-m-2-d5-lga1700-motherboard?variant=50520715002149)
- [Gigabyte H810M K](https://www.gigabyte.com/uk/Motherboard/H810M-K/sp) · LGA1851 · 185 × 226 · [Retail listing](https://dynaquestpc.com/products/gigabyte-h810m-k-ddr5-intel-ud-motherboard?variant=51768158847269)
