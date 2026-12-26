# Encrypted allowance implementation checkpoint

The Solidity draft imports the Zama FHEVM library and BSC configuration. It performs encrypted limit/threshold comparison, conditional reservation and permissioned ciphertext access. It has **not been compiled, deployed or tested using a Zama coprocessor**. No wallet, key or asset is present.

References:
- https://docs.zama.org/protocol/solidity-guides
- https://github.com/zama-ai/skills/blob/main/skills/zama-solidity/SKILL.md
- https://github.com/zama-ai/protocol-registry/blob/main/testnet.md

Before a real demo:
1. Pin the current official FHEVM release that supports BSC testnet. Verify import names and overloads against that release.
2. Compile in the official Hardhat environment and test encrypted input proofs, ACL/decryption, unauthorized signer, allowed/denied requests, zero amount, remaining balance, reset and replays.
3. Confirm all testnet gas comes from a free faucet. Never deploy to mainnet or fund a wallet using personal money.
4. Record the actual testnet deployment and show authorized decryption. Add confidential token settlement only if audited and demonstrably safe.
5. Model public metadata leakage: caller, recipient, epoch, evaluation event and request identifier remain visible; allowance/amount/decision are intended to be encrypted. No claims of end-to-end anonymity.

The local Python oracle and draft differ: the draft represents one agent and explicit epochs; a request is consumed after encrypted evaluation even if denied. Approval is bound to a ciphertext handle and cannot be applied to a different request. The draft reserves allowance only; it is not a payment contract.
