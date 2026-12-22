import { catalog, keys, showroom } from "../src/catalog.ts";
// Choose a known liquid-cooled PC for tests that depend on specific hardware.
export async function buildFixture(page, click) {
  await click("Start Building");
  for (const key of keys)
    await page
      .locator(".product")
      .nth(catalog[key].indexOf(showroom[key]))
      .getByRole("button", { name: "Select", exact: true })
      .click();
}
