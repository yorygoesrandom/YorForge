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
  for (let i = 0; i < 9; i++) await click("Select");
  await click("GPU");
  await page.getByRole("button", { name: "Replace" }).last().click();
  await click("Check compatibility");
  assert(
    await page.getByRole("button", { name: "Enter simulator" }).isDisabled(),
  );

  await shot("report");
  await page.locator(".fit-swap").first().click();
  await click("Undo swap");
  assert(
    await page.getByRole("button", { name: "Enter simulator" }).isDisabled(),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
