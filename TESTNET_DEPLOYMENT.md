# Testnet activation (no mainnet or real funds)
The existing sponsor Solidity compilation pins the published FHE package. Contract compilation does not establish FHE runtime success. Use only faucet-funded BSC testnet (chain 97), a separate test owner and agent, and a private key stored locally; never commit or share credentials. Install ethers v6 locally without paying for API services. Compile the contract using the existing workflow's commands. The deployment guard takes compiled ABI and bytecode paths, a distinct agent, an explicit test-token gas cap in MAX_TESTNET_WEI and TESTNET_DEPLOYER_PRIVATE_KEY.

Run `node --test scripts/deploy_testnet.test.mjs` first. Actual broadcast is intentionally opt-in:
`node scripts/deploy_testnet.mjs --broadcast-testnet AGENT ABI_PATH BIN_PATH`.
Only test BNB gas is spent; the contract transfers no funds. A successful receipt and bytecode are required before recording the address. Next verify encrypted configure, reserve, owner decryption, recipient rejection, nonce replay, pause, and epoch rollover on-chain before claiming sponsor runtime integration. No live testnet deployment has been performed by this script yet.

## Verified encryption integration
The public Zama SDK 3.10.0 successfully generated two encrypted uint64 handles and a 262-byte proof using the BSC testnet relayer. Evidence: https://github.com/upendra512/AgentVault-BNB/actions/runs/52616934454. This was bound to a predicted address on an ephemeral unfunded signer; no deployment or transaction took place. The first attempt produced a proof but timed out during SDK shutdown; the fixed workflow passed.

After deploying a **fresh** contract with genuine faucet-funded dedicated owner and agent signers, run `node scripts/fhe_roundtrip.mjs --broadcast-roundtrip CONTRACT ABI_FILE` locally. Explicit test-token cumulative gas cap via MAX_TESTNET_WEI and separate local TESTNET_DEPLOYER_PRIVATE_KEY / TESTNET_AGENT_PRIVATE_KEY are required. No credentials in GitHub or chat. The roundtrip checks encrypted configure, an allowed reservation and a denied over-threshold reservation with owner-authorized decryption. Other on-chain adversarial cases remain pending.
