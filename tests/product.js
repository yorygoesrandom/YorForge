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
  await shot("home");
  await click("Start Building");
  await page.locator(".photo>button").first().click();
  await click("Close");
  await click("Select");

  await page.locator(".photo>button").first().click();
  const panel = page.getByRole("dialog", { name: "Product details" });
  await panel.getByRole("button", { name: "White" }).click();
  await panel
    .getByText(/59,730/)
    .first()
    .waitFor();
  await shot("product");
  await click("Zoom in");
  await click("Zoom out");
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await click("Select · White");
  await page.locator(".build-link").click();
  await click("Review current PC");
  await page
    .getByText(/VENTUS.*White/i)
    .first()
    .waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
