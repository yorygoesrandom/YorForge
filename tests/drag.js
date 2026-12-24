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

  await page.emulateMedia({ reducedMotion: "reduce" });
  await click("3D Simulator");
  await click("Guided assembly");
  const grab = page.locator(".grab-part");
  const fit = page.locator(".seat-part");
  const center = async (l) => {
    await l.waitFor();
    const box = await l.boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  await shot("manual");
  await page.mouse.move(...(await center(grab)));
  await page.mouse.down();
  await page.mouse.move(270, 340, { steps: 4 });
  await page.mouse.up();
  await page.getByText("Missed the mount · Try again").waitFor();
  await page.getByRole("button", { name: /Auto install Power/ }).waitFor();
  for (let i = 0; i < 10; i++) {
    await grab.waitFor();
    await page.waitForTimeout(350);
    const from = await center(grab),
      to = await center(fit);
    if (i === 0) from[0] += 38;
    if (i === 5) {
      await page.getByLabel("Kit airflow").selectOption("1");
    }
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 6 });
    await page
      .locator(".seat-part[data-state=near]")
      .waitFor({ timeout: 4000 });
    await page.mouse.up();
    if ([1, 2, 3, 4, 6].includes(i))
      await page.locator(".mount-action").click({ timeout: 5000 });
  }
  await page.getByText(/Power leads connected/).waitFor({ timeout: 5000 });
  await click("Complete assembly");
  await click("Free assembly");
  const select = page.getByLabel("Choose next part");
  assert(await select.locator("option[value=cpus]").isDisabled());
  await select.selectOption("motherboards");
  await page.getByRole("button", { name: /Auto install Motherboard/ }).click();
  await page.locator(".grab-part").waitFor();
  await select.selectOption("cpus");
  await grab.waitFor();
  assert.equal(await grab.textContent(), "");
  await shot("freeCPU");
  await page.mouse.move(...await center(grab));
  await page.mouse.down();
  assert.equal(await fit.textContent(), "");
  await page.mouse.move(...await center(fit),{steps:6});
  await page.locator(".seat-part[data-state=near]").waitFor();
  await page.mouse.up();
  await page.locator(".mount-action").click();
  await click("Exit guide");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Guided assembly");
  await page.locator("canvas").scrollIntoViewIfNeeded();
  await shot("touchGuide");
  const client = await page.context().newCDPSession(page);
  const touch = async (type, xy) =>
    client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: xy ? [{ x: xy[0], y: xy[1] }] : [],
    });
  await touch("touchStart", await center(grab));
  await touch("touchMove", await center(fit));
  await touch("touchEnd");
  await page
    .getByRole("button", { name: /Auto install Motherboard/i })
    .waitFor({ timeout: 5000 });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
