"""Local *cleartext* reference model for an encrypted policy contract.
No keys, money, RPC or FHE operations; never deploy this as a confidential contract.
"""
from dataclasses import dataclass, field
from enum import Enum

class Outcome(str, Enum):
    APPROVED="approved"
    REVIEW="review"
    DENIED="denied"

@dataclass(frozen=True)
class Payment:
    request_id: str
    agent: str
    recipient: str
    amount: int
    day: int

@dataclass
class Vault:
    daily_limit: int
    approval_threshold: int
    agents: frozenset[str]
    recipients: frozenset[str]
    paused: bool=False
    spent: dict[tuple[str,int],int]=field(default_factory=dict)
    used: set[str]=field(default_factory=set)
    def __post_init__(self):
        if type(self.daily_limit) is not int or type(self.approval_threshold) is not int or not 0<self.approval_threshold<=self.daily_limit:
            raise ValueError("invalid limits")
    def evaluate(self, p:Payment, *, current_day:int, human_approved:bool=False)->Outcome:
        # Authorization is modeled as trusted identity input, not cryptographic authentication.
        if self.paused or not p.request_id or p.request_id in self.used or p.agent not in self.agents or p.recipient not in self.recipients:
            return Outcome.DENIED
        if type(p.amount) is not int or p.amount<=0 or type(p.day) is not int or p.day!=current_day:
            return Outcome.DENIED
        key=(p.agent,p.day)
        if self.spent.get(key,0)+p.amount>self.daily_limit:
            return Outcome.DENIED
        if p.amount>self.approval_threshold and human_approved is not True:
            return Outcome.REVIEW
        self.spent[key]=self.spent.get(key,0)+p.amount
        self.used.add(p.request_id)
        return Outcome.APPROVED
