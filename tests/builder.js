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
  await click("Start Building");
  const terms = page.locator(".part-terms");
  await terms.locator("summary").click();
  assert(await terms.getByText(/Socket is the connector/).isVisible());
  await terms.locator("summary").click();
  assert.equal(await page.locator(".next-part").innerText(), "Next · CPU");
  await page.locator(".next-part").click();
  await page.waitForSelector("#part-search:focus");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByLabel("Sort products").selectOption("Price ↑");
  assert.equal(
    await page.locator(".pick-action b").first().innerText(),
    "₱3,475",
  );
  for (const width of [1440, 1024, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      String(width),
    );
    await sharp(await page.screenshot())
      .resize(Math.min(width, 900))
      .toFile("parts" + width + ".local.png");
  }
  const checks = page.locator(".compare-check input");
  await checks.nth(0).check();
  await checks.nth(4).check();
  await click("Compare");
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
  const filter = dialog.getByLabel(/Differences only/);
  await filter.check();
  assert((await dialog.locator(".duo-line.changed").count()) > 0);
  assert.equal(await dialog.locator(".duo-line:not(.changed)").count(), 0);

  await page.setViewportSize({ width: 1440, height: 960 });
  await shot("compare");
  await filter.uncheck();
  await page.setViewportSize({ width: 320, height: 900 });
  await dialog
    .getByRole("button", { name: "Select", exact: true })
    .first()
    .click();
  assert.equal(await page.locator("header b").innerText(), "0 complete");
  await page.getByRole("heading", { name: /Select GPU/ }).waitFor();
  assert.match(await page.locator(".mobile-build").innerText(), /Next · Motherboard/);
  await page.locator(".mobile-build").click();
  await page.getByRole("heading", { name: "Compatibility" }).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
