import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
try {
  const page = await browser.newPage({viewport:{width:1440,height:960},reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
  const click=name=>page.getByRole("button",{name,exact:true}).first().click();
  await page.goto("http://127.0.0.1:5173/");
  await click("Auto Builder");
  await click("Office & school");
  await click("₱30k");
  await page.getByLabel("Include monitor").check();
  await page.getByLabel("Graphics").selectOption("Integrated");
  await click("Generate builds");
  await page.getByText("Balanced",{exact:true}).waitFor();
  assert.equal(await page.locator("#matches article").count(),10);
  await click("Use & view in 3D");
  await page.locator("canvas").waitFor();
  assert.equal(await page.getByRole("button",{name:"GPU",exact:true}).count(),0);
  await click("Guided assembly");
  for(let i=0;i<7;i++) {
    const action=page.getByRole("button",{name:/^Auto install /});
    await action.waitFor();
    assert(!/GPU|graphics card/i.test(await action.innerText()));
    await action.click();
  }
  await click("Complete assembly");
  await click("Finish build");
  await page.getByText("Bottleneck check").waitFor();
  const pending = page.waitForEvent("download");
  await click("Download PDF");
  assert.equal(await (await pending).failure(),null);
  await click("PC Builder");
  await page.getByText("8 of 8 parts selected").waitFor();
  await click("GPU");
  await click("Select");
  await page.getByText("9 of 9 parts selected").waitFor();
  await click("Remove GPU");
  await page.getByText("8 of 8 parts selected").waitFor();
  await click("CPU");
  await page.getByLabel("Show only CPUs with integrated graphics").check();
  assert.equal(await page.getByText("Requires graphics card").count(),0);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
