import { wireless } from "./adapters";
import { owned, ownershipLabel } from "./ownership";
import { memoryGB } from "./memory";
import { benchmark, source, resolutions } from "./benchmarks";
import { jsPDF } from "jspdf";
import { requiredKeys, specs, type Build, type Key } from "./catalog";
import { check } from "./check";

// Downsample catalog photos before embedding them. An unavailable photo must not block export.
async function photo(url: string, size: number) {
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, size, size);
    const scale = size / Math.max(image.width, image.height);
    const w = image.width * scale,
      h = image.height * scale;
    ctx.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
    return canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    return "";
  }
}

export async function download(pc: import("./catalog").TowerBuild, name: string, img: string) {
  const keys = requiredKeys(pc);
  const doc = new jsPDF({ unit: "mm", format: "a4" }),
    r = check(pc);
  const title = name.trim() || "Custom PC";
  const photos = await Promise.all(
    keys.map((k) => photo(pc[k].image, k === "cases" && !img ? 550 : 144)),
  );
  const navy = "#101c36",
    ink = "#142440",
    muted = "#465c77",
    blue = "#2359c9",
    violet = "#7053db",
    pale = "#eff4fc",
    white = "#ffffff";
  const cash = (price: number) => "PHP " + price.toLocaleString("en-US");
  const date = new Date().toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  doc.setProperties({
    title: title + " | YorForge",
    author: "YorForge",
    subject: "PC build and assembly guide",
  });
  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    radius = 0,
  ) {
    doc.setFillColor(color);
    if (radius) doc.roundedRect(x, y, w, h, radius, radius, "F");
    else doc.rect(x, y, w, h, "F");
  }
  function font(size: number, bold = false) {
    return doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size);
  }
  function text(
    value: string,
    x: number,
    y: number,
    size = 9,
    color = ink,
    bold = false,
    align: "left" | "right" | "center" = "left",
  ) {
    font(size, bold).setTextColor(color).text(value, x, y, { align });
  }
  function wrap(t: string, width: number, size = 9, bold = false): string[] {
    return font(size, bold).splitTextToSize(
      t.replaceAll("≤", "<=").replaceAll("≥", ">="),
      width,
    );
  }
  function rule(y: number) {
    box(13, y, 184, 0.22, "#d2deef");
  }
  function brand() {
    doc.setFillColor("#4296ff").lines(
      [
        [2.4, 0],
        [2.9, 3.9],
        [0, 4.3],
        [-2.2, -1.4],
        [0, -2.4],
      ],
      13,
      9,
      [1, 1],
      "F",
      true,
    );
    doc.setFillColor("#9478ff").lines(
      [
        [2, 0],
        [0.75, 1],
        [0.75, -1],
        [2.25, 0],
        [-3.05, 4.05],
      ],
      16.6,
      9,
      [1, 1],
      "F",
      true,
    );
    text("YorForge", 25, 14.8, 11, white);
  }
  function image(data: string, x: number, y: number, w: number, h: number) {
    if (!data) return;
    const info = doc.getImageProperties(data),
      scale = Math.min(w / info.width, h / info.height);
    const a = info.width * scale,
      b = info.height * scale;
    doc.addImage(
      data,
      info.fileType,
      x + (w - a) / 2,
      y + (h - b) / 2,
      a,
      b,
      undefined,
      "FAST",
    );
  }
  box(0, 0, 210, 65, navy);
  box(0, 0, 3, 65, blue);
  brand();
  text(
    "PC BUILD REPORT    /    " + date.toUpperCase(),
    13,
    24,
    8,
    "#a4c9ff",
    true,
  );
  let size = 21;
  while (wrap(title, 99, size, true).length > 2 && size > 11) size--;
  if (wrap(title, 99, size, true).length > 2 || /[^\x20-\xff]/.test(title)) {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 300;
    const ctx = canvas.getContext("2d")!;
    ctx.font = "bold 128px sans-serif";
    ctx.fillStyle = white;
    ctx.fillText(title, 0, 200, 1580);
    image(canvas.toDataURL(), 13, 26, 99, 19);
  } else
    wrap(title, 99, size, true).forEach((s, i) =>
      text(s, 13, 34 + i * 8, size, white, true),
    );
  text(r.ownedValue ? "PURCHASE TOTAL" : "ESTIMATED PARTS TOTAL", 13, 50, 8, "#a4c9ff", true);
  text(cash(r.total), 13, 59, 19, white, true);
  if(r.ownedValue) text("Parts value "+cash(r.catalogTotal)+"  -  Already owned "+cash(r.ownedValue),13,64,7,"#baccf1",true);
  const hero = img || photos[keys.indexOf("cases")];
  box(118, 6, 79, 53, img ? "#172747" : white, 3);
  image(hero, 120, 7, 75, 51);
  text(
    img ? "SIMULATOR VIEW" : "CASE PHOTO",
    157.5,
    63,
    6.8,
    "#baccf1",
    true,
    "center",
  );
  const metrics = [
    ["Estimated load", r.watts + " W"],
    ["Power supply", pc.psus.specs.output + " W"],
    ["Suggested PSU", r.recommended + " W"],
    ["Compatibility", r.warnings.length ? "Review notes" : "Checks passed"],
  ];
  metrics.forEach(([label, value], i) => {
    const x = 13 + i * 46.7;
    box(x, 71, 44, 18, pale, 2);
    text(label, x + 3, 77, 8, muted);
    text(
      value,
      x + 3,
      84,
      10.5,
      i === 3 ? (r.warnings.length ? "#96520a" : "#00735f") : blue,
      true,
    );
  });
  text("Parts list", 13, 100, 15, ink, true);
  text(
    "Select a model to open its retail listing",
    197,
    100,
    8,
    muted,
    false,
    "right",
  );
  box(13, 104, 184, 9, navy, 1.4);
  text("COMPONENT", 16, 110, 8, white, true);
  text("MODEL AND SPECIFICATIONS", 63, 110, 8, white, true);
  text("PRICE", 194, 110, 8, white, true, "right");

  keys.forEach((k, i) => {
    const p = pc[k],
      y = 113 + i * 16.5;
    if (i % 2) box(13, y, 184, 16.5, "#f4f7fc");
    image(photos[i], 15, y + 2, 12.5, 12.5);
    const cat = wrap(p.category, 31, 8.5, true);
    cat.forEach((l, j) =>
      text(l, 30, y + 8.9 - (cat.length - 1) * 1.7 + j * 3.5, 8.5, ink, true),
    );
    let n = 9;
    const product = p.brand + " " + p.name.trim(),
      detail = p.color + "  /  " + specs(p);
    while (
      wrap(product, 99, n, true).length + wrap(detail, 100, n - 1).length > 4 &&
      n > 6
    )
      n -= 0.25;
    const model = wrap(product, 99, n, true),
      lines = wrap(detail, 100, n - 1);
    const top = y + 9.3 - (model.length + lines.length - 1) * 1.8;
    model.forEach((l, j) => text(l, 63, top + j * 3.6, n, blue, true));
    if (!(k === "storage" && pc.storage.drives) && !(k === "ram" && pc.ram.kits) && p.source.startsWith("https://"))
      doc.link(63, top - 3, 99, 3.6 * model.length, { url: p.source });
    lines.forEach((l, j) =>
      text(l, 63, top + (model.length + j) * 3.6, n - 1, muted),
    );
    text(ownershipLabel(p)==="Owned"?"Owned":cash(p.price), 194, y + 6.6, 9, ink, true, "right");
    rule(y + 16.5);
  });
  const usb=Object.values(wireless(pc));
  if(usb.length) text("USB adapters: "+usb.map(p=>p.category+" TP-Link "+p.name+" ("+(owned(p)?"Owned":cash(p.price))+")").join("   /   "),13,266,8,ink,true);
  text(
    "Catalog prices are estimates. Confirm current prices, stock, USB ports and fit before buying.",
    13,
    270,
    8.5,
    muted,
  );
  text(
    "The power estimate is for the selected parts. The next page lists items to check by hand.",
    13,
    275,
    8.5,
    muted,
  );

  doc.addPage();
  box(0, 0, 210, 30, navy);
  brand();
  text("Installation plan", 13, 25, 17, white, true);
  text("ASSEMBLY GUIDE", 197, 15, 8, "#a4c9ff", true, "right");
  let y = 40;
  for (const warning of r.warnings) {
    const lines = wrap(warning, 172, 9);
    box(13, y - 4, 184, lines.length * 4 + 5, "#fff2da", 2);
    lines.forEach((s, j) => text(s, 18, y + 1 + j * 4, 9, "#81440a"));
    y += lines.length * 4 + 8;
  }
  text("Where the parts go", 13, y + 3, 13, ink, true);
  text("Check before buying", 108, y + 3, 13, ink, true);
  y += 10;
  let left = y,
    right = y;
  const order: Key[] = [
    "psus",
    "motherboards",
    "cpus",
    "storage",
    "ram",
    "fans",
    "coolers",
    "gpus",
  ];
  order.filter(k => pc[k]).forEach((k, i) => {
    const lines = wrap(r.plan.notes[k] || pc[k].name, 72, 9);
    box(13, left - 3, 9, 8, pale, 1.5);
    text("0" + (i + 1), 17.5, left + 2.3, 8, blue, true, "center");
    text(pc[k].category, 25, left + 0.6, 9.5, ink, true);
    lines.forEach((l, j) => text(l, 25, left + 5 + j * 4, 9, muted));
    left += 11 + lines.length * 4;
  });
  r.plan.manual.forEach((t) => {
    const lines = wrap(t, 81, 9.5);
    doc
      .setDrawColor("#7f95b8")
      .setLineWidth(0.32)
      .roundedRect(108, right - 2.6, 3.7, 3.7, 0.6, 0.6, "S");
    lines.forEach((l, j) => text(l, 115, right + j * 4.4, 9.5, ink));
    right += lines.length * 4.4 + 6;
  });
  y = Math.max(left, right) + 4;
  const ref = benchmark(pc.gpus);
  if (ref) {
    if (y > 207) {
      doc.addPage();
      box(0, 0, 210, 22, navy);
      brand();
      y = 31;
    }
    box(13, y, 184, 71, pale, 3);
    text("GPU benchmark reference", 18, y + 8, 13, ink, true);
    text(
      ref.model + "  /  " + ref.gb + " GB",
      192,
      y + 8,
      9,
      blue,
      true,
      "right",
    );
    text(
      "Average frames per second (FPS) at Ultra settings. Higher values mean smoother motion.",
      18,
      y + 15,
      9,
      muted,
    );
    const max = Math.max(...ref.raster, ...ref.rt);
    ["Standard graphics", "Ray tracing"].forEach((mode, i) => {
      const x = 57 + i * 72,
        color = i ? violet : blue;
      box(x, y + 20, 3, 3, color, 0.5);
      text(mode, x + 5, y + 22.7, 8.5, ink, true);
      resolutions.forEach((resolution, j) => {
        const value = (i ? ref.rt : ref.raster)[j],
          top = y + 28 + j * 8;
        if (!i) text(resolution, 18, top + 3, 9, ink, true);
        box(x, top, 48, 3.5, "#dce5f5", 0.8);
        box(x, top, (48 * value) / max, 3.5, color, 0.8);
        text(value.toFixed(1), x + 63, top + 3, 9, ink, true, "right");
      });
    });
    text(
      "Test CPU: Ryzen 7 9800X3D. The two modes use different game sets. Your results will vary.",
      18,
      y + 57,
      8.5,
      muted,
    );
    text(
      "Source: Tom's Hardware GPU hierarchy 2026",
      18,
      y + 64,
      8.5,
      blue,
      true,
    );
    doc.link(18, y + 60, 75, 6, { url: source });
  }
  if(pc.desk){
    doc.addPage();
    box(0,0,210,30,navy);
    brand();
    text("Accessories",13,25,17,white,true);
    text(cash(pc.desk.price),197,24,11,white,true,"right");
    const images=await Promise.all(pc.desk.items.map(p=>photo(p.image,144)));
    pc.desk.items.forEach((p,i)=>{
      const y=40+32*i;
      image(images[i],15,y,22,22);
      text(p.type,42,y+4,9,muted,true);
      text(p.name,42,y+11,10,blue,true);
      text(p.detail,42,y+18,8,ink);
      text(cash(p.price),194,y+11,10,ink,true,"right");
      doc.link(42,y+6,120,7,{url:p.source});
      rule(y+26);
    });
    text("Included in the purchase total on page 1.",13,183,10,ink);
  }
  for (const group of [
    {name:"Memory",items:pc.ram.kits,capacity:memoryGB(pc.ram)+" GB",price:pc.ram.price},
    {name:"Storage",items:pc.storage.drives,capacity:pc.storage.specs.capacity,price:pc.storage.price}
  ]) {
    if (!group.items) continue;
    doc.addPage();
    box(0, 0, 210, 30, navy);
    brand();
    text(group.name+" breakdown", 13, 25, 17, white, true);
    text(group.capacity + " TOTAL", 197, 24, 11, white, true, "right");
    const drives = group.items;
    const images = await Promise.all(drives.map(d => photo(d.image, 144)));
    drives.forEach((d, i) => {
      const y = 39 + 22 * i;
      if (i % 2) box(13, y, 184, 22, "#f4f7fc");
      image(images[i], 15, y + 3, 16, 16);
      text(group.name==="Memory" ? "KIT "+(i+1) : i ? "DRIVE " + (i+1) : "SYSTEM DRIVE", 36, y+6, 8, muted, true);
      text(d.brand + " " + d.name, 36, y+11, 10, blue, true);
      text(specs(d) + "  /  " + d.watts + " W", 36, y+17, 8, ink);
      text(owned(d)?"Owned":cash(d.price), 194, y+11, 10, ink, true, "right");
      doc.link(36, y+6, 120, 7, { url: d.source });
      rule(y+22);
    });
    text(group.name+" subtotal", 13, 271, 11, ink, true);
    text(cash(group.price), 194, 271, 11, blue, true, "right");
  }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    rule(282);
    text("YorForge    /    " + date.toUpperCase(), 13, 288, 8, muted);
    text("PAGE   " + i + "   /   " + pages, 197, 288, 8, blue, true, "right");
  }
  const file = title
    .replace(/[^\p{L}\p{N}_-]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  doc.save("YorForge-" + (file || "Custom-PC") + ".pdf");
}
