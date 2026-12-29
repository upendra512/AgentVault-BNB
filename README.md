# AgentVault — Zama track feasibility checkpoint
Local cleartext policy reference, not a working FHE implementation. The actual entry must use Zama Protocol on BNB Smart Chain testnet and demonstrate encrypted limits, policy decisions, real testnet transactions and a working web demo. The reference model is a test oracle; no crypto funds or real payments.
## Next gate
Use approved free faucet + official Zama Hardhat template, verify protocol addresses and encrypted type/API signatures against current official docs. Build a real encrypted-spend state and compare decisions against this oracle. Do not claim confidentiality until ciphertext access rules, permitted decryption, leakage model and transaction evidence are audited. Trusted identities and human approval in the model need actual wallet authentication; no concurrency guarantees.
Rules: https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon
Official docs: https://docs.zama.org/
Deliverables: code, live testnet demo, X post, three-minute pitch. Submit by 15 Jan UTC (16 Jan 05:29 IST), aim 14 Jan.
Run: python -m unittest discover -s . -v from this folder.

## Current local validation (28 December)
- `policy.py`: original multi-agent reference model.
- `epoch_model.py`: separate single-agent epoch model for draft contract semantics; tests cover nonce reuse, exact approval binding, max uint64 and rollover.
- `contracts/ConfidentialAllowance.sol`: compiled encrypted allowance, not deployed and not a payment execution contract.
- `python -m unittest discover -v`: 23 local Python tests pass; these are not FHE execution tests.

## Real integration evidence
[Zama compilation and testnet protocol reads](COMPILE_EVIDENCE.md): compiled against official FHEVM 0.14.9, public chain ID 97 and three sponsor registry addresses verified. Actual deployment and encrypted execution still pending.

## 29 December verification
25 Python tests passed locally, including 1,200 seeded stateful reservation attempts exercising conservation, nonce consumption, recipient-bound approval, rollover and pause. These tests cover only the cleartext executable specification; they are not encrypted contract execution evidence. BSC deployment and actual encrypted transactions remain required.
