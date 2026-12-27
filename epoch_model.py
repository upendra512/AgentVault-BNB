"""Cleartext executable specification for the draft single-agent FHE contract.

No encryption or payment execution. This model mirrors contract reservation
semantics: every evaluated nonce is consumed, including a denied request.
"""
from dataclasses import dataclass, field

MAX_U64 = (1 << 64) - 1


@dataclass
class EpochAllowance:
    agent: str
    epoch: int = -1
    remaining: int = 0
    threshold: int = 0
    paused: bool = False
    recipients: set[str] = field(default_factory=set)
    used_nonces: set[tuple[int, str]] = field(default_factory=set)
    approvals: set[tuple[int, str, str, int]] = field(default_factory=set)

    def configure(self, epoch: int, limit: int, threshold: int):
        if type(epoch) is not int or epoch <= self.epoch:
            raise ValueError("epochs must strictly increase")
        if any(type(n) is not int or not 0 <= n <= MAX_U64 for n in (limit, threshold)):
            raise ValueError("invalid uint64")
        self.epoch, self.remaining, self.threshold = epoch, limit, min(limit, threshold)

    def approve(self, epoch: int, nonce: str, recipient: str, amount: int):
        if (epoch, nonce) in self.used_nonces:
            raise ValueError("nonce consumed")
        self.approvals.add((epoch, nonce, recipient, amount))

    def reserve(self, agent: str, epoch: int, nonce: str, recipient: str, amount: int) -> bool:
        key = (epoch, nonce)
        if (self.epoch < 0 or self.paused or agent != self.agent or epoch != self.epoch
                or recipient not in self.recipients or not nonce or key in self.used_nonces):
            raise ValueError("invalid request")
        if type(amount) is not int or not 0 <= amount <= MAX_U64:
            raise ValueError("invalid uint64")
        allowed = (0 < amount <= self.remaining and
                   (amount <= self.threshold or (epoch, nonce, recipient, amount) in self.approvals))
        self.used_nonces.add(key)
        if allowed:
            self.remaining -= amount
        return allowed
