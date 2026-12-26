import unittest
from demo import demo


class DemoTests(unittest.TestCase):
    def test_expected_decisions(self):
        self.assertEqual([r["outcome"] for r in demo()],
                         ["approved", "review", "approved", "denied", "denied", "denied"])
