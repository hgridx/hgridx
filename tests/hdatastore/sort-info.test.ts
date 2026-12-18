import assert from "node:assert/strict";
import test from "node:test";
import {HGridXStore, type HGridXStoreSortInfo} from "../../src/index.js";

test("getSort exposes accepted descriptors in their actual priority order", () => {
  const store=new HGridXStore([{a:2,b:1},{a:1,b:2}]);
  assert.deepEqual(store.getSort(),[]);
  store.setSort([{bind: "missing"}, {bind: "unknown", direction: "desc"}, {bind: "b", direction: "desc"}, {bind: "a"}, {bind: "a", direction: "bad" as never}]);
  const expected: readonly HGridXStoreSortInfo[]=[{bind:"b",direction:"desc"},{bind:"a",direction:"asc"}];
  assert.deepEqual(store.getSort(),expected);
  assert.deepEqual([...store].map(row=>row?.b),[2,1]);
  store.setSort([{bind: "missing"}, {bind: "a", direction: "invalid" as never}]);assert.deepEqual(store.getSort(),[]);assert.equal(store.isSorted(),false);
  const empty=new HGridXStore([], {a:"number"});empty.setSort([{bind: "a", direction: "desc"}]);
  assert.deepEqual(empty.getSort(),[{bind:"a",direction:"desc"}]);assert.equal(empty.isSorted(),true);
});

test("getSort is a detached frozen snapshot and does not expose descriptor mutations", () => {
  const store=new HGridXStore([{a:2,b:1},{a:1,b:2}]);store.setSort([{bind: "a", direction: "asc"}]);
  const snapshot=store.getSort();
  assert.ok(Object.isFrozen(snapshot));assert.ok(Object.isFrozen(snapshot[0]));
  assert.notEqual(snapshot,store.getSort());assert.notEqual(snapshot[0],store.getSort()[0]);
  assert.equal(Reflect.set(snapshot[0],"bind","b"),false);
  assert.equal(Reflect.set(snapshot[0],"direction","desc"),false);
  assert.equal(Reflect.set(snapshot,"0",{bind:"b",direction:"desc"}),false);
  assert.throws(()=>Array.prototype.push.call(snapshot,{bind:"b",direction:"desc"}),TypeError);
  assert.deepEqual(store.getSort(),[{bind:"a",direction:"asc"}]);
  store.setSort([{bind: "b", direction: "desc"}]);assert.deepEqual(snapshot,[{bind:"a",direction:"asc"}]);
  assert.deepEqual(store.getSort(),[{bind:"b",direction:"desc"}]);
  store.resetSort();assert.deepEqual(store.getSort(),[]);assert.deepEqual(snapshot,[{bind:"a",direction:"asc"}]);
});

test("sort metadata survives filter changes and resets with reset or load", () => {
  const store=new HGridXStore([{a:2,b:1},{a:1,b:2}]);
  store.setSort([{bind: "b", direction: "desc"},{bind: "a", direction: "asc"}]);const snapshot=store.getSort();
  store.filterData(row=>row.a===1);assert.deepEqual(store.getSort(),snapshot);
  store.resetFilter();assert.deepEqual(store.getSort(),snapshot);
  store.reset();assert.deepEqual(store.getSort(),[]);
  store.setSort([{bind: "a"}]);store.loadData([{a:4,b:3}]);assert.deepEqual(store.getSort(),[]);
  assert.deepEqual(snapshot,[{bind:"b",direction:"desc"},{bind:"a",direction:"asc"}]);
});

test("sort metadata is final at immediate and batched notifications without getter notifications", () => {
  const store=new HGridXStore([{a:2,b:1},{a:1,b:2}]);
  const events:Array<{type:string;info:readonly HGridXStoreSortInfo[]}>=[];
  store.subscribe((_store,event)=>events.push({type:event.type,info:store.getSort()}));
  store.setSort([{bind: "a"}]);
  assert.deepEqual(events,[{type:"viewChanged",info:[{bind:"a",direction:"asc"}]}]);
  store.getSort();assert.equal(events.length,1);events.length=0;
  store.suspendEvents();store.setSort([{bind: "b", direction: "desc"}]);store.resetSort();store.setSort([{bind: "a", direction: "desc"},{bind: "b", direction: "asc"}]);
  assert.equal(events.length,0);assert.deepEqual(store.getSort(),[{bind:"a",direction:"desc"},{bind:"b",direction:"asc"}]);
  store.resumeEvents();
  assert.deepEqual(events,[{type:"batchChanged",info:[{bind:"a",direction:"desc"},{bind:"b",direction:"asc"}]}]);
  events.length=0;store.suspendEvents();store.loadData([{a:3,b:4}]);store.setSort([{bind: "b", direction: "desc"}]);store.resumeEvents();
  assert.deepEqual(events,[{type:"batchChanged",info:[{bind:"b",direction:"desc"}]}]);
});
