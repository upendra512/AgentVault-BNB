import unittest
from serve_demo import state, rpc, CONTRACT


class PreviewTests(unittest.TestCase):
    def test_all_reads_pinned_to_one_block(self):
        calls = []
        def read(method, params):
            calls.append((method, params))
            return {"eth_chainId":"0x61", "eth_blockNumber":"0x7b",
                    "eth_getCode":"0x"+"aa"*5461, "eth_call":"0x"+"0"*64}[method]
        result = state(read)
        self.assertFalse(result["configured"])
        self.assertEqual(result["block"], 123)
        self.assertEqual(calls[-2][1], [CONTRACT, "0x7b"])
        self.assertEqual(calls[-1][1], [{"to": CONTRACT, "data": "0x8772a23a"}, "0x7b"])

    def test_mainnet_refused(self):
        with self.assertRaises(ValueError):
            state(lambda *_: "0x38")

    def test_write_refused_before_network(self):
        with self.assertRaises(ValueError):
            rpc("eth_sendRawTransaction", [])

    def test_invalid_boolean_rejected(self):
        with self.assertRaises(ValueError):
            state(lambda m, _: {"eth_chainId":"0x61","eth_blockNumber":"0x2a",
                                "eth_getCode":"0x"+"cc"*5461,"eth_call":"0x"+"0"*63+"2"}[m])
