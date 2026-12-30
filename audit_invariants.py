"""Deterministic cleartext specification stress test; NOT FHE runtime evidence."""
import json
import random
from epoch_model import EpochAllowance,MAX_U64


def audit(seed=20261230,epochs=50,requests=80):
    if type(seed) is not int or not 1<=epochs<=100 or not 1<=requests<=100:
        raise ValueError("bounded stress parameters required")
    rng=random.Random(seed)
    totals={"evaluated":0,"accepted":0,"denied":0,"replay_rejections":0,"invariant_failures":0}
    vault=EpochAllowance("agent",recipients={"target"})
    for epoch in range(epochs):
        limit=rng.choice([0,1,MAX_U64,rng.randrange(MAX_U64+1)])
        threshold=rng.randrange(MAX_U64+1)
        vault.configure(epoch,limit,threshold)
        accepted=0
        for i in range(requests):
            amount=rng.choice([0,1,MAX_U64,rng.randrange(MAX_U64+1)])
            nonce=f"req-{i}"
            if rng.randrange(2):vault.approve(epoch,nonce,"target",amount)
            expected=0<amount<=limit-accepted and (amount<=min(limit,threshold) or (epoch,nonce,"target",amount) in vault.approvals)
            ok=vault.reserve("agent",epoch,nonce,"target",amount)
            totals["evaluated"]+=1
            totals["accepted" if ok else "denied"]+=1
            if ok: accepted+=amount
            if ok!=expected or vault.remaining!=limit-accepted or vault.remaining<0:
                totals["invariant_failures"]+=1
            try:vault.reserve("agent",epoch,nonce,"target",amount)
            except ValueError:totals["replay_rejections"]+=1
            else:totals["invariant_failures"]+=1
    return {"provenance":"seeded cleartext specification stress; no on-chain validation",
            "seed":seed,"epochs":epochs,"requests_per_epoch":requests,**totals}


if __name__=="__main__":
    output=audit()
    print(json.dumps(output,indent=2))
    raise SystemExit(bool(output["invariant_failures"]))
