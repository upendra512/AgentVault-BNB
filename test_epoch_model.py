import unittest
from epoch_model import EpochAllowance, MAX_U64


class TestEpochAllowance(unittest.TestCase):
    def setUp(self):
        self.v = EpochAllowance("agent", recipients={"vendor"})
        self.v.configure(1, 100, 25)

    def test_denied_consumes_nonce(self):
        self.assertFalse(self.v.reserve("agent", 1, "x", "vendor", 30))
        with self.assertRaises(ValueError):
            self.v.reserve("agent", 1, "x", "vendor", 10)
        self.assertEqual(self.v.remaining, 100)

    def test_approval_bound_to_amount(self):
        self.v.approve(1, "x", "vendor", 30)
        self.assertFalse(self.v.reserve("agent", 1, "x", "vendor", 31))

    def test_approved_exact(self):
        self.v.approve(1, "x", "vendor", 30)
        self.assertTrue(self.v.reserve("agent", 1, "x", "vendor", 30))
        self.assertEqual(self.v.remaining, 70)

    def test_epoch_reset_and_old_epoch_denied(self):
        self.v.reserve("agent", 1, "x", "vendor", 10)
        self.v.configure(2, 40, 100)
        with self.assertRaises(ValueError):
            self.v.reserve("agent", 1, "q", "vendor", 1)
        self.assertTrue(self.v.reserve("agent", 2, "x", "vendor", 40))
        self.assertEqual(self.v.remaining, 0)

    def test_maximum_and_no_underflow(self):
        self.v.configure(2, MAX_U64, MAX_U64)
        self.assertTrue(self.v.reserve("agent", 2, "max", "vendor", MAX_U64))
        self.assertFalse(self.v.reserve("agent", 2, "more", "vendor", 1))
        self.assertEqual(self.v.remaining, 0)

    def test_pause_and_unknown_agent_leave_nonce_unused(self):
        self.v.paused = True
        with self.assertRaises(ValueError):
            self.v.reserve("agent", 1, "x", "vendor", 1)
        self.v.paused = False
        with self.assertRaises(ValueError):
            self.v.reserve("wrong", 1, "x", "vendor", 1)
        self.assertTrue(self.v.reserve("agent", 1, "x", "vendor", 1))

    def test_reject_bad_configuration(self):
        for e,l,t in [(1,5,5),(2,-1,0),(2,MAX_U64+1,1),(True,1,1)]:
            with self.assertRaises(ValueError):
                self.v.configure(e,l,t)
