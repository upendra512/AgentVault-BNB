# Zama compilation evidence
Verified GitHub Actions run: https://github.com/upendra512/AgentVault-BNB/actions/runs/52164516588
The job downloaded @fhevm/solidity 0.14.9 from the official npm registry and passed compilation with solcjs 0.8.28. It checked that the resulting contract bytecode was nonempty. The previous default 0.13.4 lacked ZamaBscConfig, so the workflow pins the BSC-capable published next version.
No contract deployed or encrypted computation executed. The constructor rejects a chain ID other than 97 (BSC testnet).
