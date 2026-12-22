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
  await page.goto("http://localhost:5173/");
  await page.waitForSelector("h1");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await click("New here? Start with the guide");
  await shot("startGuide");
  await click("Help me choose parts");
  await page.getByLabel("Maximum budget").waitFor();
  await click("PC Builder");
  for (let i = 0; i < 9; i++) {
    assert.equal(await page.locator("header b").innerText(), "0 complete");
    await click("Select");
  }
  const count = async (n) =>
    assert.equal(await page.locator("header b").innerText(), n + " complete");
  await count(1);
  await click("Save to Build Library");
  const modal = page.locator(".vault");
  await page.getByLabel("Library build name").fill("First gaming PC");
  await modal.getByRole("button", { name: "Save to Build Library" }).click();
  await count(1);
  await shot("firstLibrary");
  await click("Duplicate");
  await count(1);
  await click("Close library");
  await click("GPU");
  await page
    .getByRole("button", { name: "Replace", exact: true })
    .first()
    .click();
  await count(2);
  await click("Save to Build Library");
  await page.getByLabel("Library build name").fill("Second PC");
  await modal.getByRole("button", { name: "Save to Build Library" }).click();
  await page.reload();
  await page.waitForSelector("h1");
  await count(2);
  await page.locator(".build-link").click();
  await click("Open");
  await count(2);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
