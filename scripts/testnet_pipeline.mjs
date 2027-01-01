// Orchestrate one testnet-only deployment and encrypted roundtrip with one cap.
// The local journal prevents automatic retries after an ambiguous transaction.
import {open,readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {pathToFileURL,fileURLToPath} from "node:url";
import {resolve,relative,sep} from "node:path";

const ROOT=fileURLToPath(new URL("../",import.meta.url));
import {testnetProvider} from "./testnet_rpc.mjs";
const HEX_ADDR=/^0x[0-9a-f]{40}$/i, HASH=/^0x[0-9a-f]{64}$/i;
const digits=/^[1-9][0-9]*$/;

const validHash = value => typeof value==="string" && HASH.test(value) && !/^0x0+$/i.test(value);
const validAddress = value => typeof value==="string" && HEX_ADDR.test(value) && !/^0x0+$/i.test(value);

function checkDeployment(deployment) {
  if(deployment?.chainId!==97||deployment.broadcast!==true||
     !validAddress(deployment.address)||!validHash(deployment.transactionHash)||
     typeof deployment.reservedWei!=="string"||!digits.test(deployment.reservedWei))
    throw new Error("unverified deployment evidence");
}

export function remainingBudget(total, deployment) {
  checkDeployment(deployment);
  if(typeof total!=="bigint"||total<=0n)throw new Error("invalid total cap");
  const reserved=BigInt(deployment.reservedWei);
  if(reserved>=total)throw new Error("insufficient remaining test-token cap");
  return total-reserved;
}

export function agentTopupPlan({chainId,ownerBalance,agentBalance,gasPrice,cap}) {
  if(chainId!==97n||![ownerBalance,agentBalance,gasPrice,cap].every(x=>typeof x==="bigint"&&x>=0n)||gasPrice<=0n||gasPrice>10000000000n)
    throw new Error("invalid testnet funding bounds");
  const gasLimit=21000n,gasReserve=gasLimit*gasPrice, target=3000000000000000n;
  if(agentBalance>=target)return null;
  const value=target-agentBalance;
  // Keep the full remaining gas cap in the owner wallet, even after the transfer.
  if(gasReserve>=cap||ownerBalance<value+cap)throw new Error("insufficient faucet balance for safe agent top-up");
  return {gasLimit,gasPrice,value,gasReserve};
}

export function verifyRoundTrip(deployment,result,budget) {
  checkDeployment(deployment);
  if(typeof budget!=="bigint"||budget<=0n||!validAddress(result?.address)||result?.chainId!==97||result?.mode!=="verified-roundtrip"||result?.verified!==true||
     result.address?.toLowerCase()!==deployment.address.toLowerCase()||
     !Array.isArray(result.transactions)||result.transactions.length!==4||
     !Array.from(result.transactions).every(validHash)||
     new Set([deployment.transactionHash,...result.transactions].map(hash=>hash.toLowerCase())).size!==5||
     result.expectedPolicyCases!==2||!Array.isArray(result.outcomes)||result.outcomes.length!==2||
     !Array.from(result.outcomes).every((r,i)=>r?.amount===["25","50"][i]&&r.allowed===(i===0)&&r.remaining==="75")||
     !Array.isArray(result.staticRejections)||result.staticRejections.length!==4||
     !Array.from(result.staticRejections).every((r,i)=>r===["consumed-reservation replay","non-agent sender"][i%2])||
     typeof result.remainingBudgetWei!=="string"||!/^(0|[1-9][0-9]*)$/.test(result.remainingBudgetWei)||
     BigInt(result.remainingBudgetWei)>=budget)throw new Error("incomplete roundtrip evidence");
  return true;
}

function run(file,args,env) {
  const child=spawnSync(process.execPath,[resolve(ROOT,"scripts",file),...args],
    {env,encoding:"utf8",timeout:900000,maxBuffer:1024*1024});
  for(const line of (child.stderr??"").split(/\r?\n/)){
    try { const entry=JSON.parse(line); if(["deployment-submitted","policy-submitted"].includes(entry.stage)&&HASH.test(entry.transactionHash??"")) console.error(JSON.stringify({stage:entry.stage,transactionHash:entry.transactionHash})); } catch {}
  }
  if(child.error||child.status!==0) throw new Error("stage failed; inspect public chain before retrying");
  const json=child.stdout.trim().split(/\r?\n/).reverse().find(x=>x.startsWith("{")&&x.endsWith("}"));
  if(!json)throw new Error("stage returned no evidence");
  return JSON.parse(json);
}

async function main(){
  const args=process.argv.slice(2);
  if(![4,5].includes(args.length)||args[0]!=="--execute-testnet"||(args.length===5&&args[4]!=="--top-up-agent"))throw new Error("explicit testnet execution, ABI, BIN and private journal required");
  const [,abi,bin,journal,topup]=args;
  const cap=process.env.MAX_TESTNET_WEI,ownerKey=process.env.TESTNET_DEPLOYER_PRIVATE_KEY,agentKey=process.env.TESTNET_AGENT_PRIVATE_KEY;
  if(!digits.test(cap??"")||!ownerKey||!agentKey)throw new Error("dedicated test-only credentials and cap required");
  const total=BigInt(cap);
  if(total>30000000000000000n)throw new Error("hard combined ceiling is 0.03 test BNB");
  const journalPath=resolve(journal);
  const location=relative(ROOT,journalPath);
  if(location!==".."&&!location.startsWith(".."+sep))throw new Error("private journal must be outside repository");
  const {Wallet}=await import("ethers");
  const provider=await testnetProvider();
  try {
    const owner=new Wallet(ownerKey,provider),agent=new Wallet(agentKey,provider);
    if(owner.address===agent.address||(await provider.getNetwork()).chainId!==97n)throw new Error("bad testnet roles or chain");
    const [ob,ab]=await Promise.all([provider.getBalance(owner.address),provider.getBalance(agent.address)]);
    if(ob===0n||(!topup&&ab===0n))throw new Error("free test gas missing; no broadcast");
    await readFile(abi,"utf8");await readFile(bin,"utf8");
    const f=await open(journalPath,"wx",0o600);
    try{
      async function log(data){await f.write(JSON.stringify(data)+"\n");await f.sync();}
      await log({stage:"started",chainId:97,owner:owner.address,agent:agent.address,combinedCapWei:cap});
      let executionCap=total;
      if(topup){
        const {gasPrice}=await provider.getFeeData();
        const plan=agentTopupPlan({chainId:97n,ownerBalance:ob,agentBalance:ab,gasPrice,cap:executionCap});
        if(plan){
          executionCap-=plan.gasReserve;
          await log({stage:"testnet-topup-intent",to:agent.address,valueWei:plan.value.toString(),reservedWei:plan.gasReserve.toString()});
          const tx=await owner.sendTransaction({to:agent.address,value:plan.value,gasLimit:plan.gasLimit,gasPrice:plan.gasPrice,chainId:97});
          await log({stage:"testnet-topup-submitted",transactionHash:tx.hash});
          const receipt=await tx.wait(1,120000);
          if(receipt?.status!==1||await provider.getBalance(agent.address)<3000000000000000n)throw new Error("testnet agent topup not verified");
          await log({stage:"testnet-topup-confirmed",transactionHash:receipt.hash});
        }
      }
      const deployment=run("deploy_testnet.mjs",["--broadcast-testnet",agent.address,resolve(abi),resolve(bin)],{...process.env,MAX_TESTNET_WEI:executionCap.toString()});
      if(deployment.owner?.toLowerCase()!==owner.address.toLowerCase()||deployment.agent?.toLowerCase()!==agent.address.toLowerCase())
        throw new Error("unexpected deployment roles");
      await log({stage:"deployed",...deployment});
      const remaining=remainingBudget(executionCap,deployment);
      const result=run("fhe_roundtrip.mjs",["--broadcast-roundtrip",deployment.address,resolve(abi)],{...process.env,MAX_TESTNET_WEI:remaining.toString()});
      verifyRoundTrip(deployment,result,remaining);
      await log({stage:"verified",...result});
      console.log(JSON.stringify({chainId:97,verified:true,address:deployment.address,deploymentTx:deployment.transactionHash,
        policyTransactions:result.transactions,staticRejections:result.staticRejections.length,combinedCapWei:cap,
        reservedWei:(total-BigInt(result.remainingBudgetWei)).toString()}));
    }finally{await f.close();}
  }finally{provider.destroy();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main().catch(e=>{console.error("Testnet pipeline stopped:",e.name);process.exitCode=1;});
}
