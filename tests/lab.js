import { buildFixture } from "./fixture.js";
import { chromium } from "playwright-core";
import sharp from "sharp";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e);
    console.log(e.message);
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const shot = async (name) => {
    await page.waitForTimeout(900);
    await sharp(await page.screenshot())
      .resize(800)
      .toFile(name + ".local.png");
  };
  await page.goto("http://127.0.0.1:5173/");
  await page.waitForSelector("h1");

  await page.emulateMedia({ reducedMotion: "reduce" });
  {
    await buildFixture(page, click);
    await click("View my PC in 3D");
  }
  await click("Guided assembly");
  await click("Exit guide");
  await click("Auto rotate");
  for (const mode of ["Custom loop", "Immersion"]) {
    await click(mode);
    await click("Show flow markers");
    await click("Hide flow markers");
    const tank = mode === "Immersion";
    if (tank) {
      await shot("single");
      await click("Two-phase");
    } else {
      await shot("hard");
      await click("Soft tubing");
      await click("Flat reservoir");
      await click("CPU + GPU");
      await click("Opaque");
    }
    await shot(mode);
    await click("Guided assembly");
    for (let i = 0; i < (tank ? 5 : 8); i++)
      await page.getByRole("button", { name: /^Auto install / }).click();
    await click("Complete assembly");
    console.log(mode, "passed");
  }
  await click("Original");
  await click("PC Builder");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
