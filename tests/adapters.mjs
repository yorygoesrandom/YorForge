import test from "node:test";
import assert from "node:assert/strict";
import {adapters} from "../src/adapters.ts";
import {showroom,requiredKeys} from "../src/catalog.ts";
import {check} from "../src/check.ts";
import {toggleOwned} from "../src/ownership.ts";
import {encodeParts,decodeParts} from "../src/buildSession.ts";
import {completeBuild} from "../src/recommend.ts";

test("USB adapters are independent and never required for assembly",()=>{
  for(const extras of [{wifi:adapters.wifi},{bluetooth:adapters.bluetooth},adapters]){
    const pc={...showroom,...extras};
    assert.deepEqual(requiredKeys(pc),requiredKeys(showroom));
    assert.equal(check(pc).ok,true);
    assert.deepEqual(check(extras).missing,check({}).missing);
    assert.equal(check(pc).total,check(showroom).total+Object.values(extras).reduce((s,p)=>s+p.price,0));
  }
});
test("adapters survive local and shared builds with ownership local only",()=>{
  const pc={...showroom,...adapters,wifi:toggleOwned(adapters.wifi)};
  assert.deepEqual(decodeParts(encodeParts(pc,true),true),pc);
  assert.deepEqual(decodeParts(encodeParts(pc)),{...showroom,...adapters});
  assert.equal(check(pc).total,check(showroom).total+adapters.bluetooth.price);
  assert.equal(decodeParts(adapters.wifi.id+"."+adapters.wifi.id),null);
  assert.equal(decodeParts("!"+adapters.wifi.id),null);
});
test("auto complete reserves the adapter cost and respects the exact budget",()=>{
  const start={cpus:showroom.cpus,...adapters};
  const total=completeBuild({cpus:start.cpus},0).total+check(adapters).total;
  const result=completeBuild(start,total);
  assert.equal(result.total,total);
  assert.equal(result.pc.wifi,adapters.wifi);
  assert.equal(result.pc.bluetooth,adapters.bluetooth);
  assert.ok(completeBuild(start,total-1).error);
});
