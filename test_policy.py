import unittest
from policy import Vault,Payment,Outcome as O
class PolicyTests(unittest.TestCase):
    def setUp(self): self.v=Vault(100,40,frozenset({"a","b"}),frozenset({"r"}))
    def p(self,amount=20,r="r",agent="a",day=1,key="1"): return Payment(key,agent,r,amount,day)
    def check(self,p,expected,**kw): self.assertEqual(self.v.evaluate(p,current_day=1,**kw),expected)
    def test_approved(self): self.check(self.p(),O.APPROVED)
    def test_unknown_agent(self): self.check(self.p(agent="x"),O.DENIED)
    def test_unknown_recipient(self): self.check(self.p(r="x"),O.DENIED)
    def test_invalid_amount(self):
        for a in (0,-1,True,1.2,"20",101):
            with self.subTest(a=a): self.check(self.p(amount=a),O.DENIED)
    def test_threshold(self):
        self.check(self.p(40),O.APPROVED)
        self.check(self.p(41,key="2"),O.REVIEW)
        self.check(self.p(41,key="2"),O.APPROVED,human_approved=True)
        self.check(self.p(20,key="3"),O.DENIED)
    def test_replay(self):
        self.check(self.p(),O.APPROVED);self.check(self.p(),O.DENIED)
    def test_review_non_mutating(self):
        self.check(self.p(50),O.REVIEW);self.assertEqual(self.v.spent,{})
    def test_pause(self):
        self.v.paused=True;self.check(self.p(),O.DENIED,human_approved=True)
    def test_wrong_day(self): self.check(self.p(day=2),O.DENIED)
    def test_isolation(self):
        self.check(self.p(100),O.APPROVED,human_approved=True)
        self.check(self.p(key="2",agent="b"),O.APPROVED)
    def test_bad_config(self):
        with self.assertRaises(ValueError): Vault(1,2,frozenset(),frozenset())
if __name__=="__main__": unittest.main()
