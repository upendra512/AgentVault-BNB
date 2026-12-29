import {test} from "node:test";
import assert from "node:assert/strict";
import {encrypt64,newBudget} from "./fhe_roundtrip.mjs";
const address="0x"+"2".repeat(40),user="0x"+"3".repeat(40),handle="0x"+"4".repeat(64);
test("contract-bound multi-input encryption uses uint64",async()=>{
  const sdk={encrypt:async args=>{assert.equal(args.contractAddress,address);assert.equal(args.userAddress,user);
    assert.deepEqual(args.values,[{value:100n,type:"euint64"},{value:40n,type:"euint64"}]);
    return {encryptedValues:[handle,handle],inputProof:"0x0102"};}};
  assert.equal((await encrypt64(sdk,address,user,[100n,40n])).encryptedValues.length,2);
});
test("reject overflow and malformed sponsor responses",async()=>{
  await assert.rejects(encrypt64({},address,user,[1n<<64n]));
  await assert.rejects(encrypt64({encrypt:async()=>({encryptedValues:[handle],inputProof:"0x"})},address,user,[1n]));
  await assert.rejects(encrypt64({encrypt:async()=>{throw new Error("must not call")}},address,user,[]));
});
test("cumulative fee cap retains all reservations",()=>{
  const b=newBudget(10n);b.reserve(4n);b.reserve(6n);
  assert.equal(b.remaining(),0n);assert.throws(()=>b.reserve(1n));
});
