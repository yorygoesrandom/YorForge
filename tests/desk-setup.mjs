import test from "node:test";
import assert from "node:assert/strict";
import {showroom,requiredKeys} from "../src/catalog.ts";
import {withDesk,restoreDesk} from "../src/deskSetup.ts";
import {adapters} from "../src/adapters.ts";
import {completeBuild} from "../src/recommend.ts";
import {check} from "../src/check.ts";
import {encodeParts,decodeParts} from "../src/buildSession.ts";
import desk from "../src/data/desk.json" with {type:"json"};

const items=["Monitor","Keyboard","Mouse","Headset"].map(t=>desk.find(p=>p.type===t));
test("desk items persist by catalog ID without changing tower fit, power or completion",()=>{
  const tower={...showroom,...adapters};
  const pc=withDesk(tower,items);
  assert.deepEqual(restoreDesk(pc.desk.id),pc.desk);
  assert.deepEqual(decodeParts(encodeParts(pc,true),true),pc);
  assert.deepEqual(decodeParts(encodeParts(pc)),pc);
  assert.deepEqual(requiredKeys(pc),requiredKeys(tower));
  assert.equal(check(pc).watts,check(tower).watts);
  assert.equal(check(pc).total,check(tower).total+items.reduce((s,p)=>s+p.price,0));
  assert.deepEqual(withDesk(pc,[]),tower);
});
test("bundled inputs round-trip and invalid or duplicate accessory IDs fail",()=>{
  const combo=desk.find(p=>p.type==="Keyboard + mouse");
  const pc=withDesk(showroom,[items[0],combo]);
  assert.deepEqual(decodeParts(encodeParts(pc)),pc);
  assert.notEqual(encodeParts(pc),encodeParts(showroom));
  assert.equal(restoreDesk("desk-invalid"),undefined);
  assert.equal(restoreDesk(withDesk({},[combo,combo]).desk.id),undefined);
});
test("completion preserves the desk and reserves its exact cost",()=>{
  const base={cpus:showroom.cpus};
  const pc=withDesk(base,items);
  const total=completeBuild(base,0).total+pc.desk.price;
  assert.deepEqual(completeBuild(pc,total).pc.desk,pc.desk);
  assert.ok(completeBuild(pc,total-1).error);
});
