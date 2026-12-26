"""Synthetic, local-only policy scenario. No wallets or transactions."""
import json
from policy import Vault, Payment


def demo():
    vault = Vault(1000, 250, frozenset({"agent-a"}), frozenset({"supplier"}))
    cases = [
        ("small", 100, False, "supplier"),
        ("large", 400, False, "supplier"),
        ("large", 400, True, "supplier"),
        ("large", 400, True, "supplier"),
        ("over-budget", 600, True, "supplier"),
        ("unknown-recipient", 5, False, "other"),
    ]
    return [{"request_id": request, "outcome": vault.evaluate(
        Payment(request, "agent-a", recipient, amount, 1),
        current_day=1, human_approved=approved).value}
        for request, amount, approved, recipient in cases]


if __name__ == "__main__":
    print(json.dumps({"source": "synthetic_cleartext_reference", "decisions": demo()}, indent=2))
