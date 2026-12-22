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

  await click("Start Building");
  await click("Select");
  await click("Save to Build Library");
  const input = page.getByLabel("Library build name");
  await input.fill("AM5 starter");
  await page.locator(".vault form button").first().click();
  await click("Close library");
  await click("Select");
  await click("Save to Build Library");
  await click("Open");
  await page.getByRole("heading", { name: "Compatibility" }).waitFor();
  assert.equal(await page.locator("header b").innerText(), "0 complete");
  await page.reload();
  await page.getByRole("button", { name: /^My Builds/ }).click();
  const rows = page.locator(".vault-item");
  assert.equal(await rows.count(), 2);
  await click("Complete · 0");
  assert.equal(await rows.count(), 0);
  await click("Drafts · 2");
  assert.equal(await rows.count(), 2);
  await click("All · 2");
  await click("Rename");
  await input.fill("Gaming • RTX 5070");
  await click("Save name");
  await click("Duplicate");
  assert.equal(await rows.count(), 3);
  page.once("dialog", (d) => d.accept());
  await click("Delete");
  await shot("saved");
  await rows.nth(0).getByRole("checkbox").check();
  await rows.nth(1).getByRole("checkbox").check();
  await page.locator(".vault-compare .diff").waitFor();
  await page.locator(".vault").evaluate((el) => (el.scrollTop = 0));
  await shot("library");
  await page.setViewportSize({ width: 320, height: 820 });
  assert(
    await page
      .locator(".vault")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await click("Open");
  await page.getByRole("heading", { name: "Compatibility" }).waitFor();
  assert.equal(await page.locator("header b").innerText(), "0 complete");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
