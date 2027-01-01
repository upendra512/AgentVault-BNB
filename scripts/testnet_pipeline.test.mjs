import {test} from "node:test";
import assert from "node:assert/strict";
import {remainingBudget,verifyRoundTrip,agentTopupPlan} from "./testnet_pipeline.mjs";
import {requireRevert} from "./fhe_roundtrip.mjs";
const addr="0x"+"1".repeat(40),hash="0x"+"2".repeat(64);
const dep={chainId:97,broadcast:true,address:addr,transactionHash:hash,reservedWei:"25"};
test("deployment reservation reduces the single cap",()=>{
  assert.equal(remainingBudget(100n,dep),75n);
  for(const bad of [{...dep,chainId:56},{...dep,reservedWei:"100"},{...dep,reservedWei:"0"},{...dep,broadcast:false}])
    assert.throws(()=>remainingBudget(100n,bad));
});
function validResult() {
  return {chainId:97,mode:"verified-roundtrip",verified:true,address:addr,
    transactions:["3","4","5","6"].map(x=>"0x"+x.repeat(64)),expectedPolicyCases:2,
    outcomes:[{amount:"25",allowed:true,remaining:"75"},{amount:"50",allowed:false,remaining:"75"}],
    staticRejections:["consumed-reservation replay","non-agent sender","consumed-reservation replay","non-agent sender"],remainingBudgetWei:"40"};
}
test("roundtrip requires unique receipts, actual matching address and bounded remaining cap",()=>{
  const r=validResult();
  assert.equal(verifyRoundTrip(dep,r,75n),true);
  assert.throws(()=>verifyRoundTrip(dep,{...r,outcomes:[]},75n));
  assert.throws(()=>verifyRoundTrip(dep,{...r,outcomes:[r.outcomes[0],{...r.outcomes[1],remaining:"25"}]},75n));
  assert.throws(()=>verifyRoundTrip(dep,{...r,staticRejections:["a","b","c","d"]},75n));
  assert.throws(()=>verifyRoundTrip(dep,{...r,remainingBudgetWei:"76"},75n));
  assert.throws(()=>verifyRoundTrip(dep,{...r,transactions:[hash,hash,hash,hash]},75n));
});
test("only explicit contract revert counts as a policy rejection",async()=>{
  assert.equal(await requireRevert(async()=>{throw {code:"CALL_EXCEPTION"}}),true);
  await assert.rejects(()=>requireRevert(async()=>{}));
  await assert.rejects(()=>requireRevert(async()=>{throw new Error("RPC timeout")}));
});

test("agent funding uses only valueless BSC testnet tokens and preserves execution reserves",()=>{
  const p={chainId:97n,ownerBalance:50000000000000000n,agentBalance:0n,gasPrice:100000000n,cap:30000000000000000n};
  assert.equal(agentTopupPlan(p).value,3000000000000000n);
  assert.equal(agentTopupPlan({...p,agentBalance:3000000000000000n}),null);
  assert.throws(()=>agentTopupPlan({...p,chainId:56n}));
  assert.throws(()=>agentTopupPlan({...p,ownerBalance:1n}));
});

test("policy hashes are distinct from each other and from deployment across hex casing",()=>{
  const r=validResult(), a="0x"+"ab".repeat(32), b="0x"+"AB".repeat(32);
  for(const pair of [[a,b],[a,hash],[a,"0x"+"0".repeat(64)],[a,[b]]]){
    const transactions=[...pair,...r.transactions.slice(2)];
    assert.throws(()=>verifyRoundTrip(dep,{...r,transactions},75n),/incomplete/);
  }
  assert.throws(()=>verifyRoundTrip({...dep,transactionHash:a},{...r,transactions:[b,...r.transactions.slice(1)]},75n));
});

test("a verified run requires a real deployment and a positive gas reservation",()=>{
  const r=validResult();
  for(const patch of [{broadcast:false},{chainId:1},{transactionHash:""},{reservedWei:"0"}])
    assert.throws(()=>verifyRoundTrip({...dep,...patch},r,75n));
  for(const remainingBudgetWei of ["75","040","-1"])
    assert.throws(()=>verifyRoundTrip(dep,{...r,remainingBudgetWei},75n));
  assert.throws(()=>verifyRoundTrip(dep,r,75));
  assert.equal(verifyRoundTrip(dep,{...r,remainingBudgetWei:"0"},75n),true);
});

test("missing array entries cannot pass evidence validation",()=>{
  for(const key of ["transactions","staticRejections","outcomes"]){
    const r=validResult();
    delete r[key][0];
    assert.throws(()=>verifyRoundTrip(dep,r,75n),/incomplete/);
  }
});
