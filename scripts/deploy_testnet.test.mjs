import { test } from "node:test";
import assert from "node:assert/strict";
import { deploymentGuard } from "./deploy_testnet.mjs";
const valid={chainId:97n,owner:"0x"+"1".repeat(40),agent:"0x"+"2".repeat(40),gasLimit:100000n,gasPrice:1000000000n,balance:1000000000000000n,cap:1000000000000000n,broadcast:true};
test("testnet only, sends zero value",()=>assert.equal(deploymentGuard(valid).value,0n));
test("mainnet, missing opt-in, invalid agent and excess budget refused",()=>{
  for(const change of [{chainId:56n},{broadcast:false},{agent:valid.owner},{agent:"0x"+"0".repeat(40)},{cap:10n},{balance:10n},{gasPrice:10000000001n}])
    assert.throws(()=>deploymentGuard({...valid,...change}));
});
