import unittest
from unittest.mock import Mock
from protocol_probe import probe,rpc


class ProtocolProbeTests(unittest.TestCase):
    def test_read_only_success(self):
        read=Mock(side_effect=["0x61","0x6001","0x6002","0x6003"])
        result=probe(read)
        self.assertEqual(result["chain_id"],97)
        self.assertEqual(len(result["contracts"]),3)
        self.assertEqual(read.call_count,4)

    def test_wrong_chain_stops(self):
        read=Mock(return_value="0x38")
        with self.assertRaises(ValueError):probe(read)
        self.assertEqual(read.call_count,1)

    def test_missing_code_stops(self):
        read=Mock(side_effect=["0x61","0x"])
        with self.assertRaises(ValueError):probe(read)

    def test_write_method_rejected(self):
        with self.assertRaises(ValueError):rpc("eth_sendRawTransaction",[])
