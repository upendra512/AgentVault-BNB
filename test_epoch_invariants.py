"""Seeded stateful tests for the cleartext specification, not FHE execution."""
import random
import unittest

from epoch_model import EpochAllowance, MAX_U64


class EpochInvariantTests(unittest.TestCase):
    def test_seeded_reservations_conserve_allowance_and_consume_nonces(self):
        rng = random.Random(20261229)
        for epoch in range(40):
            initial = rng.randrange(0, MAX_U64 + 1)
            threshold = rng.randrange(0, MAX_U64 + 1)
            allowance = EpochAllowance("agent", recipients={"recipient"})
            allowance.configure(epoch, initial, threshold)
            accepted_total = 0
            for i in range(30):
                amount = rng.choice([0, 1, MAX_U64, rng.randrange(0, MAX_U64 + 1)])
                nonce = f"n{i}"
                approved = rng.choice([True, False])
                if approved:
                    allowance.approve(epoch, nonce, "recipient", amount)
                else:
                    # A binding to another recipient must not authorize this request.
                    allowance.approve(epoch, nonce, "other", amount)
                remaining_before = initial - accepted_total
                expected = 0 < amount <= remaining_before and (
                    amount <= min(initial, threshold) or approved
                )
                self.assertEqual(allowance.reserve("agent", epoch, nonce, "recipient", amount), expected)
                if expected:
                    accepted_total += amount
                self.assertEqual(allowance.remaining, initial - accepted_total)
                self.assertGreaterEqual(allowance.remaining, 0)
                with self.assertRaises(ValueError):
                    allowance.reserve("agent", epoch, nonce, "recipient", amount)

    def test_rollover_and_pause_cannot_mutate_balance(self):
        a = EpochAllowance("agent", recipients={"recipient"})
        a.configure(1, 100, 10)
        a.approve(1, "n", "recipient", 70)
        a.configure(2, 100, 10)
        self.assertFalse(a.reserve("agent", 2, "n", "recipient", 70))
        a.paused = True
        with self.assertRaises(ValueError):
            a.reserve("agent", 2, "fresh", "recipient", 5)
        self.assertEqual(a.remaining, 100)
        self.assertNotIn((2, "fresh"), a.used_nonces)

if __name__ == "__main__":
    unittest.main()
