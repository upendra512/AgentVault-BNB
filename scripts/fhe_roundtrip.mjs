// Real Zama SDK adapter for the confidential allowance. Testnet only.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { deploymentGuard } from "./deploy_testnet.mjs";

import {rpcUrl,testnetProvider} from "./testnet_rpc.mjs";
const UINT64_MAX=(1n<<64n)-1n;
const isHandle=(v)=>typeof v==="string" && /^0x[0-9a-f]{64}$/i.test(v) && !/^0x0+$/i.test(v);
const isProof=(v)=>typeof v==="string" && /^0x(?:[0-9a-f]{2})+$/i.test(v);
const isAddr=(v)=>typeof v==="string" && /^0x[0-9a-f]{40}$/i.test(v) && !/^0x0{40}$/i.test(v);

export async function encrypt64(sdk,contractAddress,userAddress,values) {
  if (!isAddr(contractAddress)||!isAddr(userAddress)||!Array.isArray(values)||values.length<1||values.length>2||
      Array.from(values).some(v=>typeof v!=="bigint"||v<0n||v>UINT64_MAX)) throw new Error("invalid encryption input");
  const result=await sdk.encrypt({values:values.map(value=>({value,type:"euint64"})),contractAddress,userAddress});
  if (!Array.isArray(result?.encryptedValues)||result.encryptedValues.length!==values.length||
      !Array.from(result.encryptedValues).every(isHandle)||!isProof(result.inputProof)) throw new Error("unexpected SDK proof");
  return result;
}

export async function openSDK(signer) {
  if ((await signer.provider.getNetwork()).chainId!==97n) throw new Error("BSC testnet only");
  const {createConfig}=await import("@zama-fhe/sdk/ethers");
  const {ZamaSDK,memoryStorage}=await import("@zama-fhe/sdk");
  const {node}=await import("@zama-fhe/sdk/node");
  const {bscTestnet}=await import("@zama-fhe/sdk/chains");
  if (bscTestnet?.id!==97) throw new Error("published SDK lacks BSC testnet preset");
  const chain={...bscTestnet,network:rpcUrl()};
  return new ZamaSDK(createConfig({chains:[chain],signer,storage:memoryStorage,relayers:{[chain.id]:node()}}));
}

export function newBudget(cap) {
  if (typeof cap!=="bigint"||cap<=0n) throw new Error("explicit positive testnet gas cap required");
  return {
    remaining:()=>cap,
    reserve(amount) {if (typeof amount!=="bigint"||amount<=0n||amount>cap) throw new Error("cumulative cap exceeded");cap-=amount;}
  };
}

async function send(contract,method,args,signer,other,budget) {
  const chainId=(await signer.provider.getNetwork()).chainId;
  const fn=contract.connect(signer).getFunction(method);
  const gasLimit=(await fn.estimateGas(...args))*120n/100n;
  const {gasPrice}=await signer.provider.getFeeData();
  const options=deploymentGuard({chainId,owner:signer.address,agent:other.address,gasLimit,gasPrice,
    balance:await signer.provider.getBalance(signer.address),cap:budget.remaining(),broadcast:true});
  budget.reserve(gasLimit*gasPrice); // retain on ambiguous failure
  const tx=await fn(...args,options);
  console.error(JSON.stringify({stage:"policy-submitted",method,transactionHash:tx.hash}));
  const receipt=await tx.wait(1,120000);
  if(!receipt||receipt.status!==1||receipt.hash!==tx.hash||receipt.from!==signer.address||
     receipt.to!==await contract.getAddress()||!Number.isSafeInteger(receipt.blockNumber)||receipt.blockNumber<=0)
    throw new Error("transaction not verified");
  return receipt;
}

// Never accept an uninitialized handle as a denial. The SDK maps a zero handle
// to plaintext zero without contacting the relayer.
export async function decryptReservation(sdk,address,decision,balance) {
  if(!isAddr(address)||![decision,balance].every(isHandle)||decision.toLowerCase()===balance.toLowerCase())
    throw new Error("invalid reservation handles");
  const inputs=[decision,balance].map(encryptedValue=>({encryptedValue,contractAddress:address}));
  const values=await sdk.decryption.decryptValues(inputs);
  if(!values||!Object.hasOwn(values,decision)||!Object.hasOwn(values,balance))
    throw new Error("incomplete owner decryption");
  return [values[decision],values[balance]];
}

// Bounded live relayer probe: no chain transactions and no owner key reuse.
export async function proofMatrix(sdk,contractAddress,userAddress) {
  const cases=[[0n],[UINT64_MAX],[100n,40n]];
  const rows=[];
  for (const values of cases) {
    const start=performance.now();
    const result=await encrypt64(sdk,contractAddress,userAddress,values);
    rows.push({case:values.length===2?"paired-allowance":values[0]===0n?"zero":"uint64-max",
      handles:result.encryptedValues.length,proofBytes:(result.inputProof.length-2)/2,
      elapsedMs:Math.round(performance.now()-start)});
  }
  return {chainId:97,mode:"testnet-relayer-proof-matrix",deployed:false,broadcast:false,rows};
}

async function proofOnly(matrix=false) {
  const {Wallet,JsonRpcProvider,getCreateAddress}=await import("ethers");
  const provider=await testnetProvider();
  // Ephemeral, unfunded test-only signer; never broadcasts, never logged.
  const signer=Wallet.createRandom().connect(provider);
  const predicted=getCreateAddress({from:signer.address,nonce:0});
  const sdk=await openSDK(signer);
  try {
    if(matrix) { console.log(JSON.stringify(await proofMatrix(sdk,predicted,signer.address)));return; }
    const start=performance.now();
    const result=await encrypt64(sdk,predicted,signer.address,[100n,40n]);
    console.log(JSON.stringify({chainId:97,mode:"testnet-relayer-proof-only",deployed:false,
      encryptedHandleCount:result.encryptedValues.length,proofBytes:(result.inputProof.length-2)/2,
      elapsedMs:Math.round(performance.now()-start),broadcast:false}));
  } finally {await sdk.terminate();provider.destroy();}
}

export async function requireRevert(call,expectedSelector) {
  try {await call();}
  catch(error) {
    if(error?.code==="CALL_EXCEPTION" && (!expectedSelector ||
       (typeof error.data==="string" && error.data.toLowerCase()===expectedSelector.toLowerCase()))) return true;
    throw error; // A timeout or other provider error is not proof of rejection.
  }
  throw new Error("expected policy rejection");
}

export function verifyPolicyResult(decision,balance,expected,remaining) {
  if(![true,false,0n,1n].includes(decision)||typeof balance!=="bigint"||
     ((decision===true||decision===1n)!==expected)||balance!==remaining)
    throw new Error("FHE policy mismatch");
}

async function roundTrip(address,abiPath) {
  const {Wallet,JsonRpcProvider,Contract,getAddress,randomBytes,hexlify}=await import("ethers");
  const provider=await testnetProvider();
  if ((await provider.getNetwork()).chainId!==97n) throw new Error("wrong chain");
  const ownerKey=process.env.TESTNET_DEPLOYER_PRIVATE_KEY,agentKey=process.env.TESTNET_AGENT_PRIVATE_KEY;
  if(!ownerKey||!agentKey||!process.env.MAX_TESTNET_WEI) throw new Error("dedicated test-only signers and cap required");
  const owner=new Wallet(ownerKey,provider),agent=new Wallet(agentKey,provider);
  const cap=BigInt(process.env.MAX_TESTNET_WEI);
  if(cap>30000000000000000n) throw new Error("testnet cap exceeds hard limit");
  const budget=newBudget(cap);
  address=getAddress(address);
  if(await provider.getCode(address)==="0x") throw new Error("not deployed");
  const abi=JSON.parse(await readFile(abiPath,"utf8"));
  const c=new Contract(address,abi,owner);
  if((await c.owner()).toLowerCase()!==owner.address.toLowerCase()||
    (await c.agent()).toLowerCase()!==agent.address.toLowerCase()||await c.configured())
    throw new Error("round trip requires fresh contract and correct dedicated roles");
  const ownerSDK=await openSDK(owner),agentSDK=await openSDK(agent);
  const txs=[], rejections=[], outcomes=[];
  try {
    const initial=await encrypt64(ownerSDK,address,owner.address,[100n,40n]);
    txs.push((await send(c,"configure",[1n,...initial.encryptedValues,initial.inputProof],owner,agent,budget)).hash);
    txs.push((await send(c,"setRecipient",[agent.address,true],owner,agent,budget)).hash);
    for(const [amount,expected,expectedRemaining] of [[25n,true,75n],[50n,false,75n]]) {
      const enc=await encrypt64(agentSDK,address,agent.address,[amount]);
      const nonce=hexlify(randomBytes(32));
      const id=await c.requestId(1n,agent.address,nonce,enc.encryptedValues[0]);
      const args=[1n,agent.address,nonce,enc.encryptedValues[0],enc.inputProof];
      const receipt=await send(c,"reserve",args,agent,owner,budget);
      txs.push(receipt.hash);
      const at={blockTag:receipt.blockNumber};
      const [consumed,used,decisionHandle,balanceHandle]=await Promise.all([
        c.consumed(id,at),c.usedNonce(1n,nonce,at),c.getDecision(id,at),c.getRemaining(at)]);
      if(!consumed||!used)throw new Error("reservation not consumed");
      const [decision,balance]=await decryptReservation(ownerSDK,address,decisionHandle,balanceHandle);
      verifyPolicyResult(decision,balance,expected,expectedRemaining);
      outcomes.push({amount:String(amount),allowed:decision===true||decision===1n,remaining:String(balance)});
      await requireRevert(()=>c.connect(agent).reserve.staticCall(...args),c.interface.getError("InvalidRequest").selector);
      rejections.push("consumed-reservation replay");
      await requireRevert(()=>c.connect(owner).reserve.staticCall(...args),c.interface.getError("Unauthorized").selector);
      rejections.push("non-agent sender");
    }
    console.log(JSON.stringify({chainId:97,mode:"verified-roundtrip",address,transactions:txs,
      expectedPolicyCases:2,outcomes,verified:true,staticRejections:rejections,remainingBudgetWei:budget.remaining().toString()}));
  } finally {await ownerSDK.terminate();await agentSDK.terminate();provider.destroy();}
}

if (process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const args=process.argv.slice(2);
  const job=args.length===1&&args[0]==="--proof-only" ? proofOnly() :
    args.length===1&&args[0]==="--proof-matrix" ? proofOnly(true) :
    args.length===3&&args[0]==="--broadcast-roundtrip" ? roundTrip(args[1],args[2]) :
    Promise.reject(new Error("explicit proof-only or testnet roundtrip mode required"));
  // The SDK/native WASM worker may retain an event-loop handle after terminating.
  // The completed CLI promise is authoritative; flush output before an explicit
  // process exit, and never treat a rejected operation as successful.
  job.then(()=>process.stdout.write("",()=>process.exit(0)),
    e=>process.stderr.write("FHE operation stopped: "+e.name+"\n",()=>process.exit(1)));
}
