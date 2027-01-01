"""Example files for the tools. Each comes from a small made-up system whose rules are written here, so the result can be checked."""
import random


def _csv(head: str, rows) -> str:
    return head + "\n" + "\n".join(",".join(str(x) for x in r) for r in rows) + "\n"


def _payroll(rng) -> list:
    return [3000 + 100 * rng.randrange(150), rng.randrange(40), rng.choice(("office", "field", "night"))]


def _net(basic: int, hours: int, shift: str, new: bool = False) -> str:
    """Allowance by shift, 45 for an extra hour, and 300 off above 12,000. The new system forgot the night shift from 30 hours up."""
    rate = {"office": 1.1, "field": 1.2, "night": 1.25}[shift]
    extra = 40 if new and shift == "night" and hours >= 30 else 45
    return f"{basic * rate + hours * extra - (300 if basic > 12_000 else 0):.2f}"


def payroll() -> str:
    rng = random.Random(4)
    rows = [_payroll(rng) for _ in range(1500)]
    return _csv("basic,extra_hours,shift,net_pay", [[*r, _net(*r)] for r in rows])


def old() -> str:
    rng = random.Random(8)
    return _csv("employee,basic,extra_hours,shift,net_pay", [[1001 + i, *r, _net(*r)] for i, r in enumerate(_payroll(rng) for _ in range(1200))])


def new() -> str:
    rng = random.Random(8)
    return _csv("employee,basic,extra_hours,shift,net_pay", [[1001 + i, *r, _net(*r, new=True)] for i, r in enumerate(_payroll(rng) for _ in range(1200))])


def loan() -> str:
    rng, rows = random.Random(3), []
    for _ in range(1500):
        amount, years, staff = 1000 * rng.randint(5, 300), rng.randint(1, 6), rng.choice(("yes", "no"))
        rows.append([amount, years, staff, f"{min(amount * (0.01 if staff == 'yes' else 0.015) + 25, 2500):.2f}"])
    return _csv("amount,years,staff,admin_fee", rows)


def claims() -> str:
    rng, rows = random.Random(6), []
    for _ in range(1500):
        age, cost, late = rng.randint(1, 20), 50 * rng.randint(2, 400), rng.randint(0, 60)
        rows.append([age, cost, late, "refuse" if late > 30 or age > 15 else "manager" if cost > 10_000 else "pay"])
    return _csv("policy_years,claim,days_late,decision", rows)


MADE = {"payroll": payroll, "old": old, "new": new, "loan": loan, "claims": claims}
