import test from "node:test";
import assert from "node:assert/strict";
import {catalog,showroom} from "../src/catalog.ts";
import {budgetBalance,budgetValue,exceedsLimit,projectedCost} from "../src/budgetLimits.ts";
import {check} from "../src/check.ts";
import {packDrives} from "../src/drives.ts";
import {includedCooler} from "../src/includedCoolers.ts";
test("optional peso cap supports exact limits and recovery from overspend",()=>{
  assert.equal(budgetValue("₱ 25,000"),25000);
  assert.equal(budgetValue(""),0);
  assert.equal(budgetValue("-500"),0);
  assert(!exceedsLimit(0,0,100));
  assert(!exceedsLimit(100,80,100));
  assert(exceedsLimit(100,80,101));
  assert(!exceedsLimit(100,140,120));
  assert(exceedsLimit(100,140,141));
});
test("budget projection credits replacements, duplicates and bundled savings",()=>{
  const [a,b]=catalog.storage;
  const build={...showroom,storage:packDrives([a,a])};
  const total=check(build).total;
  assert.equal(projectedCost(build,"storage",b,1),total-a.price+b.price);
  assert.equal(projectedCost(build,"storage",a,2),total+a.price);
  assert.equal(projectedCost(build,"ram",build.ram,1),total+build.ram.price);
  const cpu=catalog.cpus.find(c=>includedCooler(c));
  assert.equal(projectedCost({...build,cpus:cpu},"coolers",includedCooler(cpu)),total-build.coolers.price-showroom.cpus.price+cpu.price);
});

test("selection feedback reflects the current total and hides unlimited budgets",()=>{
  assert.equal(budgetBalance(0,500),"");
  assert.equal(budgetBalance(30000,8095),"₱21,905 left");
  assert.equal(budgetBalance(8095,8095),"₱0 left");
  assert.equal(budgetBalance(7000,8095),"₱1,095 over budget");
});
