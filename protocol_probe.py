"""Read-only BSC testnet sponsor deployment probe: never signs or transacts."""
import json
from datetime import datetime, timezone
from urllib.request import Request, urlopen

RPC="https://bsc-testnet-dataseed.bnbchain.org"
ADDRESSES={
    "ACL":"0x9Adac873Ae2f737AF011f0778305Cff0B220ac36",
    "executor":"0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08",
    "input_verifier":"0xDd378841F0125656b97818d9d371e1027Df4c424",
}

def rpc(method,params):
    if method not in {"eth_chainId","eth_getCode","eth_getBalance","eth_gasPrice"}:
        raise ValueError("read-only RPC method required")
    q=Request(RPC,data=json.dumps({"jsonrpc":"2.0","id":1,"method":method,"params":params}).encode(),
              headers={"Content-Type":"application/json"},method="POST")
    with urlopen(q,timeout=15) as response:
        raw=response.read(262145)
        if len(raw)>262144:
            raise ValueError("oversized RPC response")
        result=json.loads(raw)
    if not isinstance(result,dict) or result.get("id")!=1 or "error" in result or "result" not in result:
        raise ValueError("RPC read unsuccessful")
    return result["result"]

def probe(read=rpc):
    chain=read("eth_chainId",[])
    if int(chain,16)!=97:
        raise ValueError("not BSC testnet")
    contracts={}
    for name,address in ADDRESSES.items():
        code=read("eth_getCode",[address,"latest"])
        if not isinstance(code,str) or not code.startswith("0x") or len(code)<=2:
            raise ValueError(f"no deployed bytecode for {name}")
        binary=bytes.fromhex(code[2:])
        contracts[name]={"address":address,"bytecode_bytes":len(binary)}
    return {"chain_id":97,"observed_at":datetime.now(timezone.utc).isoformat(),"contracts":contracts}

if __name__=="__main__":
    print(json.dumps(probe()))

