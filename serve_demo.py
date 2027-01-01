"""Loopback-only AgentVault preview. Accepts no wallet data or RPC parameters."""
import json
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
CONTRACT = "0x53618Ea562e53c65E5e3d0967d261e4f8424C1eA"
RPC = "https://bsc-testnet.bnbchain.org"
STATIC = {
    "/": ("index.html", "text/html"),
    "/index.html": ("index.html", "text/html"),
    "/RELAYER_CHECK_2027-01-01.json": ("RELAYER_CHECK_2027-01-01.json", "application/json"),
    "/BSC_SIMULATION_2027-01-01.json": ("BSC_SIMULATION_2027-01-01.json", "application/json"),
}


def rpc(method, params):
    if method not in {"eth_chainId", "eth_blockNumber", "eth_getCode", "eth_call"}:
        raise ValueError("read-only BSC methods required")
    body = json.dumps(dict(jsonrpc="2.0", id=1, method=method, params=params)).encode()
    request = Request(RPC, data=body, headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=12) as response:
        data = json.loads(response.read(65536))
    result = data.get("result")
    if data.get("error") or data.get("id") != 1 or not isinstance(result, str) or not re.fullmatch(r"0x[0-9a-fA-F]+", result):
        raise ValueError("invalid RPC response")
    return result


def state(read=rpc):
    if int(read("eth_chainId", []), 16) != 97:
        raise ValueError("wrong chain")
    block = read("eth_blockNumber", [])
    code = read("eth_getCode", [CONTRACT, block])
    configured = read("eth_call", [{"to": CONTRACT, "data": "0x8772a23a"}, block])
    if len(code) != 10924 or not re.fullmatch("0x0{63}[01]", configured):
        raise ValueError("unexpected contract data")
    return dict(chainId=97, contract=CONTRACT, block=int(block, 16),
                configured=bool(int(configured, 16)), codeBytes=5461)


class Preview(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path in STATIC:
            name, kind = STATIC[self.path]
            body = (ROOT / name).read_bytes()
        elif self.path == "/api/contract":
            try:
                body = json.dumps(state()).encode()
                kind = "application/json"
            except (ValueError, OSError, KeyError, TypeError):
                self.send_error(502, "BSC read failed")
                return
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 8000), Preview) as server:
        print("AgentVault preview at http://127.0.0.1:8000")
        server.serve_forever()
