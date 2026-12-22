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
  page.setDefaultTimeout(15000);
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
  await page.goto("http://localhost:5173/");
  await page.waitForSelector("h1");

  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 1161, 1101, 1021, 941, 881, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      String(width),
    );
    if ([1440, 390, 881].includes(width))
      await sharp(await page.screenshot())
        .resize(Math.min(width, 860))
        .toFile("nav" + width + ".local.png");
  }
  assert.equal(await page.locator(".art .credit").count(), 0);
  await click("How It Works");
  await click("Next step");
  await page.getByText("Position the power supply").waitFor();
  await click("Back");
  await page.getByText("Example part").waitFor();
  await click("GPU");
  await page.locator(".guide-foot").getByText("Review my build").waitFor();
  await page.locator(".help-shortcut[aria-current]").waitFor();
  await click("Home");
  await click("PC Builder");
  await click("Select");
  await click("Auto Builder");
  await page.getByLabel("Maximum budget").waitFor();
  await page.locator(".build-link").click();
  await click("Review current PC");
  await page.locator(".build-link[aria-current]").waitFor();
  await click("PC Builder");
  assert.equal(await page.locator("header b").innerText(), "0 complete");
  await page.setViewportSize({ width: 1440, height: 900 });
  await click("How It Works");
  await page
    .locator("nav .active")
    .filter({ hasText: "How It Works" })
    .waitFor();
  await page.locator(".guide-steps button").nth(3).click();
  await page.getByText("Your selection", { exact: true }).waitFor();
  await shot("guide");
  await click("Home");
  await page.locator("nav .active").filter({ hasText: "Home" }).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
