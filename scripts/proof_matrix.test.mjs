import {test} from "node:test";
import assert from "node:assert/strict";
import {proofMatrix} from "./fhe_roundtrip.mjs";
const CONTRACT="0x"+"1".repeat(40), OWNER="0x"+"2".repeat(40);
test("matrix checks both uint64 boundaries and paired inputs without publishing handles",async()=>{
  const calls=[];
  const sdk={encrypt:async(o)=>{calls.push(o);return {encryptedValues:o.values.map(()=>"0x"+"1".repeat(64)),inputProof:"0xabcd"};}};
  const r=await proofMatrix(sdk,CONTRACT,OWNER);
  assert.deepEqual(calls.map(c=>c.values.map(v=>v.value)),[[0n],[(1n<<64n)-1n],[100n,40n]]);
  assert.deepEqual(r.rows.map(c=>c.handles),[1,1,2]);
  assert.equal(r.broadcast,false);assert.equal(r.deployed,false);
  assert.equal(JSON.stringify(r).includes("0x"),false);
});
test("malformed proof aborts the matrix before further requests",async()=>{
  let n=0; const sdk={encrypt:async()=>{n++;return {encryptedValues:["0x01"],inputProof:"0x00"};}};
  await assert.rejects(proofMatrix(sdk,CONTRACT,OWNER)); assert.equal(n,1);
});
