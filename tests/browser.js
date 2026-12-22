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
  await click("Check compatibility");
  await page.getByRole("heading", { name: "Compatibility" }).waitFor();
  await click("Edit parts");
  await shot("catalog");
  await click("Remove CPU");
  assert.equal(await page.locator("header b").innerText(), "0 complete");
  for (let i = 0; i < 9; i++) await click("Select");
  await click("GPU");
  await page.getByRole("button", { name: "Replace" }).last().click();
  await click("Check compatibility");
  assert(
    await page.getByRole("button", { name: "Enter simulator" }).isDisabled(),
  );
  await click("Edit parts");
  await page.getByLabel("Finish").selectOption("White");
  await page.getByRole("searchbox").fill("5070 ventus");
  await click("Replace");
  await click("Check compatibility");
  await click("Enter simulator");
  await page.waitForSelector("canvas");
  await shot("tower");
  await click("Auto rotate");
  await page.locator("select").selectOption("gpus");
  await page.getByRole("heading", { name: /5070.*White/ }).waitFor();
  await shot("gpu");
  await click("Power on");
  await click("Power off");
  const controls = page.locator(".studio-fold summary").filter({ hasText: "Fan speed" });
  await controls.click();
  assert.equal(await page.getByRole("button", { name: "Purple" }).isVisible(), false);
  await controls.click();
  await click("Purple");
  await page.locator("input[type=range]").press("ArrowRight");
  assert(await page.getByText("Fan speed · 51%").isVisible());
  await page.locator("select").selectOption("cpus");
  await click("Zoom in");
  await shot("focus");
  await click("Reset camera");
  await click("Finish build");
  const pending = page.waitForEvent("download");
  await click("Download PDF");
  const d = await pending;
  const bytes = await (
    await import("node:fs/promises")
  ).readFile(await d.path());
  assert(bytes.toString("latin1").includes("/Image"));
  assert(bytes.toString("latin1").includes("GPU benchmark reference"));
  console.log("PDF bytes", bytes.length);
  await click("Reset Build");
  await click("Keep build");
  await click("Reset Build");
  await page.getByRole("dialog").getByText("Reset build", {exact:true}).click();
  await page.waitForSelector("h1");
  assert.equal(await page.locator("header b").innerText(), "0 complete");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  await click("View 3D Demo");
  await page.waitForSelector("canvas");
  await shot("demo");
  await page.setViewportSize({ width: 1600, height: 1050 });
  await click("Auto rotate");
  await click("Reset camera");
  await page.waitForTimeout(550);
  await page.locator(".stage").screenshot({ path: "showroom.local.png" });
  await click("Auto rotate");
  await click("Use demo build");
  assert.equal(await page.locator("header b").innerText(), "1 complete");
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [category, index] of [
    ["CPU", 1],
    ["Motherboard", 4],
    ["RAM", 11],
    ["PC Case", 1],
    ["GPU", 3],
    ["Power Supply", 4],
    ["CPU Cooler", 8],
    ["Case Fans", 1],
  ]) {
    await click(category);
    if (
      await page
        .locator(".product")
        .nth(index)
        .getByText("Selected", { exact: true })
        .count()
    )
      continue;
    await page
      .locator(".product")
      .nth(index)
      .getByRole("button", { name: "Replace" })
      .click();
  }
  await click("View my PC in 3D");
  await page.waitForSelector("canvas");
  await page.locator("select").selectOption("gpus");
  await page.getByRole("heading", { name: /5060.*White/ }).waitFor();
  await shot("intel");
  await page.locator("select").selectOption("cpus");
  await page.getByRole("heading", { name: /12400F/ }).waitFor();
  await click("PC Builder");
  await click("CPU Cooler");
  await click("Liquid AIO");
  assert.equal(await page.locator(".product").count(), 12);
  await page.getByLabel("Finish").selectOption("White");
  await page.getByRole("searchbox").fill("FX360 LCD");
  await shot("liquidPicker");
  await click("Replace");
  await click("View my PC in 3D");
  await page.waitForSelector("canvas");
  await click("Auto rotate");
  await click("Blue");
  await click("Reset camera");
  await shot("liquid");
  await page.locator("select").selectOption("coolers");
  await shot("radiator");
  await page.getByRole("heading", { name: /FX360 LCD ARGB.*White/ }).waitFor();
  await click("PC Builder");
  await click("PC Case");
  await page.getByRole("searchbox").fill("Forge 120A");
  await click("Replace");
  assert.equal(await page.locator(".build-list .has-conflict").count(), 2);
  await click("Check compatibility");
  await page.getByText(/cannot mount a 360 mm/).waitFor();
  await click("Edit parts");
  await click("CPU Cooler");
  await click("Liquid AIO");
  await page.getByLabel("Only show compatible choices").check();
  assert.equal(
    await page.locator(".product").filter({ hasText: "360 mm" }).count(),
    0,
  );
  await click("Replace");
  await click("View my PC in 3D");
  await page.waitForSelector("canvas");
  await shot("liquid240");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
