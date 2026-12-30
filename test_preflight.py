import unittest
from unittest.mock import Mock
from preflight import readiness,quantity

OWNER="0x"+"1"*40
AGENT="0x"+"2"*40

class PreflightTest(unittest.TestCase):
    def test_funded_and_unfunded_roles(self):
        for agent_balance,ready in (("0x1000",True),("0x0",False)):
            read=Mock(side_effect=["0x61","0x6001","0x6001","0x6001","0x1","0x1000",agent_balance])
            r=readiness(OWNER,AGENT,cap_wei=2000,planned_gas=1000,read=read)
            self.assertTrue(r["within_cap"])
            self.assertEqual(r["both_wallets_funded"],ready)
            self.assertFalse(r["deployment_verified"])
            self.assertFalse(r["broadcast"])
    def test_wrong_chain_and_bad_quantity(self):
        read=Mock(return_value="0x38")
        with self.assertRaises(ValueError): readiness(OWNER,AGENT,cap_wei=10,planned_gas=1,read=read)
        self.assertEqual(read.call_count,1)
        for invalid in ("0x","0x00","-0x1",None):
            with self.assertRaises(ValueError):quantity(invalid)
    def test_duplicate_wallet_rejected_before_network(self):
        reader=Mock()
        with self.assertRaises(ValueError): readiness(OWNER,OWNER,cap_wei=10,planned_gas=1,read=reader)
        reader.assert_not_called()
