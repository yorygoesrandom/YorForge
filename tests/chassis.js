import { buildFixture } from "./fixture.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import sharp from "sharp";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1520, height: 980 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error")
      errors.push(m.location().url + " " + m.text().slice(0, 500));
  });
  page.setDefaultTimeout(25000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const swap = async (name, index) => {
    await click(name);
    await page
      .locator(".product")
      .nth(index)
      .getByRole("button", { name: "Replace" })
      .click();
  };
  await page.goto("http://localhost:5173/");
  {
    await buildFixture(page, click);
    await click("View my PC in 3D");
  }
  await click("Auto rotate");
  await click("PC Builder");
  await swap("Motherboard", 3);
  await swap("CPU Cooler", 10);
  const images = [];
  for (const i of [0, 2, 3, 4, 5, 8, 9]) {
    if (i) await swap("PC Case", i);
    await click("View my PC in 3D");
    await page.locator("canvas").waitFor();
    await page.getByText("Preparing 3D models…").waitFor({ state: "hidden" });
    if (i === 2) {
      await click("Airflow");
      await click("Show side vents");
      await page.waitForTimeout(1000);
      await sharp(await page.locator(".stage").screenshot())
        .resize(800).toFile("sky-vents.local.png");
      await click("Show interior");
      await page.waitForTimeout(1000);
      await sharp(await page.locator(".stage").screenshot())
        .resize(800).toFile("sky-interior.local.png");
      await click("Airflow");
      await click("Perspective view");
    }
    await page.waitForTimeout(550);
    const img = await page.locator(".stage").screenshot();
    images.push({
      input: await sharp(img)
        .resize(396, 260, { fit: "cover" })
        .png()
        .toBuffer(),
      left: (images.length % 2) * 396,
      top: Math.floor(images.length / 2) * 260,
    });
    if (i === 5) {
      await page.locator("select").selectOption("psus");
      await page.getByText(/rear chamber/).waitFor();
    }
    await click("PC Builder");
  }
  await sharp({
    create: { width: 792, height: 1040, channels: 3, background: "#080d19" },
  })
    .composite(images)
    .png()
    .toFile("chassis.local.png");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
