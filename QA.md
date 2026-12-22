# YorForge release checks

## Phase 8 and 9 verification

- Production build passed. All 64 automated checks passed, including part link validation, history, archived PSU handling, measured component dimensions and fan direction.
- With the dev server running, use `node tests/workshop.js` for the tour, favorites, recovery, undo, redo, link replacement and upgrade flow. The script checks horizontal overflow at 320, 390 and 1440 pixels.
- DynaQuest feed audit covered 255 variant IDs including two archived PSU listings. Manufacturer comparisons were selective. See [hardware references](HARDWARE.md) for measurement limits.

## Earlier results

- 57 automated checks passed. Production build passed without the Vite chunk-size warning. The largest 3D file was 376 kB minified. This measures one file, not the total simulator download.
- After splitting the 3D code, the visitor and studio scripts passed against the local production preview. Verify cache headers on Vercel after deployment.
- 17 browser scripts passed across the audit, including reruns after fixes. They cover home, navigation, beginner, builder, product, report, library, browser, studio, drag, summary, auto, assembly, lab, chassis, Yory and visitor flows. The final targeted reruns covered visitor, drag and beginner.
- At 390 by 844 CSS pixels and device scale 2, the simulator rendered 134,415 pixels in Lightweight 3D and 419,874 at normal quality. The automated touch workflow confirmed that switching back and forth restored the expected canvas size.
- 245 catalog records were checked locally. Manufacturer comparisons were targeted spot checks. The audit changed the MSI cooler socket list and the three ID-Cooling V2 heights, corrected both ARGB socket lists and regenerated the 3D models.
- Still unmeasured are physical-device frame rates, real touch ergonomics, unassisted visitor comprehension and availability at retailers.

## Reproducing the checks

Run `npm test` and `npm run build`. Run `npm run dev -- --host 127.0.0.1 --strictPort` on port 5173 for browser checks. With that server running, use `node tests/visitor.js` to exercise a first visit with a touch viewport. Test data lives in an isolated Chrome context.

The browser scripts use Playwright with Chrome and SwiftShader. The pixel measurement compares the backing canvas in the same viewport with Lightweight 3D on and off. It cannot establish hardware FPS or battery savings. Test a physical laptop and phone before making those claims.

## Compatibility coverage

The catalog tests check all local entries for identifying data, positive prices, photo paths, listing URL format and power values. The model tests parse referenced GLBs. The pairwise tests use the listed dimensions, socket lists and power limits as inputs. They catch mismatches in the checker, while the manufacturer checks below address the inputs themselves.

| Pair | Combinations |
| --- | ---: |
| Case and graphics card | 290 |
| Case and cooler | 220 |
| CPU and motherboard | 588 |
| RAM and motherboard | 504 |
| CPU and cooler | 924 |
| Graphics card and power supply | 870 |

### Manufacturer spot checks

- [MSI MAG CoreLiquid A13 240](https://www.msi.com/Liquid-Cooling/MAG-CORELIQUID-A13-240/Specification) supports both AMD AM4 and AM5.
- The ID-Cooling SE-214-XT V2 [black](https://www.idcooling.com/product/detail?id=561&name=SE-214-XT+V2+BLACK), [ARGB](https://www.idcooling.com/product/detail?id=559&name=SE-214-XT+V2+ARGB) and [white ARGB](https://idcooling.com/product/detail?id=589&name=SE-214-XT+V2+ARGB+WHITE) versions are 152 mm tall. The relevant listed mounts include AM4, AM5, LGA1700 and LGA1851.
- Graphics card length and CPU cooler height in millimeters were checked for [MSI Velox](https://us.msi.com/PC-Case/MPG-VELOX-100R/Specification), [Gungnir](https://www.msi.com/PC-Case/MPG-GUNGNIR-300R-AIRFLOW/Specification), [Forge](https://www.msi.com/PC-Case/MAG-FORGE-120A-AIRFLOW/Specification), [Montech Sky Two](https://www.montechpc.com/sky-two), [Lian Li 205M Mesh](https://lian-li.com/product/lancool-205/), [Corsair 6500D](https://www.corsair.com/us/en/p/pc-cases/cc-9011260-ww/6500d-airflow-mid-tower-dual-chamber-pc-case-white-cc-9011260-ww) and [Corsair 3200D](https://www.corsair.com/eu/en/p/pc-cases/cc-9011334-ww/3200d-rs-mid-tower-pc-case-cc-9011334-ww). Keep 375 mm for the 3200D with front fans installed.
- The [Gigabyte RX 9070 XT Gaming OC](https://www.gigabyte.com/us/Graphics-Card/GV-R9070XTGAMING-OC-16GD/sp) dimensions and [MSI PRO B760M-P](https://www.msi.com/Motherboard/pro-b760m-p/Specification) memory limits agree with the listed data.

Prices and stock are snapshots. Local listing checks do not establish live availability or verify every product specification. Manual fit and firmware checks still apply.

## First-time visitor study

Ask a first-time visitor to build a school PC within a budget, explain the number in My Builds, save the PC, install a part, and reopen the PC after a refresh. Observe without coaching. Record where they hesitate, whether they can distinguish a draft from a complete PC, and whether they understand that a saved build stays in this browser. This is a test plan for real visitors, separate from automated UI checks.
