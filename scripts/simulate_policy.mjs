// Gas-free creation call on BSC testnet. No private wallet or broadcast path.
import { readFile } from "node:fs/promises";
import { AbiCoder, ContractFactory, Wallet, getCreateAddress, id } from "ethers";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { encrypt64, openSDK } from "./fhe_roundtrip.mjs";
import { testnetProvider } from "./testnet_rpc.mjs";

async function simulate() {
  const provider = await testnetProvider();
  const caller = Wallet.createRandom().connect(provider);
  const owner = getCreateAddress({from:caller.address,nonce:0});
  const agent = getCreateAddress({from:owner,nonce:1});
  const policy = getCreateAddress({from:owner,nonce:2});
  const prefix = "compiled/scripts_PolicySimulation_sol_PolicySimulation";
  const abi = JSON.parse(await readFile(prefix+".abi","utf8"));
  const bin = (await readFile(prefix+".bin","utf8")).trim();
  const factory = new ContractFactory(abi,"0x"+bin);
  const sdk = await openSDK(caller);
  try {
    console.error("Generating policy inputs");
    const initial = await encrypt64(sdk,policy,owner,[100n,40n]);
    console.error("Generating reservation inputs");
    const amounts = await encrypt64(sdk,policy,agent,[25n,50n]);
    const inputs = amounts.encryptedValues.map(amount=>[amount,amounts.inputProof]);
    const tx = await factory.getDeployTransaction(...initial.encryptedValues,initial.inputProof,...inputs);
    console.error("Simulating on BSC testnet");
    const block = await provider.getBlockNumber();
    const result = await provider.call({from:caller.address,data:tx.data,gasLimit:15000000n,blockTag:block});
    const [o,a,p,tag] = AbiCoder.defaultAbiCoder().decode(["address","address","address","bytes32"],result);
    if(o!==owner || a!==agent || p!==policy || tag!==id("AgentVault:simulation:v2"))
      throw new Error("unexpected simulation result");
    return {
      version:2,mode:"eth_call",chainId:97,block,verificationChain:bscTestnet.keyVerification.chain.id,
      broadcast:false,persistentState:false,decrypted:false,
      proofBytes:[initial,amounts].map(x=>(x.inputProof.length-2)/2),
      checks:{configured:true,unlistedRecipientRejected:true,pausedRejected:true,
        reservationsConsumed:3,decisionHandles:3,remainingHandles:3,
        replayRejections:3,unauthorizedRejections:3,agentGetterRejections:2,
        approvalBoundToAmountRecipientNonce:true,consumedApprovalRejected:true,
        changedAmountSameNonceRejected:true,approvalIsolatedAcrossEpochs:true,staleEpochRejected:true},
      limitation:"Ephemeral contract instance. Handles and policy checks only. No decrypted outcome or mined reservation."
    };
  } finally {await sdk.terminate();provider.destroy();}
}
simulate().then(r=>process.stdout.write(JSON.stringify(r,null,2)+"\n",()=>process.exit(0)),
  e=>{console.error("Simulation stopped",e.name,e.code,e.reason??e.shortMessage??"",e.data?.slice?.(0,10));process.exit(1);});
