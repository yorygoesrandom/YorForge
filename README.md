# YorForge

Build. Create. Experience.

A browser-only PC configurator and WebGL 2 simulator. The home illustration is promotional artwork. The simulator assembles separate procedural meshes using the current catalog choices.

## Testing and graphics quality

See [QA.md](QA.md) for compatibility coverage and browser checks. Lightweight 3D reduces render resolution and disables shadow maps. It starts enabled on devices reporting a coarse pointer or four or fewer logical processors. Toggle it in the simulator controls. The choice lasts for the current app session.

## Local development

Use Node.js 24 and npm. Run `npm ci` followed by `npm run dev`. Open the address printed by Vite. No credentials or environment variables are necessary.

- **View 3D Demo** opens a working sample only when there are no selections. The 3D navigation uses the current build and shows the compatibility report if it is incomplete or incompatible. **Use demo build** copies those parts into the builder after confirming any replacement.
- **Start Building** starts manual selection. Picking the first item in each category makes a compatible build. The ROG Astral RTX 5090 exceeds the MSI MAG Forge 120A clearance. Select a larger case and check the PSU recommendation.
- **My Build** opens the report from any page. Errors and missing parts block simulation. A PSU with positive but insufficient reserve triggers a warning.
- **Finish build** captures the current view, including highlights. Choose Full assembly and reset the camera first for a clean shot. The summary accepts a build name and exports locally.
- The builder keeps the latest draft and favorites in this browser when storage is available. Reset Build clears the current draft. Undo and Redo cover the last 40 part changes until refresh. Save separate builds in the library.
- Use Quick tour for help, or Share parts for a link containing only catalog IDs. Opening a link asks before replacing a draft. Find compatible upgrades compares GPU and memory replacements against a budget on the compatibility report.

## Budget builds

Choose a CPU marked Integrated graphics and use Keep integrated graphics to skip the graphics card. The simulator omits the card and its cable. Use the motherboard video output. Verify BIOS support before ordering, especially for Ryzen 3000G on the Prime A520M-K.

Auto Builder compares up to ten distinct tower configurations. Its workload scores use reference GPU performance, CPU characteristics, memory and storage goals, power and price. The bottleneck check is a screening rule. It cannot measure real game performance. Optional desk bundles include a monitor and a keyboard/mouse set in the budget. Accessories stay on the shopping comparison page.

## Verification

- `npm test` runs the rules tests.
- `npm run build` checks TypeScript and builds dist. `npm run preview` serves it locally.
- With Chrome installed and the dev server on localhost port 5173, run `node tests/browser.js`. It uses Playwright Core with headless Chrome, checks the build flow and PDF, and writes ignored screenshots for visual inspection.

## GitHub and Vercel

Commit the source and lockfile to a GitHub repository. In Vercel import that repository using the Vite preset, Node 24, build command `npm run build`, and output directory `dist`. The app uses state navigation and requires no server routes. Git integration runs deployments on subsequent pushes.

## Model and catalog assumptions


The December 22, 2026 DynaQuest PC snapshot has 259 selectable variants across nine categories, with local product photos and PHP prices. Two PSU records and a white Thermalright fan kit remain for restoring builds. The RM650e was out of stock and the CX550 listing was missing. Neither status confirms a manufacturer discontinuation. This snapshot covers one Philippine retailer.

Run `node scripts/check-stock.mjs` with Node 24 and network access to audit the current public product feed. The command reports missing or unavailable variants, changed links and PHP price changes. It leaves the local catalog intact. Review changes before updating the JSON files. Use the manufacturer’s end-of-life notices to distinguish discontinued products from temporary stock shortages. Keep distinct IDs, photos and colors for separately sold finishes. When adding a market, record the source and use an independent ID prefix. The app makes no retailer calls in the browser.

Product photo URLs are in public/products/credits.json. Product names and media belong to their respective owners. Check usage permissions before public distribution. Some images are manufacturer renders or include packaging.

## Simulation limits

Compatibility is a first-pass check for the listed socket and processor series, memory generation, capacity and slots, board format, cooler and card clearance, and power. Confirm the exact CPU support list, firmware, RAM profiles, cooler brackets and cooling capacity, PCIe slot thickness, cables and PSU connectors before purchasing. Fan kits replace stock positions first. The renderer retains remaining modeled case fans. The load estimate covers the chosen kit and does not separately itemize factory fans. The same color can appear different under RGB lighting.

Watts are estimated planning allowances for the selected components. The PSU contributes capacity only. Recommendations use the larger of the GPU target and estimated load with 25% reserve. The app conservatively requires the GPU target even where the vendor calls it a recommendation. Drives are M.2 NVMe and the configurator assumes one available socket.

src/three/Tower.tsx combines local GLBs and interactive geometry by category. Details.tsx uses dedicated front views and normalized UV coordinates for models with matching reference views. Other models use procedural detail and brand marks. Inspection hides the cooler for the CPU and rotates the GPU to expose the fans. These are illustrative models, not CAD replicas. The WebGL 2 scene loads on demand. Without WebGL, the PDF can still be exported without a screenshot.

## Cooling and display

CPU Cooler has 10 air and 12 closed-loop liquid choices. Select Air or Liquid AIO to filter. The case fit checks cover tower height for air, the nominal top radiator size for AIOs, and CPU sockets for both. Only top mounts are modeled. The Forge 120A and Lancool 205M Mesh accept the 240 mm option. The other eight cases accept both 240 and 360 mm options. Confirm radiator thickness, memory and VRM clearance, fan headers and cable routing before purchase. Cooling capacity and temperatures are not simulated.

Inspect CPU Cooler to see the radiator from below. LCDs show the simulator name and radiator class. Reset camera restores the initial view. The circular display and PC rotate as one assembly. The RGB controls change the installed hardware independently of the stage lighting.

## 3D model development

Run `npm run models` with Node 24 to rebuild the case and part meshes in public/models, the model index in src/three/models.json and the logo paths in src/three/marks.json. The checked-in files work without running the generator. The catalog model ID selects a file. Model geometry is shared across products with matching dimensions and finishes. The current index references 74 shared binary glTF files covering all nine hardware categories. Use `npm test` to parse every referenced GLB and validate its bounds.

These are custom approximations based on photos and product dimensions. Each unit in the simulator represents approximately 100 mm. Small internal details and component offsets are illustrative. The case height scales the assembly, including some components. The model is unsuitable for measuring physical clearance. Cooler pumps, cable routing, glass, fans, glow, labels and moving parts are layered in the scene. Studio.tsx creates a local reflection environment. No third-party asset requests are needed at runtime.

Available manufacturer marks come from [Simple Icons](https://simpleicons.org/), with individual source links in marks.json. Other labels use text. Brand marks belong to their respective owners. Confirm permissions before publishing.

The chassis references cover [MSI Velox](https://www.msi.com/PC-Case/MPG-VELOX-100R/Specification), [Montech Sky Two](https://www.montechpc.com/sky-two), [MSI Gungnir](https://www.msi.com/PC-Case/MPG-GUNGNIR-300R-AIRFLOW/Specification), [MSI Forge](https://download-2.msi.com/archive/mnu_exe/case/MAGFORGE320R321R120A121AAIRFLOW_EN.pdf#page=3), [Corsair 6500D](https://www.corsair.com/uk/en/explorer/diy-builder/cases/corsair-6500-series/), [Corsair 3200D](https://www.corsair.com/us/en/explorer/diy-builder/cases/corsair-3200d/) and [Lian Li Lancool](https://lian-li.com/product/lancool-205/).

Run `node tests/chassis.js` with Chrome and the local Vite server running. It renders all seven case families and inspects the PSU in the dual chamber case. It writes a local contact sheet. The empty-build demo uses a 360 mm AIO, a triple-fan RTX 5070 Ti and an MSI Velox case. Configured builds keep their own selections.

## Hands-on assembly

Open Guided assembly in the simulator. Drag the component itself or its blue marker with a mouse or one finger. Release at the green target. A missed drop returns the part to its starting point. Drag empty space to orbit. Use Reset camera if the mount is outside the view.

Follow the on-screen prompts to operate the lever, clips, screwdriver and thermal paste. Auto install handles the active step without dragging. The final wiring exercise covers the motherboard and GPU leads. Complete assembly also allows skipping the wiring exercise. In Free assembly, choose an available part from the list. The board must precede socketed parts, and the CPU must precede its cooler. Fan kits and cooling systems move as groups. Position and airflow settings apply to the selected fan kit. The simulator illustrates mounting and does not check collisions along the entire drag path.
