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

import {requireRevert,verifyPolicyResult} from "./fhe_roundtrip.mjs";
test("an unexpected decision cannot pass as an encrypted denial",()=>{
  verifyPolicyResult(true,75n,true,75n);
  verifyPolicyResult(0n,75n,false,75n);
  for(const decision of [2n,null,undefined,"false",true])
    assert.throws(()=>verifyPolicyResult(decision,75n,false,75n));
  assert.throws(()=>verifyPolicyResult(false,25n,false,75n));
});
test("replay and unauthorized probes must return the exact expected error",async()=>{
  const fail=data=>async()=>{throw {code:"CALL_EXCEPTION",data}};
  await requireRevert(fail("0x12345678"),"0x12345678");
  for(const bad of [undefined,"0x","0x12345679","0x1234567800"])
    await assert.rejects(()=>requireRevert(fail(bad),"0x12345678"));
});

import {decryptReservation} from "./fhe_roundtrip.mjs";
test("owner decrypts both contract-bound handles in a single request",async()=>{
  const second="0x"+"5".repeat(64);
  const sdk={decryption:{decryptValues:async inputs=>{
    assert.deepEqual(inputs,[handle,second].map(encryptedValue=>({encryptedValue,contractAddress:address})));
    return {[second]:75n,[handle]:false};
  }}};
  assert.deepEqual(await decryptReservation(sdk,address,handle,second),[false,75n]);
});
test("uninitialized, identical or missing handles cannot masquerade as a denial",async()=>{
  const zero="0x"+"0".repeat(64),second="0x"+"5".repeat(64);
  let calls=0;
  const sdk={decryption:{decryptValues:async()=>{calls++;return {[handle]:false};}}};
  for(const pair of [[zero,second],[handle,zero],[handle,handle],[undefined,second]])
    await assert.rejects(decryptReservation(sdk,address,...pair),/invalid reservation/);
  assert.equal(calls,0);
  await assert.rejects(decryptReservation(sdk,address,handle,second),/incomplete/);
});
test("sparse or zero SDK output aborts before any policy call",async()=>{
  for(const encryptedValues of [new Array(1),["0x"+"0".repeat(64)]]){
    const sdk={encrypt:async()=>({encryptedValues,inputProof:"0xff"})};
    await assert.rejects(encrypt64(sdk,address,user,[25n]),/unexpected SDK proof/);
  }
});
