# Zero-spend testnet activation gate

Zama proof generation is independent of a transaction. The proof matrix is a real
sponsor-relayer request on BSC testnet, exercising uint64 zero, max, and paired
allowance inputs. It does not prove on-chain contract execution.

The official BNB documentation offers an official Discord support ticket or Telegram
bot, @bnbchain_official_bot, as well as the standard faucet:
https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/

Use a dedicated wallet's **public testnet address only** to request free tBNB.
Never share private keys, recovery phrases, or payment information. Do not buy
mainnet BNB to meet an eligibility condition. The original deployment succeeded. Its signing keys are unavailable. For a
new instance, run preflight first and retain both test-only signers in private,
persistent storage. The optional capped agent top-up uses the owner faucet balance. Keep the total deployment/roundtrip test gas budget explicit and local.

Proof-only evidence must contain the matrix mode, chain 97, proof byte sizes,
handle counts and `broadcast:false`. Never publish proof contents or ephemeral keys.
