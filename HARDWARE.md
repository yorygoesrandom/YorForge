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

## Budget cases in the Philippine catalog

Prices and color variants are snapshots. The catalog links to the individual retailer listings. All five additions are black.

- [RAKK Masid](https://rakk.ph/product/rakk-masid-matx-tempered-gaming-case-black/) and [EasyPC](https://easypc.com.ph/products/rakk-masid-matx-tempered-gaming-case-black) disagree on clearances and mounts. Use micro-ATX, 270 mm GPU, 155 mm air cooler, no verified radiator and no assumed bundled fans. Optional 120 mm kits populate the rear and then the roof. Confirm revision before purchase.
- [Tecware Neo M2](https://www.tecware.co/neom2) Steel and Omni share a shell. DynaQuest lists different front fans (two 120 mm vs two 140 mm). Both include a rear 120 mm fan.
- [Timber M Ash](https://www.tecware.co/timber-m) and [Titan M](https://www.tecware.co/titan-m) have three front and one rear 120 mm fan. Only Titan M is configured for 360 mm roof cooling among these additions.

The cutaways are illustrative. The shared cable tray, plugs and fan frames require a minimum modeled width of 210 mm and depth of 380 mm (330 mm with no front fans). Model metadata retains the listed dimensions. Check published part limits before visual clearances.

## CPU packaging and bundled coolers

Each CPU in src/data/cpus.json has three separate fields.

- packageType records the seller's current title (Boxed, Tray, MPK for multipack, or Unspecified). Use the title and variant, since a listing URL can retain an older package name.
- stockCooler describes what buyers can expect from that listing. For a confirmed retail box use the manufacturer's bundle. For other packages require seller evidence. A fan alone does not establish a complete cooling solution.
- boxedCooler is the standard retail reference for comparison only. Never infer tray contents or a price deduction from this field. Keep reviewing listings as packaging changes.

Manufacturer references include [AMD bundled cooling](https://www.amd.com/en/products/processors/ecosystem/cpu-cooler-solutions.html), the [7700](https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7700.html), [8000G guide](https://www.amd.com/content/dam/amd/en/documents/partner-hub/ryzen/amd-ryzen-8000g-quick-reference-guide-competitive.pdf), [5500GT](https://www.amd.com/en/support/downloads/drivers.html/processors/ryzen/ryzen-5000-series/amd-ryzen-5-5500gt.html), [5600GT](https://www.amd.com/en/support/downloads/drivers.html/processors/ryzen/ryzen-5000-series/amd-ryzen-5-5600gt.html), [7600X](https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7600X.html) and [7900X](https://www.amd.com/en/support/downloads/drivers.html/processors/ryzen/ryzen-7000-series/amd-ryzen-9-7900x.html). Prefer model-specific specifications over family tables.

Intel references cover [RM1](https://www.intel.com/content/www/us/en/support/articles/000089190/processors.html), [RM2](https://www.intel.com/content/www/us/en/support/articles/000100172/processors.html), [RH2](https://www.intel.com/content/www/us/en/support/articles/000100171/processors.html) and [unlocked models](https://www.intel.com/content/www/us/en/support/articles/000005940/processors.html).

## Included case fans

The catalog uses the same mountPlan as the 3D assembly, with zero extra fans and no radiator. Counts describe fans shipped with the case, before replacing any with a kit or radiator. A shroud fan sits on the power supply cover. Empty fan mounts do not contribute to the total.

- [Lancool 205M Mesh listing](https://dynaquestpc.com/products/lian-li-lancool-205m-black-mesh-matx-case-2x120mm?variant=54650406600997) names 120 mm in the title. The specifications and manufacturer indicate two front 140 mm fans. Verify the revision.
- [Neo M2 Steel listing](https://dynaquestpc.com/products/tecware-neo-m2-steel-black-mesh-matx-case-with-3x120mm-fans?variant=50579751862565) names three 120 mm fans. Its general description lists 140 mm front fans. The simulation uses the variant title and flags this difference.
- The [6500D Airflow](https://gamersnexus.net/cases/corsair-forgot-how-make-case-6500d-airflow-6500x-review) is sold without fans. Masid has an unconfirmed bundle. Both start without modeled fans, but only the Corsair is labeled as shipping without fans.

## SATA storage

Each drive can be an M.2 NVMe SSD, a 2.5-inch SATA SSD or a 3.5-inch SATA HDD. Auto Builder uses SSDs for the system drive unless the user locks an HDD. Capacity targets do not measure sustained throughput or load times. The existing power estimator uses planning allowances of 5 W per SATA SSD and 12 W per HDD. Spin-up current is not simulated.

The motherboard port count is the total onboard SATA count. Dedicated and shared bay counts apply across the full set of drives. Check lane sharing, cage clearance, SATA data cable and power plug availability manually. The simulator exposes a representative tray for assembly and inspection. Actual cage positions vary by case. SATA cable connections are explained in the guide, not simulated as independent steps. Immersion mode keeps SATA drives external.

- [Lexar NQ100](https://www.lexar.com/global/products/Lexar-NQ100-2-5%E2%80%9D-SATA-III-6Gb-s-SSD/) and [TeamGroup CX2](https://images.teamgroupinc.com/products/ssd/internal/cx2/spec-sheet/cx2-en.pdf)
- [Seagate BarraCuda manual](https://www.seagate.com/files/www-content/product-content/barracuda-fam/barracuda-new/en-us/docs/100817550L.pdf) and [IronWolf data sheet](https://www.seagate.com/content/dam/seagate/en/content-fragments/products/datasheets/ironwolf-12tb/ironwolf-16tb-DS1904-23-2509US-en_US.pdf)
- The retailer snapshot, model and variant link live in src/data/storage.json. HDD model numbers distinguish desktop and NAS drives.

## Several drives per PC

Choose a system drive first. Add more drives in Storage, including repeated models. Change the system drive by moving it to the first position. Removing it promotes the next drive. The storage row counts as one completed category while each device contributes its own price, power estimate, capacity and assembly step. Capacity is raw decimal GB, with 1 TB equal to 1000 GB. RAID, formatting and partitions are outside the estimate.

Existing single-drive IDs are unchanged. Multi-drive IDs keep the ordered list of local catalog IDs separated by a tilde. Links and the library resolve each ID locally. Auto Builder can lock the complete set. With no storage lock it chooses one SSD.

Port and slot limits describe physical connectors. Slot availability may change with CPU lane sharing. The 3D locations are illustrative. M.2 sockets are counted separately from SATA. The fit check allocates dedicated 2.5-inch and 3.5-inch bays first and counts each combination bay only once. Ten drives is the input safety limit. The selected hardware usually supports fewer.

The case profiles use the model references above. Examples include the [3200D](https://www.corsair.com/us/en/explorer/diy-builder/cases/corsair-3200d/) with two dedicated SSD positions and one shared position, and the [Neo M2](https://www.tecware.co/neom2) with two SSD mounts and two combination mounts. Verify accessory brackets and the installed PSU before purchase.

## Intel Arc graphics previews

The four B-series models are simulation-only catalog entries because their Philippine retailer listings were out of stock when checked. Prices are historical snapshots in PHP. The manual Intel Arc filter, explicit search, comparison, saved builds and the Auto Builder Intel Arc option or exact GPU lock can use these records. Ordinary automatic selections, upgrade suggestions and random demos exclude them. Check DataBlitz variants with the online stock audit and verify Netcodex manually. Reconfirm stock, variant and price before removing the preview flag.

- [ASRock B570 Challenger 10GB OC](https://www.asrock.com/Graphics-Card/Intel/Intel%20Arc%20B570%20Challenger%2010GB%20OC/) and [Netcodex listing](https://netcodex.ph/product/asrock-intel-arc-b570-challenger-oc-graphics-card-10gb-gddr6-displayport-2-1-hdmi-b570-cl-10go/).
- [B580 Challenger](https://ecommerce.datablitz.com.ph/products/asrock-intel-arc-b580-challenger-12gb-oc-gddr6-graphics-card), [Intel B580 Limited Edition](https://ecommerce.datablitz.com.ph/products/intel-arc-b580-12gb-gddr6-graphics-card) and [B580 Steel Legend](https://ecommerce.datablitz.com.ph/products/asrock-intel-arc-b580-steel-legend-12gb-oc-gddr6-graphics-card) use DataBlitz images and retailer specifications. The LE uses a conservative 115 mm width and a 39 mm thickness.
- [Intel B-series reference](https://download.intel.com/newsroom/2024/client-computing/Intel-Arc-B580-B570-Media-Deck.pdf) supplies the planning power figures (150 W B570, 190 W B580). Factory overclocks and peak draw vary. Each card uses the specified one or two PCIe 8-pin plugs.
- [Intel platform guidance](https://www.intel.com/content/www/us/en/support/articles/000091128/graphics/intel-arc-discrete-graphics-family.html) covers Resizable BAR, the Ryzen 3000G exclusion and limited Ryzen 8500G PCIe bandwidth. Firmware settings and application support require manual confirmation.
- [Tom's Hardware GPU hierarchy](https://www.tomshardware.com/reviews/gpu-hierarchy%2C4388.html) provides the Ultra raster and ray tracing references for each chip and VRAM combination. These are not measurements of individual board partner variants. Non-gaming tiers are planning estimates.

## Compact systems (025)

- [DeepCool CH170 Digital WH](https://www.deepcool.com/products/Cases/CH170-DIGITAL-WH-M-ITX-Case-with-Screen/2024/18892.shtml) uses a dedicated vertical layout. The GPU envelope is 305 × 138 × 65 mm with SFX and 230 × 138 × 65 mm with ATX. Require a known PSU depth up to 140 mm. The model reserves the shared bracket for one SATA drive, uses bottom intake and rear exhaust positions, and places a 240 mm AIO on the side. Check radiator thickness, tubing and cable bends before purchase. The 3D enclosure is illustrative.
- Gigabyte Mini-ITX board references for socket, memory and storage support include [A520I AC](https://www.gigabyte.com/Motherboard/A520I-AC-rev-1x/sp), [B650I AX](https://download.gigabyte.com/FileList/Manual/mb_manual_b650i-ax_1202_e.pdf) and [Z790I AORUS ULTRA](https://download.gigabyte.com/FileList/Manual/mb_manual_z790i-aorus-ultra_1003_e.pdf).
- SFX units include [FSP SFX Pro](https://www.fsplifestyle.com/PROP195003557/), [Lian Li SP750 V2](https://lian-li.com/product/sp-v2/) and [Corsair SF850](https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/sf750sf850sf1000-platinum-atx-31-everything-you-need-to-know/). Check adapter bracket availability and cable reach when installing in an ATX enclosure. Catalog prices are DynaQuest snapshots.

## Color variants (026)

Photos and PHP prices are snapshots from the linked DynaQuest variants. Use the variant photo for multi-finish listings. Keep pack counts, reverse blades and wattages separate. The 3D models represent the finish and may share geometry.

- [MSI MAG A850GL PCIE5 850Watts · White](https://dynaquestpc.com/products/msi-mag-a850gl-850w-80-gold-pcie-5-0-gen-5-atx-3-0-full-modular-power-supply-white?variant=52634789019941)
- [MSI MAG CoreLiquid A13 240 · Black](https://dynaquestpc.com/products/msi-mag-coreliquid-a13-240-black-liquid-cooler?variant=50228888830245)
- [Gigabyte P550SS 550W ATX 3.0 · Black](https://dynaquestpc.com/products/gigabyte-p550ss-silver-550w-atx-3-0-80-power-supply-gp-p550ss?variant=50158259700005)
- [Thermalright TL-M12Q ARGB ×1 · Black](https://dynaquestpc.com/products/thermalright-tl-m12qw-white-argb-block-splicing-fan?variant=50916273520933)
- [Thermalright TL-M12Q ARGB ×1 · White](https://dynaquestpc.com/products/thermalright-tl-m12qw-white-argb-block-splicing-fan?variant=50916273553701)
- [Thermalright TL-M12R-S Reverse ARGB ×1 · Black](https://dynaquestpc.com/products/thermalright-argb-reverse-fan-tl-m12r-s-black-tl-m12w-s-white?variant=50174642323749)
- [Thermalright TL-M12R-S Reverse ARGB ×1 · White](https://dynaquestpc.com/products/thermalright-argb-reverse-fan-tl-m12r-s-black-tl-m12w-s-white?variant=50174642356517)
- [Thermalright TL-M12-S ARGB ×1 · Black](https://dynaquestpc.com/products/thermalright-black-tl-m12-s-white-tl-m12w-s-argb-fan?variant=49968967221541)
- [Thermalright TL-M12-S ARGB ×1 · White](https://dynaquestpc.com/products/thermalright-black-tl-m12-s-white-tl-m12w-s-argb-fan?variant=49968967254309)

## Auto Builder accessories (027)

Each entry in src/data/desk.json carries a DynaQuest variant URL, local photo and PHP price snapshot. The monitor selection is independent of the performance estimate resolution. Confirm the display input and cable before purchase. For example, the [MSI MAG 275QF E20](https://www.msi.com/Monitor/MAG-275QF-E20/Specification) supports up to 200 Hz, with HDMI limited to 144 Hz at WQHD.

The minimum quote reserves a monitor plus a combo or two separate input devices. An optional headset excludes bundles already containing one. Selected accessories affect the Auto Builder total only. Saved PCs and the simulator retain tower parts.

## Philippine store comparison (028)

The 29 December 2026 snapshot in src/data/retailers.json covers 45 products and 131 offers. The first listing in each group is the exact catalog source. Other rows are manually matched to the same product, including capacity, finish and model suffix. Check the product page and the specific variant in the store's public Shopify product JSON before changing a group. Shopify product .js prices are in centavos. Record PHP pesos and the variant's online availability. Update the date only after checking all rows.

The site uses the bundled snapshot and makes no live retailer requests. Available offers sort first. Equal lowest prices share the badge when at least two retailers have stock. Discounts, delivery, warranty differences and branch inventory may change the final choice. Catalog estimates remain independent so retailer prices never silently change saved builds or recommendations.

## Review retailer updates (029)

The **Retailer price and stock review** workflow runs daily at 07:17 Philippine time once the workflow is on the GitHub default branch and Actions is enabled. It can also be run manually from Actions. It uses read-only repository access. No store credentials or dependency install are needed. The snapshot covers matched retailer offers only. The existing catalog audit in scripts/check-stock.mjs remains separate.

1. Read the run summary. The retailer-review artifact contains review.md and proposal.json. Download the artifact from your own trusted run and extract both files directly into retailer-review.local in the project root. Alternatively run **npm run prices:check** locally with Node 24 to generate both files. A local check replaces the previous proposal.
2. Run **npm run prices:review**. Check the linked listings, especially any stock changes and price movements of at least 20%. Prices are PHP per exact variant before delivery. If anything looks wrong, leave the proposal unapplied, investigate the source listing and rerun the check. Do not edit the proposal to fix upstream data.
3. To accept the whole batch, run the **npm run prices:apply** command printed by the review. Its code identifies the proposal you saw. It is a confirmation step, not proof of who created the file. Only use a trusted proposal. An incomplete result, a changed snapshot or a proposal older than 24 hours requires a fresh check.
4. Inspect **git diff -- src/data/retailers.json**, then run **npm test** and **npm run build**. Applying locally only replaces the comparison snapshot, including the date on a successful no-change review. Commit, push and deployment remain separate decisions.

## Manufacturer status (030)

The reviewed registry in src/data/manufacturer-status.json is independent of retailer stock. The key is the stable catalog ID. For desk accessories use dq- followed by the DynaQuest variant number. Each entry records the exact catalog model, manufacturer status, official source URL and review date. The initial Intel records use the Marketing Status field for the processor model. "Launched" does not promise ongoing production or stock.

Only enter "Discontinued" when the manufacturer confirms discontinuation of that model or exact variant. Check the scope of notices for boxed versus tray parts, regional editions, capacities and colors. A planned end date, an expired warranty, a removed listing or an empty shelf is insufficient. Leave uncertain entries absent for "Unverified". Never remove IDs from the original catalog when retiring products. Update records in a reviewed change and run npm test and npm run build. Retailer review commands do not change this registry.

## Included CPU cooler selection (031)

Use the exact offer's stockCooler field. Only affirmative "Includes" values matching a supported profile on the correct socket generate a zero-cost item. This is a CPU-specific bundle, never a separately purchasable part. Saved links store included- followed by the CPU ID. Substituting a different CPU invalidates the old bundle even if its socket matches.

Air and Any can use included cooling. Included requires a matching CPU. Liquid AIO and aftermarket locks exclude bundles. Keep the cooler mounted as a separate assembly step. The stock-setting assumption does not cover overclocking, increased power limits, acoustic targets or sustained turbo performance. Confirm tray bundles with the seller.

The 3D heatsinks are representative. The clearance checks use planning envelopes of 55 mm for Wraith Stealth and 100 mm for Wraith Prism, and Intel's 47 mm maximum for RM2. Fan power is estimated at 5 W. Cooler photos are from [AMD cooling solutions](https://www.amd.com/en/products/processors/ecosystem/cpu-cooler-solutions.html) and [Intel Laminar RM2 specifications](https://www.intel.com/content/www/us/en/support/articles/000100172/processors.html).

## Factory case fans (032)

The factory-only option costs PHP 0. It requires at least two confirmed outside intakes and one exhaust from the case after radiator placement. Shroud circulation and radiator fans do not count toward the minimum. This is a layout check for general use. Verify load temperatures, obstructions, noise and header capacity. The power estimate reserves 5 W per original fan even when a radiator replaces a roof pair.

Factory choices are tied to the case ID. Their kit count is zero so the 3D layout retains the original mounts. Guided and free assembly skip the extra fan step. Saved links resolve the factory choice independently of paid fan kits.

## Multiple memory kits (033)

A RAM selection retains up to four ordered catalog kit IDs, including duplicates. Slot use counts modules, and capacity sums each kit separately. The processor-family planning limits in src/memory.ts and the board limit both apply. AM4 uses DDR4, AM5 and LGA1851 use DDR5, and LGA1700 depends on the motherboard. Treat capacity as a planning check. Confirm the exact CPU revision, BIOS, memory support list and validated module arrangement before purchase. Separate kits may need reduced speeds even with identical part numbers.

Reference examples include the [Ryzen 7 7700](https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7700.html), [Ryzen 7 8700G](https://www.amd.com/en/products/processors/desktops/ryzen/8000-series/amd-ryzen-7-8700g.html), [Ryzen 7 9700X](https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9700X.html) and [Core Ultra 9 285K](https://www.intel.com/content/www/us/en/products/sku/241060/intel-core-ultra-9-processor-285k-36m-cache-up-to-5-70-ghz/specifications.html).

## Mixed SSD and HDD storage (034)

The storage picker counts M.2 and SATA solid-state drives together for SSD capacity. Each SATA drive uses a motherboard port and a compatible case bay. The remaining maximum for each SATA type assumes it gets priority for all unused shared bays and ports. Recalculate after every addition. These estimates do not verify PSU cable availability or motherboard-specific lane sharing.

## Manual budget suggestions (036)

When a positive manual budget is set, the picker shows up to three distinct models in the chosen category. The shortlist follows search and filters. Preview checks include the current part being replaced or the specific memory kit or drive slot. Existing selections, confirmed discontinued products, historical previews and tracked products with no available offers are excluded. Among candidates with no compatibility errors and a projected total at or under the limit, fewer warnings come first, then lower total cost.

The remaining amount uses catalog prices. It covers parts already selected plus the proposed choice. It does not reserve money for missing parts or guarantee completion at that budget.
