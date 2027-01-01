import {test} from "node:test";
import assert from "node:assert/strict";
import {availableCatalog as catalog} from "../src/catalog.ts";
import {check} from "../src/check.ts";
import {boardSize} from "../src/hardware.ts";
import {defaults, minimumQuote, recommend} from "../src/recommend.ts";

for (const [name, socket, DDR, slots, maxGB] of [
  ["A520M K V2", "AM4", 4, 2, 64],
  ["B550M K", "AM4", 4, 4, 128],
  ["B650M-AYW WiFi", "AM5", 5, 2, 96],
  ["B840M Eagle WiFi6", "AM5", 5, 2, 128],
  ["Prime B650M-A II", "AM5", 5, 4, 192],
  ["H610M-HDV/M.2+ D5", "LGA1700", 5, 2, 96],
  ["H810M K", "LGA1851", 5, 2, 128],
]) test("Budget motherboard · " + name, () => {
  const board = catalog.motherboards.find(p => p.name === name);
  assert.deepEqual(board.specs, {m2Slots:["A520M K V2","H610M-HDV/M.2+ D5","H810M K"].includes(name)?1:2,sataPorts:4,format:"Micro-ATX",socket,DDR,slots,maxGB,families:board.specs.families});
  assert(boardSize(board).socketOffset + 55 + (slots-1)*8.3 + 4 < boardSize(board).width);
  const q = {...defaults,use:"Office & school",gpu:"Integrated",locks:{motherboards:board.id}};
  const budget = minimumQuote(q).total;
  assert(Number.isFinite(budget));
  const {results} = recommend({...q,budget});
  assert(results.length);
  for (const {pc,combined} of results) {
    assert.equal(pc.motherboards.id,board.id);
    assert.equal(combined,budget);
    assert(!pc.gpus && check(pc).ok);
    assert(!check({...pc,ram:catalog.ram.find(p=>p.specs.DDR!==DDR)}).ok);
    assert(!check({...pc,cpus:catalog.cpus.find(p=>p.specs.socket!==socket)}).ok);
    assert(!check(pc).warnings.some(w=>w.includes("2803")));
  }
});
