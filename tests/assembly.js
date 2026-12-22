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
  await page.goto("http://127.0.0.1:5173/");
  await page.waitForSelector("h1");

  for (const liquid of [true, false]) {
    if (liquid) {
      await buildFixture(page, click);
      await click("View my PC in 3D");
    } else {
      await click("Reset Build");
      await page.getByRole("dialog").getByText("Reset build", {exact:true}).click();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await click("Start Building");
      for (let i = 0; i < 9; i++) await click("Select");
      await click("View my PC in 3D");
    }
    await page.getByRole("button", { name: "Guided assembly" }).waitFor();
    await click("Case");
    await click("Quiet");
    await click("Blue");
    await click("CPU");
    await click("Boost");
    if (liquid) {
      await click("Red");
      await click("Pulse");
      await click("75%");
    } else await page.getByText("No adjustable RGB on this model.").waitFor();
    await click("Case");
    assert.equal(await page.getByRole("slider").inputValue(), "30");
    await click("Airflow");
    await page.getByText(/Illustrative paths/).waitFor();
    await shot("cooling-" + liquid);
    await click("Power on");
    await page.getByText(/Airflow paused/).waitFor();
    await click("Power off");
    await click("Guided assembly");
    const install = () =>
      page.getByRole("button", { name: /^Auto install / }).click();
    await click("Sound off");
    await page.getByRole("button", { name: "Sound on", exact: true }).waitFor();
    await install();
    await click("Undo step");
    for (let i = 0; i < 8; i++) {
      if (i === 6)
        await page
          .getByText(liquid ? /Align the pump/ : /Center the heatsink/)
          .waitFor();
      await install();
      if (i === 1 && liquid) {
        await page.waitForTimeout(520);
        await shot("driver");
      }
      if (i === 3 && liquid) await shot("assembly");
    }
    await click("Sound on");
    await click("Complete assembly");
    await click("Guided assembly");
    await click("Exit guide");
    await click("CPU");
    assert.equal(await page.getByRole("slider").inputValue(), "90");
    await click("Sync all zones");
    assert.equal(await page.getByRole("slider").inputValue(), "50");
    console.log("Guide passed", liquid ? "liquid" : "air");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
