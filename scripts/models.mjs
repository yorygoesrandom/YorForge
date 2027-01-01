import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { bundledCoolers } from "../src/includedCoolers.ts";
import { catalog } from "../src/catalog.ts";
import { boardSize, radiatorSize } from "../src/hardware.ts";
import { sceneMM, chassisProfiles, rearY, roofSpan, roofX, roofZ } from "../src/chassis.ts";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import * as icons from "simple-icons";

// Offline conversion. One scene unit is 100 mm. Grouping static details by finish
// keeps screws, heatsink fins and vent patterns out of the per-frame draw loop.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};
const dir = "public/models/";
mkdirSync(dir, { recursive: true });
const markings = {};
for (const [brand, id] of Object.entries({
  MSI: "Msi",
  ASUS: "Asus",
  Corsair: "Corsair",
  Intel: "Intel",
  AMD: "Amd",
  Samsung: "Samsung",
  Kingston: "Kingstontechnology",
  DeepCool: "Deepcool",
  NVIDIA: "Nvidia",
  ROG: "Republicofgamers",
})) {
  const { path, source } = icons["si" + id];
  markings[brand] = { path, source };
}
const missingOnly = process.argv.includes("--missing");
if (!missingOnly) writeFileSync("src/three/marks.json", JSON.stringify(markings, null, 2));
const dimensions = Object.fromEntries(Object.entries(chassisProfiles).map(([name, p]) => [name, p.mm]));
const pi = Math.PI,
  steel = 0x747c8a,
  alu = 0xb2bac7,
  carbon = 0x11141b,
  dark = 0x070912,
  alloy = 0x383f4a,
  gold = 0xc19442;
const finishes = {
  White: 0xe1e4e9,
  Silver: alu,
  Graphite: alloy,
  "Morocco Blue": 0x344e67,
  Green: 0x185742,
};
let layers = {};
function add(geo, c, x, y, z, rotation = [0, 0, 0], metal = 0.46) {
  geo
    .rotateX(rotation[0])
    .rotateY(rotation[1])
    .rotateZ(rotation[2])
    .translate(x, y, z);
  const col = new T.Color(c),
    array = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < array.length; i += 3) col.toArray(array, i);
  geo.setAttribute("color", new T.BufferAttribute(array, 3));
  if (!geo.index)
    geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  geo.deleteAttribute("uv");
  (layers[metal] ??= []).push(geo);
}
const box = (c, x, y, z, w, h, d, r = 0, angle = 0) =>
  add(
    r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
    c,
    x,
    y,
    z,
    [0, 0, angle],
  );
const disc = (c, x, y, z, r, h, axis = "z", segments = 12) =>
  add(
    new T.CylinderGeometry(r, r, h, segments),
    c,
    x,
    y,
    z,
    axis === "y" ? [0, 0, 0] : axis === "x" ? [0, 0, pi / 2] : [pi / 2, 0, 0],
    0.68,
  );
const screw = (x, y, z, r = 0.033) => {
  disc(steel, x, y, z, r, 0.018);
  disc(dark, x, y, z + 0.01, r * 0.54, 0.006, "z", 6);
};
const each = (n, fn) => {
  for (let i = 0; i < n; i++) fn(i);
};
const signs = [-1, 1];
// Work in panel coordinates so that both skins of a vent share the same
// aperture. The grille uses real gaps instead of black paint on solid steel.
function ventPanel(axis, c, center, size, opening, grille = true) {
  const [u, v, n] = axis === "x" ? [2, 1, 0] : axis === "y" ? [0, 2, 1] : [0, 1, 2];
  const [x, y, w, h] = opening;
  function strip(color, a, b, width, height, depth = size[n]) {
    if (width <= 0 || height <= 0) return;
    const pos = [...center], dims = [...size];
    pos[u] = a;
    pos[v] = b;
    dims[u] = width;
    dims[v] = height;
    dims[n] = depth;
    box(color, ...pos, ...dims);
  }
  for (const s of signs) {
    const dx = (size[u] - w) / 2 + s * (center[u] - x);
    const dy = (size[v] - h) / 2 + s * (center[v] - y);
    strip(c, x + s * (w + dx) / 2, center[v], dx, size[v]);
    strip(c, x, y + s * (h + dy) / 2, w, dy);
  }
  if (!grille) return;
  const cols = Math.ceil(w / 0.074), rows = Math.ceil(h / 0.074);
  for (let i = 1; i < cols; i++)
    strip(c, x + w * (i / cols - 0.5), y, 0.016, h, 0.016);
  for (let i = 1; i < rows; i++)
    strip(c, x, y + h * (i / rows - 0.5), w, 0.016, 0.013);
}
// Board coordinates are shared with Tower. A quarter turn places the rear I/O at the base.
function verticalCase(c) {
  const mid = 0.83;
  for (const s of signs) {
    const y = mid + s * 1.22;
    ventPanel("y", c, [0.08,y,0.04], [3.38,0.06,2], [0.08,0.04,3.12,1.76]);
    for (const z of [-0.92,1]) box(c,0.08,y,z,3.46,0.085,0.08,0.018);
    for (const x of [-1.62,1.82]) {
      box(c,x,y,0.04,0.1,0.09,1.98,0.014);
      box(c,x,mid,0.04+s*0.96,0.1,2.46,0.08,0.016);
    }
  }
  ventPanel("x", c, [-1.695,mid,0.04],[0.045,2.46,1.95],[0.04,1.07,1.45,1.33]);
  ventPanel("x", c, [1.84,mid,0.04],[0.04,2.46,1.95],[0.04,mid,1.67,2.23]);
  ventPanel("z", c, [0.09,mid,-0.937],[3.42,2.48,0.045],[0.09,mid,3.16,2.23]);
  ventPanel("x",carbon,[-1.817,mid,0.04],[0.26,2.47,1.98],[0.04,1.07,1.45,1.33],false);
  for (const y of [-0.22,1.86]) for (const z of [-0.76,0.84]) box(carbon,-1.99,y,z,0.09,0.22,0.19,0.02);
  box(dark,-1.807,mid,1.032,0.211,2.32,0.016,0.008);
  for (const y of [-0.21,0,0.21]) box(steel,-1.57,y,0.09,0.055,0.176,1.49,0.013);
  for (const y of [0.39,1.26]) box(0x3adacb,-1.82,y,1.047,0.082,0.058,0.018);
  for (const y of [0.06,0.27,0.48]) box(dark,1.52,y,1.013,0.07,0.136,0.03);
  box(c,1.52,0.30,0.976,0.27,1.32,0.074,0.018);
  disc(0x18bca7,1.52,0.76,1.023,0.073,0.028);
}
function chassis(p, c) {
  if (chassisProfiles[p.name].vertical) return verticalCase(c);
  const [depth, width, height] = sceneMM(chassisProfiles[p.name]);
  const profile = chassisProfiles[p.name];
  const { side: sky, dual, compact } = profile;
  const velox = profile.glass && !sky, span = roofSpan(profile);
  const w = depth / 100 - 0.46,
    l = -w / 2,
    r = w / 2,
    b = width / 100,
    mid = 1.13 - b / 2,
    z = 1.13 - b;
  // Main folded steel shell, rear cable chamber, base, collars and standoffs.
  if (sky) {
    const intake = [r - 0.32, 0.787, 1.22, 2.46];
    ventPanel("z", c, [0.2, 0, z + 0.009], [w + 0.46, 4.62, 0.018], intake);
  } else if (width <= 219) {
    box(c, 0.2, 0, z + 0.006, w + 0.46, 4.62, 0.012);
  } else {
    box(c, 0.2, 0, z + 0.035, w + 0.46, 4.62, 0.07, 0.024);
  }
  // Clear the two cable routes beside the board and above the EPS header.
  const trayEnd = sky ? r - 0.96 : r - 0.02;
  const trayStart = l + 0.02;
  const trayZ = width <= 219 ? -0.91 : -0.93;
  const trayBottom = dual ? -1.24 : -2.062;
  ventPanel("z", c, [(trayStart + trayEnd) / 2, (trayBottom + 1.928) / 2, trayZ],
    [trayEnd - trayStart, 1.928 - trayBottom, 0.044], [l + 2.70, 1.04, 0.22, 0.92], false);
  if (dual) ventPanel("z", c, [0, -1.65, trayZ], [w - 0.04, 0.82, 0.044],
    [-0.16, -1.65, 0.58, 0.42], false);
  ventPanel("z", c, [(trayStart + trayEnd) / 2, 2.03, trayZ],
    [trayEnd - trayStart, 0.204, 0.044], [l + 0.65, 2.024, 0.4, 0.14], false);
  for (const s of signs)
    box(carbon, l + 2.70 + s * 0.115, 1.04, -0.897, 0.028, 0.94, 0.036);
  for (const s of signs) {
    if (s === 1)
      ventPanel("y", c, [0.2, 2.246, mid], [w + 0.46, 0.162, b], [roofX(span), roofZ, span, 1.36]);
    else if (dual)
      ventPanel("y", c, [0.2, -2.246, mid], [w + 0.46, 0.162, b], [0, 0.08, 3.6, 1.5]);
    else box(c, 0.2, -2.246, mid, w + 0.46, 0.162, b, 0.034);
    box(c, 0.2, 2.129 * s, 1.054, w + 0.43, 0.07, 0.107);
    box(carbon, 0.2, 2.177 * s, 1.12, w + 0.4, 0.018, 0.017);
    for (const x of [l + 0.24, r + 0.12]) {
      const fz = mid + s * (b / 2 - 0.27);
      box(c, x, -2.374, fz, 0.38, 0.134, 0.35, 0.029);
      box(dark, x, -2.468, fz, 0.34, 0.053, 0.31, 0.021);
    }
    if (velox)
      ventPanel("z", c, [r + 0.185, 0, mid + s * (b / 2 - 0.1)],
        [0.458, 4.35, 0.2], [r + 0.262, 0, 0.24, 3.94]);
    else if (!sky)
      box(c, r + 0.185, 0, mid + s * (b / 2 - 0.1), 0.458, 4.35, 0.2, 0.024);
    if (!sky && !velox)
      each(27, (i) =>
        box(
          carbon,
          r + 0.21,
          -2 + i * 0.152,
          mid + s * (b / 2 + 0.002),
          0.26,
          0.069,
          0.015,
        ),
      );
    if (velox || p.name.includes("Gungnir"))
      box(alloy, r + 0.427, 0, s * 0.91, 0.044, 4.37, 0.064, 0.009);
    box(c, l + 0.03, 0, s === 1 ? 1.036 : z + 0.1, 0.109, 4.39, 0.15, 0.018);
  }
  ventPanel("x", c, [l + 0.014, 0, mid], [0.076, 4.44, b - 0.025],
    [0.304, rearY, 1.13, 1.13], false);
  if (!sky) box(c, r - 0.027, 0, 1.057, 0.084, 4.37, 0.096);
  if (!dual) {
    // Separate power lead slot from the SKY TWO shroud fan opening.
    const start = 0.015 - (w - 0.07) / 2, end = start + w - 0.07;
    ventPanel("y", c, [(start + 0.15) / 2, -1.264, 0.01],
      [0.15 - start, 0.092, 2.08], [-0.16, 0.80, 0.48, 0.23], false);
    if (sky) {
      ventPanel("y", c, [(0.15 + end) / 2, -1.264, 0.01], [end - 0.15, 0.092, 2.08],
        [0.78, 0.22, 1.18, 1.18]);
      ventPanel("x", c, [r + 0.397, -1.74, 0], [0.05, 0.95, 2.1],
        [0, -1.74, 1.91, 0.76]);
    } else {
      box(c, (0.15 + end) / 2, -1.264, 0.01, end - 0.15, 0.092, 2.08);
      box(c, r - 0.043, -1.74, 0, 0.068, 0.95, 2.1);
    }
    box(c, 0.05, -1.386, 1.018, w - 0.15, 0.15, 0.08);
    box(c, 0.05, -2.093, 1.018, w - 0.15, 0.164, 0.08);
    if (sky) ventPanel("z", c, [1.12, -1.74, 1.018], [2.36, 0.59, 0.08],
      [1.12, -1.74, 2.28, 0.56]);
    else box(c, 0.94, -1.74, 1.018, w - 1.93, 0.59, 0.08);
    box(c, l + 0.15, -1.74, 1.018, 0.205, 0.59, 0.08);
    if (!sky) each(15, (i) =>
      box(carbon, 0.32 + i * 0.087, -1.733, 1.061, 0.032, 0.4, 0.012, 0, -0.34),
    );
    if (!sky) each(36, (i) =>
      box(
        dark,
        l + 0.18 + (i * (w - 0.36)) / 35,
        -1.214,
        0.1,
        0.038,
        0.012,
        1.27,
      ),
    );
  } else {
    each(24, (i) =>
      box(
        dark,
        l + 0.2 + (i * (w - 0.4)) / 23,
        -2.16,
        0.09,
        0.053,
        0.012,
        1.45,
      ),
    );
    box(carbon, r - 0.53, 0, -0.88, 0.89, 3.89, 0.04);
  }
  // Lid rails and front I/O.
  const ioX = r + 0.095,
    ioZ = 0.933;
  disc(carbon, ioX, 2.333, ioZ, 0.117, 0.028, "y", 36);
  disc(steel, ioX, 2.356, ioZ, 0.09, 0.023, "y", 36);
  const ports = dual ? 4 : p.name.startsWith("3200D") ? 1 : 2;
  for (let i = 0; i < ports; i++) {
    const offset = 0.31 + i * 0.22;
    box(dark, ioX - offset, 2.333, ioZ, 0.16, 0.017, 0.076);
    box(0x224993, ioX - offset, 2.344, ioZ, 0.113, 0.01, 0.028);
  }
  const usbC = sky || dual || p.name.startsWith("3200D") || velox || p.name.includes("Gungnir");
  if (usbC) box(dark, ioX - 0.31 - ports * 0.22, 2.34, ioZ, 0.106, 0.022, 0.044, 0.01);
  const audio = 0.31 + (ports + Number(usbC)) * 0.22;
  disc(dark, ioX - audio, 2.34, ioZ, 0.043, 0.018, "y");
  if (!p.brand.includes("Corsair")) disc(dark, ioX - audio - 0.15, 2.34, ioZ, 0.043, 0.018, "y");
  // Rear I/O shield, expansion slots, socket and dust vents.
  box(alloy, l - 0.033, 1.24, -0.663, 0.045, 1.5, 0.46);
  each(7, (i) => {
    box(dark, l - 0.06, 0.657 + i * 0.18, -0.67, 0.02, 0.112, 0.286);
    box(
      i % 2 ? 0x2b5798 : carbon,
      l - 0.075,
      0.657 + i * 0.18,
      -0.67,
      0.013,
      0.052,
      0.22,
    );
  });
  each(compact ? 4 : 7, (i) => {
    box(alloy, l - 0.028, 0.29 - i * 0.2, 0.032, 0.038, 0.17, 1.69);
    each(9, (j) =>
      box(
        dark,
        l - 0.05,
        0.29 - i * 0.2,
        -0.643 + j * 0.164,
        0.01,
        0.065,
        0.107,
      ),
    );
  });
  for (const angle of [-pi / 4, pi / 4])
    add(new T.BoxGeometry(0.024, 1.64, 0.026), steel, l - 0.037, rearY, 0.304, [angle, 0, 0]);
  each(7, (i) =>
    add(
      new T.TorusGeometry(0.12 + i * 0.073, 0.012, 4, 32),
      steel,
      l - 0.056,
      rearY,
      0.304,
      [0, pi / 2, 0],
    ),
  );
  box(dark, l - 0.034, -1.72, dual ? -1.45 : 0.054, 0.04, 0.73, 1.28);
  each(14, (i) =>
    box(
      alloy,
      l - 0.062,
      -1.72,
      (dual ? -1.45 : 0.054) - 0.48 + i * 0.073,
      0.022,
      0.51,
      0.022,
    ),
  );
  if (velox)
    for (const y of [-1.64, 1.64])
      box(alloy, l + 0.048, y, 1.128, 0.12, 0.43, 0.095, 0.024);
  if (!sky)
    for (const sx of [l + 0.127, r - 0.105])
      for (const sy of [-2.02, 2.02]) screw(sx, sy, 1.152, 0.05);
}
function motherboard(p, c) {
  const board = boardSize(p);
  const w = board.width / 100, h = board.height / 100;
  const left = -w / 2,
    top = h / 2,
    stone = p.color === "White" ? alu : alloy;
  box(0x12161c, 0, 0, 0, w, h, 0.039);
  // Paired pin rows in the ATX, CPU power and fan header housings.
  function header(x, y, pins, vertical) {
    const length = pins * 0.042 + 0.03;
    box(carbon, x, y, 0.095, vertical ? 0.118 : length, vertical ? length : 0.118, 0.124);
    for (const sign of signs) each(pins, i => {
      const offset = (i - (pins - 1) / 2) * 0.042;
      const a = x + (vertical ? sign * 0.022 : offset);
      const b = y + (vertical ? offset : sign * 0.022);
      box(dark, a, b, 0.16, 0.036, 0.036, 0.012);
      box(gold, a, b, 0.17, 0.011, 0.011, 0.02);
    });
  }
  header(w / 2 - 0.075, top - 0.845, 12, true);
  header(left + 0.53, top - 0.075, 4, false);
  box(carbon, 0.43, top - 0.067, 0.061, 0.133, 0.056, 0.07);
  each(4, i => box(gold, 0.39 + i * 0.026, top - 0.067, 0.125, 0.008, 0.008, 0.072));
  const socket = left + board.socketOffset / 100;
  const itx = p.specs.format === "Mini-ITX";
  const plated = !itx && /AORUS|Mortar|Tomahawk/i.test(p.name);
  if (plated) {
    box(stone, left + 1.18, top - 1.637, 0.104, 0.93, 0.22, 0.086, 0.014);
    each(6,i=>box(p.color === "White" ? steel : alloy,left+0.85+i*0.1,top-1.637,0.152,0.04,0.18,0.012,0,-0.32));
  }
  if (/WiFi| AX/i.test(p.name))
    for (const offset of [0.32,0.44]) disc(gold,left-0.052,top-1.51,offset-0.18,0.04,0.177,"x");
  box(steel, socket, top - 0.85, 0.062, 0.556, 0.58, 0.06);
  box(stone, left + 0.188, top - 0.665, 0.141, 0.34, 1.269, 0.245, 0.028);
  each(14, (i) =>
    box(
      carbon,
      left + 0.19,
      top - 0.17 - i * 0.075,
      0.265,
      0.266,
      0.024,
      0.012,
      0,
      0.19,
    ),
  );
  box(stone, socket - 0.16, top - 0.16, 0.115, 0.958, 0.239, 0.163, 0.022);
  each(12, (i) =>
    box(
      steel,
      socket - 0.556 + i * 0.07,
      top - 0.16,
      0.203,
      0.022,
      0.194,
      0.014,
      0,
      -0.24,
    ),
  );
  each(7, (i) => {
    disc(alu, socket - 0.407, top - 0.47 - i * 0.113, 0.089, 0.044, 0.11);
    disc(carbon, socket - 0.407, top - 0.47 - i * 0.113, 0.147, 0.036, 0.01);
  });
  each(p.specs.slots, (i) => {
    const dx = socket + 0.55 + i * 0.083;
    box(carbon, dx, top - 0.8, 0.083, 0.072, 1.395, 0.121);
    for (const s of signs)
      box(steel, dx, top - 0.8 + s * 0.659, 0.15, 0.061, 0.079, 0.05);
  });
  if (itx) {
    box(steel,0,top-1.604,0.086,1.57,0.109,0.11);
    box(carbon,0,top-1.604,0.145,1.49,0.027,0.013);
    box(stone,0,top-1.375,0.057,0.96,0.21,0.07);
    for (const x of [-0.79,0.79]) for (const y of [-0.78,0.78]) screw(x,y,0.06);
    return;
  }
  // Short boards lack clearance below the primary slot for another full-length slot.
  each(p.layout && h < 2.37 ? 1 : h > 2.6 ? 3 : 2, (i) => {
    box(
      i ? carbon : steel,
      left + 1.05,
      top - 1.884 - i * 0.43,
      0.086,
      1.644,
      0.109,
      0.11,
    );
    box(
      0x090b10,
      left + 1.05,
      top - 1.884 - i * 0.43,
      0.145,
      1.546,
      0.027,
      0.013,
    );
  });
  box(stone, w / 2 - 0.333, -h / 2 + 0.345, 0.091, 0.505, 0.486, 0.122, 0.026);
  each(5, (i) =>
    box(
      carbon,
      w / 2 - 0.443 + i * 0.052,
      -h / 2 + 0.345,
      0.158,
      0.019,
      0.323,
      0.016,
      0,
      -0.47,
    ),
  );
  for (const x of [left + 0.08, w / 2 - 0.08])
    for (const y of [top - 0.086, -top + 0.08]) screw(x, y, 0.053);
  each(14, (i) => {
    const x = left + 0.199 + i * 0.115;
    box(carbon, x, -top + 0.093, 0.06, 0.094, 0.119, 0.08);
    box(gold, x, -top + 0.093, 0.109, 0.026, 0.062, 0.018);
  });
}
function graphics(p, c) {
  const { length, width, thickness } = p.specs,
    w = length / 100,
    d = width / 100,
    h = thickness / 100;
  const coat = p.color === "White" ? 0xc3c8d0 : /TUF|Astral/.test(p.name) ? 0x59616b : alloy;
  const accent = /PULSE/.test(p.name) ? 0x982835 : /Eagle/i.test(p.name) ? 0x536f86 : coat;
  const endVents = p.specs.fans >= 3 ? 8 : 5;
  each(endVents, i => box(carbon, w/2 - 0.12 - i*0.043, h/2, 0, 0.022, 0.018, d*0.64));
  box(accent, w*0.24, h*0.31, d/2+0.02, w*0.39, 0.019, 0.021);
  each(p.specs.fans === 4 ? 5 : 4, i => {
    const z = (i-1.5)*0.19;
    box(carbon, -w/2-0.015, 0, z, 0.045, 0.081, 0.155);
    box(dark, -w/2-0.04, 0, z, 0.014, 0.05, 0.126);
  });
  box(0x12151d, 0, 0, 0, w - 0.04, h - 0.116, d - 0.044, 0.028);
  box(c, 0, h / 2 - 0.036, 0, w, 0.06, d, 0.019);
  box(c, 0, -h / 2 + 0.024, 0, w, 0.05, d, 0.017);
  // The heat sink is visible through the side window.
  const n = Math.round(w / 0.041);
  each(n, (i) =>
    box(
      i % 5 === 0 ? steel : alu,
      -w / 2 + 0.06 + (i * (w - 0.12)) / n,
      -0.015,
      d / 2 - 0.04,
      0.015,
      h - 0.17,
      0.071,
    ),
  );
  for (const s of signs) {
    box(coat, 0, s * (h / 2 - 0.067), d / 2 - 0.038, w - 0.044, 0.048, 0.071);
    box(c, w * s * 0.488, 0, 0, 0.065, h - 0.076, d - 0.014);
    each(4, (i) =>
      screw(s * (w * 0.47 - i * 0.075), h * 0.34, d / 2 + 0.01, 0.014),
    );
  }
  box(c, -w * 0.36, 0, d / 2 - 0.019, w * 0.248, h * 0.73, 0.078, 0.023);
  box(c, w * 0.241, 0, d / 2 - 0.019, w * 0.447, h * 0.73, 0.078, 0.02);
  const bevel = p.brand === "MSI" ? 0.3 : -0.32;
  each(3, (i) =>
    box(
      coat,
      -w * 0.22 + i * 0.055,
      0,
      d / 2 + 0.026,
      0.024,
      h * 0.78,
      0.032,
      0,
      bevel,
    ),
  );
  each(11, (i) =>
    box(
      dark,
      w * 0.168 + i * 0.062,
      h / 2 - 0.002,
      0,
      0.031,
      0.023,
      d * 0.74,
      0,
      0,
    ),
  );
  box(steel, -w * 0.492, 0, -0.065, 0.072, h + 0.05, d + 0.138, 0.016);
  for (const s of signs)
    each(4, (i) =>
      disc(
        steel,
        s * (w / 2 - 0.148),
        h / 2 + 0.002,
        -d * 0.33 + i * 0.22,
        0.026,
        0.014,
        "y",
      ),
    );
  box(dark, -w * 0.078, h * 0.11, d / 2 + 0.021, 0.374, 0.169, 0.125, 0.012);
}
function memory(p, c) {
  const h = p.name.includes("RGB") ? 0.42 : 0.345;
  box(0x101215, 0, 0, -0.04, 0.044, 1.32, h - 0.078);
  box(c, 0, 0, 0.036, 0.093, 1.304, h - 0.074, 0.019);
  for (const s of signs)
    each(8, (i) =>
      box(alloy, s * 0.048, -0.56 + i * 0.16, 0.026, 0.012, 0.054, h * 0.62),
    );
  each(4, (i) => box(c, 0, -0.55 + i * 0.357, h / 2, 0.097, 0.048, 0.027));
}
function psu(p, c) {
  if (p.specs.format === "SFX") {
    box(c,0,0,0,1,0.635,1.25,0.024);
    box(carbon,0,0,0.623,0.89,0.48,0.022,0.014);
    for (const s of signs) for (const t of signs) screw(0.424*s,0.2*t,0.641);
    disc(carbon,0,0.317,0,0.45,0.018,"y");
    each(13,i=>box(alloy,(i-6)*0.065,0.334,0,0.024,0.016,2*Math.sqrt(0.44**2-((i-6)*0.065)**2)));
    return;
  }
  box(c, 0, 0, 0, 1.4, 0.81, 1.5, 0.034);
  box(carbon, 0, 0, 0.749, 1.23, 0.53, 0.023, 0.011);
  for (const s of signs)
    for (const t of signs) screw(0.603 * s, 0.31 * t, 0.76);
  each(15, (i) => box(dark, -0.58 + i * 0.082, 0.401, 0, 0.039, 0.021, 1.18));
}
function cpu(p) {
  const intel = p.brand === "Intel",
    h = intel ? 0.525 : 0.426;
  box(0x1e6056, 0, 0, 0, 0.48, h + 0.056, 0.047);
  box(alu, 0, 0, 0.052, 0.423, h, 0.076, 0.022);
  if (p.specs.socket === "AM5")
    for (const s of signs)
      each(3, (i) =>
        box(0x21312d, s * 0.206, -0.14 + i * 0.14, 0.085, 0.064, 0.058, 0.016),
      );
  for (const s of signs)
    each(5, (i) =>
      box(gold, -0.16 + i * 0.08, h * 0.52 * s, 0.029, 0.035, 0.012, 0.011),
    );
}
function drive(p) {
  if (p.specs.bay) {
    // Face up in the tray, with separate keyed SATA power and data connectors.
    const hdd = p.specs.interface === "SATA HDD";
    const w = hdd ? 1.016 : 0.699, h = hdd ? 1.47 : 1.0;
    const d = hdd ? (p.name.includes("BarraCuda") ? 0.202 : 0.261) : 0.07;
    box(carbon, 0, 0, 0, w, h, d, 0.022);
    box(hdd ? 0x9ba4aa : dark, 0, 0.014, d/2, w-0.025, h-0.054, 0.014, 0.018);
    box(hdd ? 0xe1e5e0 : 0x22334a, 0, 0.03, d/2+0.009, w-0.16, h*0.66, 0.006);
    for (const sign of [-1, 1]) for (const end of [-1, 1])
      screw(sign*(w/2-0.05), end*(h/2-0.08), d/2+0.014);
    for (const [x, pins] of [[-0.11, 15], [0.15, 7]]) {
      box(dark, x, -h/2, 0, pins*0.019+0.03, 0.05, 0.052);
      each(pins, i => box(gold, x+(i-(pins-1)/2)*0.019, -h/2-0.026, 0, 0.011, 0.009, 0.025));
    }
    return;
  }
  box(0x1c2226, 0, 0, 0, 0.8, 0.22, 0.035, 0.011);
  each(4, (i) => box(carbon, -0.27 + i * 0.169, 0, 0.029, 0.158, 0.196, 0.039));
  screw(-0.366, 0, 0.044);
  each(7, (i) => box(gold, 0.382, -0.09 + i * 0.03, 0.019, 0.041, 0.015, 0.01));
}
function cooling(p, c) {
  if (p.model.startsWith("included-")) {
    const h = p.specs.height / 100, prism = p.model === "included-prism";
    const bottom = -h/2, sink = h-0.21;
    box(0xba7442,0,0,bottom+0.025,0.39,0.39,0.05);
    if (prism) {
      each(32,i=>box(alu,0,(i-15.5)*0.028,-0.06,0.94,0.012,sink-0.09));
      for (const side of signs) each(4,i=>disc(0xb67440,0.38*side,(i-1.5)*0.2,-0.085,0.032,sink));
    } else {
      disc(steel,0,0,-0.08,0.18,sink-0.05,"z",40);
      each(60,i=>{
        const a=i*pi/30;
        box(alu,0.29*Math.cos(a),0.29*Math.sin(a),-0.08,0.27,0.013,sink-0.05,0,a);
      });
      for(const x of signs) for(const y of signs) {
        const intel=p.model==="included-rm2";
        const dx=x*(intel?0.39:0.45),dy=y*(intel?0.39:0.27);
        disc(carbon,dx,dy,-0.05,0.054,sink);
        screw(dx,dy,sink/2-0.05);
      }
    }
    return;
  }
  const s = p.specs;
  if (s.radiator) {
    const span = s.radiator / 100;
    const rad = radiatorSize(p);
    ventPanel("y", c, [0, 0, 0], [rad.length/100, rad.thickness/100, rad.width/100], [0, 0, span, 1.1], false);
    const fins = Math.round(span * 32);
    each(fins, i => box(alloy, (i + 0.5) * span / fins - span / 2, 0, 0, 0.009, 0.224, 1.1));
    each(6, i => box(dark, 0, 0, -0.5 + i * 0.2, span, 0.244, 0.028));
    box(dark, 0, 0, 0.598, span - 0.08, 0.169, 0.025);
    each(35, (i) =>
      box(
        alloy,
        -span / 2 + 0.095 + (i * (span - 0.19)) / 34,
        0,
        0.619,
        0.014,
        0.142,
        0.025,
      ),
    );
    for (const side of signs)
      for (const x of [-1, 1]) screw((x * span) / 2, 0.075 * side, 0.62, 0.019);
  } else {
    const h = s.height / 100;
    const pipes = p.name.includes("A510") ? 5 : 4;
    const spread = p.name.includes("A510") ? 0.61 : p.name.includes("A410") ? 0.53 : 0.48;
    for (const side of signs) each(pipes, i => {
      const y = -0.4 + i * 0.8/(pipes-1);
      disc(p.color === "White" ? alu : steel, side*spread*0.33, y, h/2, 0.032, 0.048);
    });
    each(37, (i) =>
      box(
        i % 3 ? c : alloy,
        (i / 36 - 0.5) * (spread - 0.04),
        0,
        0,
        0.008,
        1.161,
        h - 0.127,
      ),
    );
    box(c, 0, 0, h / 2 - 0.03, spread, 1.2, 0.055, 0.022);
    for (const side of signs)
      each(5, (i) =>
        box(steel, side * 0.243, -0.49 + i * 0.245, 0, 0.018, 0.034, h - 0.095),
      );
  }
}
function fan(p, c) {
  const outline = new T.Shape();
  outline.moveTo(-0.94, -1);
  outline.lineTo(0.94, -1);
  outline.lineTo(1, -0.94);
  outline.lineTo(1, 0.94);
  outline.lineTo(0.94, 1);
  outline.lineTo(-0.94, 1);
  outline.lineTo(-1, 0.94);
  outline.lineTo(-1, -0.94);
  outline.closePath();
  const bore = new T.Path();
  bore.absarc(0, 0, 0.929, 0, pi * 2, true);
  outline.holes.push(bore);
  add(
    new T.ExtrudeGeometry(outline, {
      depth: p.name.includes("Flex") ? 0.36 : 0.306,
      bevelEnabled: false,
      curveSegments: 24,
    }),
    c,
    0,
    0,
    p.name.includes("Flex") ? -0.257 : -0.203,
  );
  for (const i of signs)
    for (const j of signs) screw(0.859 * i, 0.859 * j, 0.105, 0.063);
  for (const a of [-pi / 4, pi / 4])
    box(c, 0, 0, -0.168, 2.383, 0.072, 0.048, 0, a);
}
const builders = {
  cases: chassis,
  motherboards: motherboard,
  gpus: graphics,
  psus: psu,
  cpus: cpu,
  ram: memory,
  storage: drive,
  coolers: cooling,
  fans: fan,
};
const models = missingOnly ? JSON.parse(readFileSync("src/three/models.json","utf8")) : {},
  assets = new Set();
for (const [category, parts] of Object.entries({...catalog,coolers:[...catalog.coolers,...bundledCoolers]}))
  for (const part of parts) {
    if (missingOnly && models[part.model]) continue;
    layers = {};
    builders[category](part, finishes[part.color] ?? 0x20232d);
    const scene = new T.Scene();
    for (const [metal, geometry] of Object.entries(layers)) {
      const mesh = new T.Mesh(
        mergeGeometries(geometry),
        new T.MeshStandardMaterial({
          vertexColors: true,
          metalness: Number(metal),
          roughness: 0.36,
        }),
      );
      mesh.name = category + "-finish-" + metal;
      scene.add(mesh);
    }
    const data = Buffer.from(
      await new GLTFExporter().parseAsync(scene, { binary: true }),
    );
    const name =
      category +
      "-" +
      createHash("sha256").update(data).digest("hex").slice(0, 12) +
      ".glb";
    if (!assets.has(name)) writeFileSync(dir + name, data);
    assets.add(name);
    models[part.model] = {
      file: "/models/" + name,
      ...(category === "cases" ? { mm: dimensions[part.name] } : {}),
    };
  }
writeFileSync("src/three/models.json", JSON.stringify(models, null, 2));
console.log(
  assets.size,
  "shared GLBs for",
  Object.keys(models).length,
  "products",
);
