// Official BSC testnet endpoints only; no automatic failover after a broadcast.
export const OFFICIAL_TESTNET_RPCS = new Set([
  "https://bsc-testnet-dataseed.bnbchain.org",
  "https://bsc-testnet.bnbchain.org",
  "https://bsc-prebsc-dataseed.bnbchain.org",
  "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
]);
export function rpcUrl(value=process.env.BSC_TESTNET_RPC || "https://bsc-testnet-dataseed.bnbchain.org") {
  if (!OFFICIAL_TESTNET_RPCS.has(value)) throw new Error("nonofficial testnet RPC rejected");
  return value;
}
export async function testnetProvider() {
  const {FetchRequest,JsonRpcProvider}=await import("ethers");
  const req=new FetchRequest(rpcUrl());req.timeout=60000;
  const provider=new JsonRpcProvider(req,undefined,{batchMaxCount:1,pollingInterval:2000});
  try {
    if((await provider.getNetwork()).chainId!==97n)throw new Error("unexpected chain");
    return provider;
  }catch(error){provider.destroy();throw error;}
}
