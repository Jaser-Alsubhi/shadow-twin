from shadowtwin.attack import attack, constants, parcels
from shadowtwin.assess import money, verdict
from shadowtwin.explain import rule_lines, rules_used
from shadowtwin.repair import repair
from shadowtwin.runner import Parcel
from shadowtwin.sandbox import load

GOOD = """def price_parcel(weight_g, zone, fragile, member, value, day):
    # Rule 1
    if zone not in (1, 2, 3, 4):
        return ("REJECT", 0)
    # Rule 2
    price = 1000
    # Rule 3
    if value > 50000:
        price += 200
    return ("OK", price)
"""
BAD = GOOD.replace("price += 200", "price += 0")


def legacy(p):
    return load(GOOD)(p.weight_g, p.zone, p.fragile, p.member, p.value, p.day)


def test_attack_probes_each_side_of_a_threshold():
    assert constants(GOOD)[-1] == 50000
    values = {p.value for p in parcels(GOOD, 500)}
    assert {49999, 50000, 50001} <= values


def test_attack_finds_a_wrong_rule():
    assert attack(legacy, load(BAD), BAD, 500).mismatches
    assert not attack(legacy, load(GOOD), GOOD, 500).mismatches


def test_rules_used_names_the_rules_that_did_something():
    lines = rule_lines(GOOD)
    assert rules_used(load(GOOD), Parcel(1, 2, False, False, 60000, 1), lines) == [2, 3]
    assert rules_used(load(GOOD), Parcel(1, 9, False, False, 0, 1), lines) == [1]


def test_money_and_verdict():
    wrong = [(None, ("OK", 1200), ("OK", 1000))]
    assert money(wrong, 10_000)["undercharged"] == 200
    assert verdict(0.99, 0.99) == "No go"
    assert verdict(1, 1) == "Go, in stages"


def test_repair_keeps_only_a_better_twin():
    def ask(prompt):
        if "Try to break" in prompt:
            return ('[{"weight_g": 1, "zone": 2, "fragile": false, "member": false, '
                    '"value": 50001, "day": 1}]')
        return f"```markdown\n1. fixed\n```\n```python\n{GOOD}```"

    outcome = repair(legacy, BAD, "1. wrong", ask)
    assert outcome["critic_found"] == 1
    assert outcome["after"] == (1.0, 1.0)
    assert outcome["code"] == GOOD
