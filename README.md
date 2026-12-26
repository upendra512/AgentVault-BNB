# AgentVault — Zama track feasibility checkpoint
Local cleartext policy reference, not a working FHE implementation. The actual entry must use Zama Protocol on BNB Smart Chain testnet and demonstrate encrypted limits, policy decisions, real testnet transactions and a working web demo. The reference model is a test oracle; no crypto funds or real payments.
## Next gate
Use approved free faucet + official Zama Hardhat template, verify protocol addresses and encrypted type/API signatures against current official docs. Build a real encrypted-spend state and compare decisions against this oracle. Do not claim confidentiality until ciphertext access rules, permitted decryption, leakage model and transaction evidence are audited. Trusted identities and human approval in the model need actual wallet authentication; no concurrency guarantees.
Rules: https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon
Official docs: https://docs.zama.org/
Deliverables: code, live testnet demo, X post, three-minute pitch. Submit by 15 Jan UTC (16 Jan 05:29 IST), aim 14 Jan.
Run: python -m unittest discover -s . -v from this folder.
