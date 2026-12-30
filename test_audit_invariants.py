import unittest
from audit_invariants import audit

class AuditTest(unittest.TestCase):
    def test_reproducible_conservation_and_replay(self):
        r=audit(12,8,25)
        self.assertEqual(r,audit(12,8,25))
        self.assertEqual(r["evaluated"],200)
        self.assertEqual(r["accepted"]+r["denied"],200)
        self.assertEqual(r["replay_rejections"],200)
        self.assertEqual(r["invariant_failures"],0)
