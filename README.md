# AgentVault

A BSC testnet prototype for giving an autonomous agent a limited allowance.
The owner sets an encrypted budget and approval threshold. The agent can
request a reservation for an approved recipient. Above-threshold requests
require explicit owner approval bound to the exact request. The contract
records a decision and updates the encrypted allowance. It holds no funds.

## Try it

Run `python serve_demo.py` and visit http://127.0.0.1:8000. The local server
exposes only the demo, two evidence files and a fixed public contract read.
Opening [index.html](index.html) directly also works for the local examples,
but browser RPC access may fail in some networks.
Try 25 units, then 50. Select owner approval and retry the 50-unit request.
The browser example computes decisions locally with visible numbers. Its
separate live check reads BSC contract state without a wallet.

## What has been verified

| Check | Evidence |
| --- | --- |
| Deployment | [BSC testnet receipt](https://testnet.bscscan.com/tx/0xb95f0a9ea3ec1e59456d7f3bc499fd93edc6704e3916a3d52284099a11b5a290), block 151688096 |
| Deployed state | [Roles, bytecode size and Sepolia public KMS reads](PUBLIC_STATE_2027-01-01.json) |
| Zama input generation | [Three contract-bound input proof cases](RELAYER_CHECK_2027-01-01.json) |
| Encrypted policy simulation | [BSC eth_call at block 151843106](BSC_SIMULATION_2027-01-01.json) with two encrypted requests, pause, recipient, replay and role checks |
| Mined reservations and owner decryption | Pending. The original contract is unconfigured and its ephemeral runtime signing keys are unavailable. A replacement requires free test gas. |

The [simulation](scripts/PolicySimulation.sol) creates a temporary instance
with the same contract logic inside one RPC call. The chain discards its
state. Only a persistent run with owner decryption can prove the expected
25-unit acceptance and 50-unit denial. See [execution instructions](LOCAL_TESTNET_EXECUTION.md).

## Privacy and limitations

The policy applies FHE operations to the amount, threshold, remaining allowance
and decision. Recipient addresses, caller roles, epoch, timing, nonce use,
owner approvals and transaction metadata remain visible. Test inputs in the
demo and scripts are public examples. No audit has been performed.

## Reproduce the evidence audit

Run `python evidence_audit.py` from the repository root with just Python.
It reconciles the two receipt fees against the recorded account balances
in wei, checks the BSC and Sepolia network IDs, and cross-checks the three
proof cases and two simulated reservations. A mismatch exits with an error.
This is an offline consistency check of the archived files. It cannot establish
their authenticity or verify a mined policy decision. The two transactions
funded the agent and deployed the contract. The policy calls were simulated.

## Tests

- Python reference and preflight checks: `python -m unittest discover -v`
- JavaScript guards and evidence validation: `node --test scripts/*.test.mjs`
- Browser checks with fixture RPC replies: install Playwright and its Chromium
  browser, then run `python scripts/browser_smoke.py`.
- Live checks and compilation: [runbook](LOCAL_TESTNET_EXECUTION.md).

[BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) · [Zama documentation](https://docs.zama.org/)
