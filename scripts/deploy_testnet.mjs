// Deliberately requires funded testnet-only signer, explicit gas ceiling and opt-in.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import {testnetProvider} from "./testnet_rpc.mjs";

export function deploymentGuard({chainId, owner, agent, gasLimit, gasPrice, balance, cap, broadcast}) {
  if (chainId !== 97n || broadcast !== true) throw new Error("BSC testnet only; explicit broadcast required");
  const address = /^0x[0-9a-f]{40}$/i;
  if (![owner,agent].every(a => typeof a === "string" && address.test(a) && !/^0x0{40}$/i.test(a)) ||
      owner.toLowerCase() === agent.toLowerCase()) throw new Error("distinct nonzero owner and agent required");
  if (![gasLimit,gasPrice,balance,cap].every(v => typeof v === "bigint" && v > 0n)) throw new Error("positive gas bounds required");
  if (gasLimit > 10000000n || gasPrice > 10000000000n || gasLimit*gasPrice > cap || gasLimit*gasPrice > balance)
    throw new Error("gas estimate exceeds test-token limit");
  return {gasLimit,gasPrice,value:0n};
}

async function main() {
  if (process.argv.length !== 6 || process.argv[2] !== "--broadcast-testnet")
    throw new Error("Usage: node scripts/deploy_testnet.mjs --broadcast-testnet AGENT ABI_FILE BIN_FILE");
  const [, , , agent, abiFile, binFile] = process.argv;
  const { Wallet, ContractFactory, getAddress } = await import("ethers");
  const provider = await testnetProvider();
  try {
  const chainId = (await provider.getNetwork()).chainId;
  if (chainId !== 97n) throw new Error("unexpected chain");
  const key = process.env.TESTNET_DEPLOYER_PRIVATE_KEY;
  if (!key || !process.env.MAX_TESTNET_WEI) throw new Error("local testnet credentials and explicit cap required");
  const signer = new Wallet(key, provider);
  const owner = signer.address;
  const agentAddress = getAddress(agent);
  const abi=JSON.parse(await readFile(abiFile,"utf8"));
  const bytes=(await readFile(binFile,"utf8")).trim();
  if (!/^[0-9a-f]+$/i.test(bytes) || bytes.length % 2) throw new Error("compiled bytecode required");
  const factory=new ContractFactory(abi,"0x"+bytes,signer);
  const tx=await factory.getDeployTransaction(agentAddress);
  const gasLimit=(await signer.estimateGas(tx))*120n/100n;
  const {gasPrice}=await provider.getFeeData();
  const bounds=deploymentGuard({chainId,owner,agent:agentAddress,gasLimit,gasPrice,
    balance:await provider.getBalance(owner),cap:BigInt(process.env.MAX_TESTNET_WEI),broadcast:true});
  const contract=await factory.deploy(agentAddress,bounds);
  const submitted=contract.deploymentTransaction();
  console.error(JSON.stringify({stage:"deployment-submitted",transactionHash:submitted.hash}));
  const receipt=await submitted.wait(1,120000);
  const address=await contract.getAddress();
  if (!receipt || receipt.status!==1 || await provider.getCode(address)==="0x") throw new Error("deployment not verified");
  if((await contract.owner()).toLowerCase()!==owner.toLowerCase()||
    (await contract.agent()).toLowerCase()!==agentAddress.toLowerCase()) throw new Error("deployed roles mismatch");
  console.log(JSON.stringify({chainId:Number(chainId),address,owner,agent:agentAddress,transactionHash:receipt.hash,
    block:receipt.blockNumber,reservedWei:(gasLimit*gasPrice).toString(),broadcast:true}));
  } finally {provider.destroy();}
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  main().catch(error=>{ console.error("Deployment stopped:",error.name); process.exitCode=1; });
}
