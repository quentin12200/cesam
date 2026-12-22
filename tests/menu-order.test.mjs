import {test} from "node:test";
import assert from "node:assert/strict";
import {normalizeMenuOrder, moveMenuItem} from "../lib/menu-order.ts";

const groups = [{title:"Troupeau",links:[{href:"/a"},{href:"/b"}]},{title:"Santé",links:[{href:"/c"},{href:"/d"}]}];
test("saved order preserves all valid links and appends future entries",()=>{
  assert.deepEqual(normalizeMenuOrder(groups,{groups:["Santé","obsolete","Santé"],links:{"Santé":["/d","/d","/x"]}}),
    {groups:["Santé","Troupeau"],links:{Troupeau:["/a","/b"],"Santé":["/d","/c"]}});
});
test("invalid or absent storage restores defaults",()=>{
  for(const saved of [null,42,"invalid",{groups:{},links:{Troupeau:3}}]){
    assert.deepEqual(normalizeMenuOrder(groups,saved),{groups:["Troupeau","Santé"],links:{Troupeau:["/a","/b"],"Santé":["/c","/d"]}});
  }
});
test("reorder in either direction without mutation or losing entries",()=>{
  const items=["a","b","c"];
  assert.deepEqual(moveMenuItem(items,"a","c"),["b","c","a"]);
  assert.deepEqual(moveMenuItem(items,"c","a"),["c","a","b"]);
  assert.deepEqual(items,["a","b","c"]);
  assert.equal(moveMenuItem(items,"a","unknown"),items);
});
