# Testnet activation (no mainnet or real funds)
The existing sponsor Solidity compilation pins the published FHE package. Contract compilation does not establish FHE runtime success. Use only faucet-funded BSC testnet (chain 97), a separate test owner and agent, and a private key stored locally; never commit or share credentials. Install ethers v6 locally without paying for API services. Compile the contract using the existing workflow's commands. The deployment guard takes compiled ABI and bytecode paths, a distinct agent, an explicit test-token gas cap in MAX_TESTNET_WEI and TESTNET_DEPLOYER_PRIVATE_KEY.

Run `node --test scripts/deploy_testnet.test.mjs` first. Actual broadcast is intentionally opt-in:
`node scripts/deploy_testnet.mjs --broadcast-testnet AGENT ABI_PATH BIN_PATH`.
Only test BNB gas is spent; the contract transfers no funds. A successful receipt and bytecode are required before recording the address. Next verify encrypted configure, reserve, owner decryption, recipient rejection, nonce replay, pause, and epoch rollover on-chain before claiming sponsor runtime integration. No live testnet deployment has been performed by this script yet.
