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

  await click("Auto Builder");
  await page.getByText("Set minimum budget").waitFor();
  await shot("preferences");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("budget-mobile");
  await click("Programming");
  assert.equal(await page.getByLabel("Gaming mode").count(), 0);
  await click("₱150k");
  assert.equal(await page.getByLabel("Maximum budget").inputValue(), "150000");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Gaming");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByLabel("Maximum budget").fill("100");
  await page.getByLabel("Gaming mode").selectOption("Ray tracing");
  await click("Generate builds");
  await page.getByText(/Budget below the workload minimum/).waitFor();
  await page.getByLabel("Maximum budget").fill("145000");
  await page.getByLabel("CPU cooling").selectOption("Liquid AIO");
  await page.getByLabel("Preferred finish").selectOption("White");
  await click("Generate builds");
  await page.locator(".bc-check input").first().waitFor();
  await shot("auto");
  assert.equal(await page.locator("#matches .build-result").count(), 10);
  await click("Use & view in 3D");
  await page.getByRole("button", { name: "Guided assembly" }).waitFor();
  assert.equal(await page.locator("header b").innerText(), "1 complete");
  await page.getByRole("button", { name: /Performance lab/ }).click();
  await click("Ray tracing");
  await click("4K");
  await click("60");
  await page.getByText(/ms per frame/).waitFor();
  await page.locator(".build-link").click();
  await click("Review current PC");
  await page.getByText("Installation plan").waitFor();
  await page.getByRole("button", { name: /Performance lab/ }).click();
  const picker = page.getByLabel("Compare a GPU");
  await picker.selectOption(
    await picker.locator("option").filter({hasText:/ROG Astral RTX 5090/}).first().getAttribute("value"),
  );
  const swap = page.getByRole("button", { name: "Use comparison GPU" });
  assert(await swap.isDisabled());

  assert.equal(await page.locator(".lab-dial").count(), 2);
  await click("1080p");
  await click("60");
  const refs = await page.locator(".lab-row span:last-child").allInnerTexts();
  assert.deepEqual(
    await page.locator(".lab-dial b").allInnerTexts(),
    refs.slice(0, 2).map((v) => Math.min(60, parseFloat(v)).toFixed(1)),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page
    .locator(".lab")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await click("1440p");
  await click("Uncapped");
  assert.notEqual(refs[2], refs[3]);
  assert.deepEqual(
    await page.locator(".lab-dial b").allInnerTexts(),
    refs.slice(2, 4).map((v) => parseFloat(v).toFixed(1)),
  );
  await shot("fps");
  await picker.selectOption({ index: 1 });
  await swap.click();
  await page.getByText("Installation plan").waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
