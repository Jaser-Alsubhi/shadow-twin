from shadowtwin.agent import run_agent
from shadowtwin.prober import Recorder


def fake_legacy(p):
    return "OK", 500 + p.weight_g // 1000


def test_agent_learns_from_mismatches():
    reply = ("```markdown\n1. price\n```\n```python\ndef price_parcel(weight_g, zone, fragile, "
             "member, value, day):\n    return 'OK', {}\n```")
    answers = iter([reply.format("0"), reply.format("500 + weight_g // 1000")])
    result = run_agent(Recorder(fake_legacy), lambda _: next(answers), log=lambda _: None)
    assert result["history"] == [0.0, 1.0]
    assert result["holdout_rate"] == 1.0
