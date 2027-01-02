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

## Read-only verification and simulation — 1 January 2027

Run the pinned install above, then:

    node scripts/verify_public_state.mjs
    ./node_modules/.bin/solcjs --base-path . --include-path node_modules --optimize --bin --abi -o compiled scripts/PolicySimulation.sol
    node scripts/simulate_policy.mjs

The public state check pins a block per network and compares the BSC deployment
receipt, code length, roles and configuration with the deployment record.
The SDK uses Sepolia as its public key verification chain. The registry check
uses a provider with no attached signer. Zama's BSC testnet preset verifies the
encryption materials when generating proofs. No Sepolia transactions are needed.

The simulation uses two paired proofs and one BSC testnet creation call. It
creates fresh temporary contracts for the owner, agent and allowance. The
constructor checks configuration, recipient, pause, two consumed nonces,
encrypted output handles, replay and unauthorized access. A successful result
requires the predicted addresses and completion marker. The node discards all
changes, so the returned handles cannot establish decrypted values. The reference
amounts are public synthetic test fixtures. Do not use real financial details.

The original deployment has immutable roles. Its signing keys were stored in
a previous runtime home directory and are unavailable after that runtime reset.
Do not fund the old address again. For a new deployment, retain both signers
in private persistent storage outside the repository. Verify funds and nonces
before broadcasting. Count previous receipt fees toward the aggregate ceiling.
A new run must confirm allow 25, remaining 75, then deny 50, remaining 75,
before reporting successful decryption. This is an unaudited prototype.

Official BSC RPC list:
https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/

## Approval and epoch checks on 2 January 2027

The updated simulation completed at BSC testnet block 152041709. The
[read-only result](BSC_SIMULATION_2027-01-02.json) covers three reservations.
The third reuses the encrypted 50-unit input with a fresh nonce and explicit
owner approval. The contract rejects another amount with that nonce,
reapproval after consumption, and the previous epoch's request after rollover.
The agent cannot read the owner-only decision or balance handles.

Compile the simulation again before running it. Version 2 has a distinct
completion marker to prevent old bytecode from passing the expanded checks.
The archived version 1 evidence remains available for comparison. Neither
call persists state or establishes the cleartext values of the decisions.
