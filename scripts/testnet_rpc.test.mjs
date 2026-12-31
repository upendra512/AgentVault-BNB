import test from "node:test";
import assert from "node:assert/strict";
import {OFFICIAL_TESTNET_RPCS,rpcUrl} from "./testnet_rpc.mjs";
test("only exact documented BSC testnet RPC origins allowed",()=>{
 for(const endpoint of OFFICIAL_TESTNET_RPCS)assert.equal(rpcUrl(endpoint),endpoint);
 for(const endpoint of ["https://bsc-dataseed.bnbchain.org","https://example.org","https://bsc-testnet.bnbchain.org.attacker.org","http://bsc-testnet.bnbchain.org","https://bsc-testnet.bnbchain.org/"])assert.throws(()=>rpcUrl(endpoint));
});
