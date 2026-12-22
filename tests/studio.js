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
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /Shader Error|VALIDATE_STATUS|WebGLProgram/.test(m.text())
    )
      errors.push(m.text());
  });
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

  await click("3D Simulator");
  await page.getByRole("button", { name: "Guided assembly" }).waitFor();
  await shot("realism");
  await click("Interior view");
  await shot("studio");
  await click("Hide settings");
  await click("Fullscreen");
  await page.locator(".immersive").waitFor();
  await click("Rear view");
  await shot("rear");
  await click("Front view");
  const rect = await page.locator("canvas").boundingBox();
  await page.mouse.move(rect.x + 150, rect.y + 200);
  await page.mouse.down();
  await page.mouse.move(rect.x + 230, rect.y + 200, { steps: 5 });
  await page.mouse.up();
  assert.equal(
    await page.getByLabel("Front view").getAttribute("aria-pressed"),
    "false",
  );
  await click("Exit fullscreen");
  await click("Show settings");
  await page.locator("select").selectOption("cpus");
  await page.getByText(/Cooler hidden for inspection/).waitFor();
  await click("Reset camera");
  await click("Top view");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("studioMobile");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Fullscreen");
  await click("Hide settings");
  await click("Exit fullscreen");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
