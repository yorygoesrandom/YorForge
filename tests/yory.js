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

  await click("Start Building");
  await page.locator(".y-tip").first().waitFor();
  await click("Select");
  await page.locator(".y-notice").waitFor();
  await shot("yoryPicker");
  await click("Review my build");
  await page.locator(".fit-report .y-tip").waitFor();
  let release;
  const hold = new Promise((resolve) => (release = resolve));
  await page.route("**/*.glb", async (route) => {
    await hold;
    await route.continue();
  });
  await click("3D Simulator");
  await page.locator(".stage .y-loading").waitFor();
  await shot("yoryLoading");
  release();
  await click("Guided assembly");
  await page.locator(".console .y-tip").waitFor();
  await shot("yoryAssembly");
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.locator(".console .y-tip").scrollIntoViewIfNeeded();
  await shot("yoryMobile");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
