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
  page.setDefaultTimeout(40000);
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

  await buildFixture(page, click);
  await click("View my PC in 3D");
  await click("Finish build");
  await page.getByLabel("Build name").fill("Midnight Forge");
  assert.equal(await page.locator(".recap-item").count(), 9);
  await page.getByLabel("Sort by").selectOption("Price");
  const initial = await page.locator(".recap-price").innerText();
  await page.getByAltText("Your build").waitFor();
  await shot("recap");
  const pending = page.waitForEvent("download");
  await click("Download PDF");
  const d = await pending;
  assert.equal(d.suggestedFilename(), "YorForge-Midnight-Forge.pdf");
  await d.saveAs("pdf-preview.local/YorForge-Midnight-Forge.pdf");
  const bytes = await (
    await import("node:fs/promises")
  ).readFile(await d.path());
  assert(bytes.toString("latin1").includes("/Image"));
  assert(bytes.toString("latin1").includes("GPU benchmark reference"));
  console.log("PDF bytes", bytes.length);

  assert(bytes.toString("latin1").includes("Midnight Forge"));
  assert(bytes.toString("latin1").includes("SIMULATOR VIEW"));
  assert.equal(
    (bytes.toString("latin1").match(/\/Subtype \/Link/g) || []).length,
    10,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "recap-mobile.local.png" });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Edit GPU");
  await click("Replace");
  await click("Check compatibility");
  await click("Build summary");
  await page.locator(".case-photo").waitFor();
  assert.notEqual(await page.locator(".recap-price").innerText(), initial);
  assert.equal(
    await page.getByLabel("Build name").inputValue(),
    "Midnight Forge",
  );
  const fallback = page.waitForEvent("download");
  await click("Download PDF");
  const casePdf = await fallback;
  await casePdf.saveAs("pdf-preview.local/case-only.pdf");
  assert(
    (await (await import("node:fs/promises")).readFile(await casePdf.path()))
      .toString("latin1")
      .includes("CASE PHOTO"),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
