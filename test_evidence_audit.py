import unittest
from evidence_audit import audit, balance, load, unique


class ArchiveTests(unittest.TestCase):
    def reject_changes(self, *changes):
        for path, value in changes:
            with self.subTest(path=path):
                records = load()
                parent = records
                for part in path[:-1]:
                    parent = parent[part]
                parent[path[-1]] = value
                with self.assertRaises(ValueError):
                    audit(*records)

    def test_archive_and_role_order(self):
        records = load()
        records[1]["host"]["accounts"].reverse()
        summary = audit(*records)
        self.assertEqual(summary["confirmedGasWei"], "133158500000000")
        self.assertFalse(summary["minedPolicyVerified"])
        self.assertFalse(summary["decrypted"])

    def test_cross_network_and_identity_mismatch(self):
        self.reject_changes(((1, "host", "chainId"), 56), ((2, "verificationChainId"), 1),
                            ((2, "contract"), "0x" + "1"*40), ((3, "block"), 100),
                            ((1, "host", "deployment"), "0x" + "2"*64))

    def test_accounting_is_exact_to_one_wei(self):
        self.assertEqual(balance("0.000000000000000001"), 1)
        self.reject_changes(((0, "receipts", 0, "gasUsed"), 21001),
                            ((0, "receipts", 1, "status"), True),
                            ((0, "totalGasCeilingWei"), "133158499999999"),
                            ((1, "host", "accounts", 1, "balanceTBNB"), "0.003000000000000001"),
                            ((0, "independentSnapshot", "agentNonce"), 1))

    def test_simulation_cannot_be_promoted_to_live(self):
        self.reject_changes(((0, "encryptedPolicyRoundtripVerified"), True),
                            ((3, "persistentState"), True), ((3, "decrypted"), True),
                            ((1, "broadcast"), 0), ((2, "broadcast"), True))

    def test_missing_proofs_or_checks(self):
        self.reject_changes(((2, "rows", 1, "case"), "zero"), ((2, "rows", 0, "handles"), True),
                            ((3, "checks", "replayRejections"), 1), ((3, "proofBytes"), [262]))

    def test_ambiguous_json_is_rejected(self):
        with self.assertRaises(ValueError):
            unique([("broadcast", True), ("broadcast", False)])
