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
