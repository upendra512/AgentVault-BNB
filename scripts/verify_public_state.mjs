// Public observations only. Neither RPC client has access to a signer.
import {readFile} from "node:fs/promises";
import {Contract, JsonRpcProvider, FetchRequest, formatEther} from "ethers";
import {bscTestnet} from "@zama-fhe/sdk/chains";
import {testnetProvider} from "./testnet_rpc.mjs";

const d=JSON.parse(await readFile(new URL("../LIVE_TESTNET_DEPLOYMENT_2026-12-31.json",import.meta.url)));
const chain=bscTestnet.keyVerification.chain;
if(bscTestnet.id!==97||chain.id!==11155111||chain.network!=="https://ethereum-sepolia-rpc.publicnode.com")
  throw new Error("unexpected verification preset");
const request=new FetchRequest(chain.network);
request.timeout=60000;
const verifier=new JsonRpcProvider(request,undefined,{batchMaxCount:1});
const bsc=await testnetProvider();
try {
  if((await verifier.getNetwork()).chainId!==11155111n)throw new Error("wrong verifier chain");
  const kms=new Contract(chain.keyVerification.contract,[
    "function getActiveKeyId() view returns (uint256)",
    "function getActiveCrsId() view returns (uint256)",
    "function getVersion() view returns (string)"],verifier);
  const policy=new Contract(d.contract,[
    "function owner() view returns (address)","function agent() view returns (address)",
    "function configured() view returns (bool)","function epoch() view returns (uint256)",
    "function paused() view returns (bool)","function recipientAllowed(address) view returns (bool)"
  ],bsc);
  const [block,vBlock]=await Promise.all([bsc.getBlockNumber(),verifier.getBlockNumber()]);
  const opts={blockTag:block},vOpts={blockTag:vBlock};
  const [owner,agent,configured,epoch,paused,listed,code,receipt,keyId,crsId,version]=await Promise.all([
    policy.owner(opts),policy.agent(opts),policy.configured(opts),policy.epoch(opts),
    policy.paused(opts),policy.recipientAllowed(d.agent,opts),bsc.getCode(d.contract,block),
    bsc.getTransactionReceipt(d.receipts[1].hash),
    kms.getActiveKeyId(vOpts),kms.getActiveCrsId(vOpts),kms.getVersion(vOpts)]);
  if(owner!==d.owner||agent!==d.agent||code==="0x"||(code.length-2)/2!==d.runtimeBytecodeBytes||
    receipt?.status!==1||receipt.contractAddress!==d.contract||receipt.blockNumber!==d.receipts[1].block||
    keyId===0n||crsId===0n)throw new Error("public evidence mismatch");
  const accounts=await Promise.all([owner,agent].map(async address=>({
    address,nonce:await bsc.getTransactionCount(address,block),balanceTBNB:formatEther(await bsc.getBalance(address,block))
  })));
  console.log(JSON.stringify({broadcast:false,host:{chainId:97,block,contract:d.contract,
    deployment:receipt.hash,bytecodeBytes:(code.length-2)/2,configured,epoch:String(epoch),
    paused,agentListed:listed,accounts},keyRegistry:{chainId:chain.id,block:vBlock,
    address:chain.keyVerification.contract,version,activeKeyId:String(keyId),activeCrsId:String(crsId)},
    scope:"Read-only BSC state and Sepolia registry observations. No decryption or transaction."},null,2));
}finally{verifier.destroy();bsc.destroy();}
