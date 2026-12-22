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

  await page.locator(".art img:first-child").evaluate((img) => img.decode());
  assert.equal(await page.locator(".art .credit").count(), 0);
  await page.locator("footer .credit").getByText("Yory").waitFor();
  assert.equal(await page.locator(".workshop button").count(), 0);
  assert(
    await page
      .locator(".workshop")
      .evaluate((el) =>
        el
          .getAnimations({ subtree: true })
          .every(
            (a) =>
              a.playState === "running" &&
              a.effect.getTiming().iterations === Infinity,
          ),
      ),
  );
  const grip = page.locator(".grip");
  const positions = [];
  for (const time of [0, 1850, 2050, 4230]) {
    await page.locator(".workshop").evaluate((el, time) => {
      for (const a of el.getAnimations({ subtree: true })) {
        a.currentTime = time;
        a.pause();
      }
    }, time);
    if (time === 2050)
      assert.equal(
        await page
          .locator(".blink")
          .evaluate((el) => getComputedStyle(el).opacity),
        "1",
      );
    positions.push(await grip.evaluate((el) => getComputedStyle(el).transform));
    await page
      .locator(".workshop")
      .screenshot({ path: "grip" + time + ".local.png" });
  }
  assert.equal(new Set(positions).size, 3);
  await page
    .locator(".workshop")
    .evaluate((el) =>
      el.getAnimations({ subtree: true }).forEach((a) => a.play()),
    );

  for (const width of [1440, 900, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
    await page.evaluate(() => document.fonts.ready);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await sharp(await page.screenshot())
      .resize(Math.min(850, width))
      .toFile("yory" + width + ".local.png");
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await click("Start Building");
  await click("Select");
  let last = "";
  for (const action of ["3D Simulator", "3D Simulator", "Shuffle build"]) {
    await click(action);
    const spec = await page.locator(".demo-spec").innerText();
    assert.notEqual(last, spec);
    last = spec;
    await page.getByRole("button", { name: "Guided assembly" }).waitFor();
    assert.equal(await page.locator("header b").innerText(), "0 complete");
  }
  await click("Review my build");
  await click("Home");
  await click("Auto Builder");
  await page.getByLabel("Maximum budget").waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
