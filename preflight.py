"""Read-only BSC testnet deployment readiness; accepts public addresses only."""
import argparse
import json
import re
from protocol_probe import probe, rpc


def quantity(value):
    if not isinstance(value,str) or not re.fullmatch(r"0x(?:0|[1-9a-fA-F][0-9a-fA-F]*)",value):
        raise ValueError("invalid RPC quantity")
    return int(value,16)


def readiness(owner,agent,*,cap_wei,planned_gas,read=rpc):
    address=r"0x[0-9a-fA-F]{40}"
    if any(not isinstance(a,str) or not re.fullmatch(address,a) or int(a,16)==0 for a in (owner,agent)) or owner.lower()==agent.lower():
        raise ValueError("distinct nonzero public wallets required")
    if type(cap_wei) is not int or cap_wei<=0 or type(planned_gas) is not int or not 1<=planned_gas<=10_000_000:
        raise ValueError("explicit positive gas ceiling and test-token cap required")
    sponsor=probe(read)
    gas_price=quantity(read("eth_gasPrice",[]))
    balances=[quantity(read("eth_getBalance",[a,"latest"])) for a in (owner,agent)]
    estimated_bound=gas_price*planned_gas
    # This is a conservative planning envelope, not an estimate of real deployment.
    return {"chain_id":sponsor["chain_id"],"sponsor_contracts":sponsor["contracts"],
            "gas_price_wei":str(gas_price),"per_wallet_planning_bound_wei":str(estimated_bound),
            "owner_balance_wei":str(balances[0]),"agent_balance_wei":str(balances[1]),
            "within_cap":0<gas_price<=10_000_000_000 and estimated_bound*2<=cap_wei,
            "both_wallets_funded":gas_price>0 and all(a>=estimated_bound for a in balances),
            "broadcast":False,"deployment_verified":False,
            "interpretation":"Balance check only; estimate actual transactions separately."}


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("owner");p.add_argument("agent")
    p.add_argument("--cap-wei",type=int,required=True);p.add_argument("--planned-gas",type=int,required=True)
    p.add_argument("--read-only-testnet",action="store_true",required=True)
    a=p.parse_args()
    print(json.dumps(readiness(a.owner,a.agent,cap_wei=a.cap_wei,planned_gas=a.planned_gas),indent=2))
