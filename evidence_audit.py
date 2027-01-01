"""Reconcile the archived deployment, public reads, proofs and simulation offline."""
import json
from pathlib import Path
import re

FILES = ("LIVE_TESTNET_DEPLOYMENT_2026-12-31.json", "PUBLIC_STATE_2027-01-01.json",
         "RELAYER_CHECK_2027-01-01.json", "BSC_SIMULATION_2027-01-01.json")
CONTRACT = "0x53618ea562e53c65e5e3d0967d261e4f8424c1ea"
DEPLOY_TX = "0xb95f0a9ea3ec1e59456d7f3bc499fd93edc6704e3916a3d52284099a11b5a290"


def require(condition, field):
    if not condition:
        raise ValueError(f"inconsistent evidence for {field}")


def positive(value):
    require(type(value) is int and value > 0, "positive integer")
    return value


def wei(value):
    require(isinstance(value, str) and re.fullmatch(r"[1-9][0-9]*", value), "wei")
    return int(value)


def balance(value):
    require(isinstance(value, str) and re.fullmatch(r"[0-9]+(\.[0-9]{1,18})?", value), "balance")
    whole, _, fraction = value.partition(".")
    return int(whole) * 10**18 + int(fraction.ljust(18, "0"))


def audit(deploy, state, proof, sim):
    host, registry = state["host"], state["keyRegistry"]
    for record in (deploy, host, proof, sim):
        require(positive(record["chainId"]) == 97, "BSC testnet")
    for record in (deploy, host, proof):
        require(record["contract"].lower() == CONTRACT, "deployed address")
    require(registry["chainId"] == proof["verificationChainId"] == sim["verificationChain"] == 11155111,
            "Sepolia registry")
    positive(registry["block"])
    wei(registry["activeKeyId"])
    wei(registry["activeCrsId"])
    require(deploy["deploymentVerified"] is True and deploy["encryptedPolicyRoundtripVerified"] is False
            and host["configured"] is False and host["epoch"] == "0", "deployment scope")
    require(host["bytecodeBytes"] == positive(deploy["runtimeBytecodeBytes"]), "runtime length")

    receipts = deploy["receipts"]
    require([r["stage"] for r in receipts] == ["testnet-agent-funding", "contract-deployment"], "stages")
    hashes = [r["hash"].lower() for r in receipts]
    require(hashes[1] == host["deployment"].lower() == DEPLOY_TX and hashes[0] != hashes[1]
            and re.fullmatch(r"0x[0-9a-f]{64}", hashes[0]), "transaction identity")
    blocks = [positive(r["block"]) for r in receipts + [host, sim]]
    require(blocks == sorted(blocks), "BSC block order")
    fees = 0
    for receipt in receipts:
        fee = positive(receipt["gasUsed"]) * wei(receipt["effectiveGasPriceWei"])
        require(positive(receipt["status"]) == 1 and fee == wei(receipt["feeWei"]), "receipt fee or status")
        fees += fee
    cap = wei(deploy["totalGasCeilingWei"])
    require(fees == wei(deploy["confirmedFeeWei"]) and fees <= cap <= 30_000_000_000_000_000, "gas cap")

    snapshot = deploy["independentSnapshot"]
    accounts = {row["address"].lower(): row for row in host["accounts"]}
    require(len(accounts) == len(host["accounts"]) == 2 and deploy["owner"].lower() != deploy["agent"].lower(),
            "two independent roles")
    topup = wei(deploy["agentTopUpWei"])
    for role, amount, nonce in (("owner", wei(deploy["initialOwnerBalanceWei"]) - topup - fees, 2),
                                ("agent", topup, 0)):
        account = accounts.get(deploy[role].lower())
        require(account and amount == wei(snapshot[role + "BalanceWei"]) == balance(account["balanceTBNB"])
                and type(account["nonce"]) is int and account["nonce"] == snapshot[role + "Nonce"] == nonce, role)

    require(all(record["broadcast"] is False for record in (state, proof, sim))
            and sim["mode"] == "eth_call" and sim["persistentState"] is False and sim["decrypted"] is False,
            "read-only scope")
    cases = [(row["case"], positive(row["handles"]), positive(row["proofBytes"])) for row in proof["rows"]]
    require(sorted(cases) == [("paired-allowance", 2, 262), ("uint64-max", 1, 230), ("zero", 1, 230)],
            "archived proof matrix")
    checks = sim["checks"]
    require(sim["proofBytes"] == [262, 262] and all(checks[k] is True for k in
            ("configured", "unlistedRecipientRejected", "pausedRejected")), "simulation policy")
    for field in ("reservationsConsumed", "decisionHandles", "remainingHandles",
                  "replayRejections", "unauthorizedRejections"):
        require(positive(checks[field]) == 2, field)
    return {"scope": "offline consistency only", "confirmedGasWei": str(fees),
            "receipts": len(receipts), "proofCases": len(cases), "simulatedReservations": 2,
            "minedPolicyVerified": False, "decrypted": False}


def unique(pairs):
    result = dict(pairs)
    require(len(result) == len(pairs), "duplicate JSON keys")
    return result


def load():
    root = Path(__file__).resolve().parent
    return [json.loads((root / name).read_text(encoding="utf-8"), object_pairs_hook=unique) for name in FILES]


if __name__ == "__main__":
    try:
        print(json.dumps(audit(*load()), indent=2))
    except (KeyError, ValueError, TypeError, AttributeError, OSError) as exc:
        raise SystemExit(f"Evidence audit failed: {exc}") from exc
