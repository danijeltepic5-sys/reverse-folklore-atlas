import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {overviewSize,fetchOverview} from "../src/overview.mjs";
const root=new URL("../assets/overview/",import.meta.url);
const manifest=JSON.parse(await readFile(new URL("manifest.json",root),"utf8"));
const originals=(await readFile(new URL("../../iae-assets-1.js",import.meta.url),"utf8")).split("\n");
const fake=async url=>({ok:true,json:async()=>manifest,text:async()=>readFile(new URL(url.pathname.split("/").pop(),root),"utf8")});
for(const [i,size] of [1024,2048,4096].entries()){
 const expected=originals[i+1].trim().match(/"([^"]+)";$/)[1];
 assert.equal(await fetchOverview(root,size,fake),expected);
}
assert.equal(overviewSize(1,8192,8),1024);
assert.equal(overviewSize(2,8192,8),2048);
assert.equal(overviewSize(5,8192,8),4096);
assert.equal(overviewSize(5,8192,8,true),2048);
assert.equal(overviewSize(5,8192,2),1024);
assert.equal(overviewSize(5,8192,8,false,false),1024);
assert.equal(overviewSize(5,512,8),0);
assert.equal(overviewSize(5,8192,0),2048);
await assert.rejects(fetchOverview(root,1024,async()=>({ok:true,json:async()=>manifest,text:async()=>""})));
await assert.rejects(fetchOverview(root,1024,async()=>({ok:false})));
console.log("Original overview assets and fallback selection verified.");
