import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import sharp from "sharp";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  const errors = [];
  page.setDefaultTimeout(60000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && /Shader Error|WebGLProgram/.test(msg.text()))
      errors.push(msg.text());
  });
  const tap = (name) =>
    page.getByRole("button", { name, exact: true }).first().tap();
  async function check(name) {
    await page.evaluate(() => document.fonts.ready);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    );
    await sharp(await page.screenshot())
      .resize(390)
      .toFile(name + ".local.png");
  }
  await page.goto("http://127.0.0.1:5173/");
  await tap("New here? Start with the guide");
  await tap("Help me choose parts");
  await page.getByText("Your first PC").waitFor();
  assert.equal(await page.locator(".auto-options").count(), 0);
  await check("visitor");
  await tap("₱150k");
  await tap("Office & school");
  await tap("Generate builds");
  await tap("Use & review");
  await page.getByRole("heading", { name: "Compatibility" }).waitFor();
  await check("mobileReview");
  await tap("Save to Build Library");
  await page.getByLabel("Library build name").fill("First PC");
  await page.locator(".vault form button").first().tap();
  await page.getByText("Saved as First PC").waitFor();
  await check("mobileSave");
  await tap("Close library");
  await tap("Enter simulator");
  const light = page.getByLabel(/Lightweight 3D/);
  await light.waitFor();
  assert(await light.isChecked());
  const pixels = () =>
    page
      .locator("canvas")
      .first()
      .evaluate((c) => c.width * c.height);
  await page.getByRole("button", { name: "Guided assembly" }).waitFor();
  await page.waitForFunction(
    () => document.querySelector(".stage .y-loading") === null,
  );
  const low = await pixels();
  await light.uncheck();
  await page.waitForFunction((n) => {
    const c = document.querySelector("canvas");
    return c.width * c.height > n;
  }, low);
  const high = await pixels();
  await light.check();
  await page.waitForFunction((n) => {
    const c = document.querySelector("canvas");
    return c.width * c.height === n;
  }, low);
  console.log("Rendered pixels", { low, high });
  await tap("Guided assembly");
  await page.locator(".grab-part").waitFor();
  await page.waitForTimeout(400);
  const a = await page.locator(".grab-part").boundingBox(),
    b = await page.locator(".seat-part").boundingBox();
  assert(
    Math.abs(a.x + a.width / 2 - b.x - b.width / 2) > 80,
    "Mobile targets must be easy to distinguish",
  );
  await check("mobileAssembly");
  await tap("Exit guide");
  await tap("Finish build");
  await page.getByAltText("Your build").waitFor();
  await check("mobileSummary");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
