# One-cap local BSC testnet execution

The public proof-only workflow proves sponsor relayer encryption, not contract
deployment. Use only dedicated, separately generated test wallets. No mainnet
credentials or real crypto funds. Official free faucet support:
https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/

After receiving tBNB, verify owner and agent testnet balances using the read-only
preflight. Install pinned public registry packages and compile:

    npm install --no-save --ignore-scripts --no-audit --no-fund @fhevm/solidity@0.14.9 solc@0.8.28 @zama-fhe/sdk@3.10.0 ethers@6.15.0
    ./node_modules/.bin/solcjs --base-path . --include-path node_modules --optimize --bin --abi -o compiled contracts/ConfidentialAllowance.sol

Set the two private test keys locally in environment variables (never in GitHub,
shell history, chat, or logs). Set MAX_TESTNET_WEI to an explicit total maximum
of at most 30000000000000000 (0.03 tBNB). Run unit tests, then the guarded local
pipeline:

    node scripts/testnet_pipeline.mjs --execute-testnet compiled/contracts_ConfidentialAllowance_sol_ConfidentialAllowance.abi compiled/contracts_ConfidentialAllowance_sol_ConfidentialAllowance.bin PRIVATE_JOURNAL.jsonl

If only the owner received free tBNB, optional `--top-up-agent` transfers
a maximum 0.003 **test** BNB between these two dedicated local wallets, only on
chain 97, with the transfer fee included in the combined cap. It preserves a
conservative owner reserve and requires independently verified receipt and
post-transfer balance. Do not use real funds.

The journal is created exclusively outside the repository before any
transaction. It preserves intent and verified deployment and roundtrip receipts;
the pipeline never automatically retries after a failed or ambiguous action.
Reconcile public chain state if something stops. Only publish sanitized
confirmed transaction hashes and proof of policy results. No execution is
claimed until actual chain receipts are verified.

## Confirmed deployment — 31 December 2026

The owner received 0.1 free tBNB. The agent received a 0.003 tBNB
testnet-only transfer. The contract deployment was confirmed on chain 97 at
block 151688096 with 5,461 bytes of runtime bytecode. The deployment script
verified both immutable roles. Independent RPC receipts for funding and
deployment both have status 1. Confirmed combined transaction fees:
0.0001331585 tBNB; zero out-of-pocket expense.

- Contract: https://testnet.bscscan.com/address/0x53618Ea562e53c65E5e3d0967d261e4f8424C1eA
- Deployment: https://testnet.bscscan.com/tx/0xb95f0a9ea3ec1e59456d7f3bc499fd93edc6704e3916a3d52284099a11b5a290
- Funding: https://testnet.bscscan.com/tx/0x8c153007245a4528a731e7083d8f2a0c37e86d44d9f2add3084ca7962d0c89cd
- Structured evidence: LIVE_TESTNET_DEPLOYMENT_2026-12-31.json

The contract is compiled but not audited or production-ready. Actual encrypted
policy execution is **not yet verified**. In the pinned Zama SDK v3.10.0,
the BSC testnet preset links to the Ethereum Sepolia verifying chain as
`keyVerification.chain`. The SDK's verifier uses a public client for key
verification; it is not a signer or a request to transfer assets on Sepolia.
The roundtrip was paused by a cross-chain access safety check. Do not disable
key verification, use alternate services to evade the check, or claim that
the policy tests succeeded. Before resuming, authorize this read-only
verification, check the previously deployed contract's current configuration
and both wallets' latest nonces/receipts, reconcile the remaining gas budget,
and never relaunch an already completed deployment blindly.

Official BSC RPC list:
https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/
