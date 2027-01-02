"""Example files for the tools. Each comes from a small made-up system whose rules are written here, so the result can be checked."""
import math
import random
from datetime import date, timedelta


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


def _table(head: str, seed: int, make, n: int = 1500) -> str:
    rng = random.Random(seed)
    return _csv(head, [make(rng) for _ in range(n)])


def _half(x: float) -> float:
    """Money rounded half up, as most core systems do it."""
    return math.floor(x * 100 + 0.5 + 1e-7) / 100


def _money(x: float) -> str:
    return f"{_half(x):.2f}"


def _level(amount: float, rate: float, months: int) -> float:
    i = rate / 1200
    return amount * i / (1 - (1 + i) ** -months)


# Lending

def instalment() -> str:
    def make(r):
        a, rate, m = 1000 * r.randint(5, 500), r.choice((3.5, 4.25, 5.0, 6.9, 8.5)), r.choice((12, 24, 36, 48, 60))
        return [a, rate, m, _money(_level(a, rate, m))]
    return _table("amount,annual_rate,months,instalment", 11, make)


def murabaha() -> str:
    def make(r):
        a, rate, y = 500 * r.randint(10, 600), r.choice((2.5, 3.0, 3.75, 4.5)), r.randint(1, 5)
        return [a, rate, y, _money((a + a * rate * y / 100) / (12 * y))]
    return _table("price,profit_rate,years,monthly_payment", 12, make)


def eligibility() -> str:
    def make(r):
        pay, debts, new = 500 * r.randint(8, 80), 50 * r.randint(0, 120), 50 * r.randint(4, 160)
        return [pay, debts, new, "approve" if (debts + new) / pay <= 0.45 else "decline"]
    return _table("salary,current_debts,new_instalment,decision", 13, make)


def settlement() -> str:
    def make(r):
        left, profit = 100 * r.randint(10, 3000), 10 * r.randint(5, 2000)
        return [left, profit, _money(left + min(profit, left * 0.015))]
    return _table("principal_left,profit_left,early_settlement", 14, make)


# Accounts

def balance() -> str:
    def make(r):
        rows = []
        for account in range(1, 121):
            have = 100 * r.randint(5, 200)
            for line in range(14):
                kind = r.choice(("deposit", "withdrawal", "withdrawal"))
                amount = 10 * r.randint(1, 300)
                fee = 0
                if kind == "deposit":
                    have += amount
                else:
                    fee = 35 if amount > have else 2
                    have -= amount + fee
                rows.append([f"A{account}", line + 1, kind, amount, _money(have)])
        return rows
    return _csv("account,line,kind,amount,balance", make(random.Random(15)))


def savings() -> str:
    def make(r):
        have, start, days = 100 * r.randint(10, 5000), date(2026, 1, 1) + timedelta(r.randrange(300)), r.randint(1, 180)
        rate = r.choice((1.5, 2.0, 3.25, 4.0))
        return [have, rate, start.isoformat(), (start + timedelta(days)).isoformat(), _money(have * rate / 100 * days / 365)]
    return _table("balance,annual_rate,from_date,to_date,interest", 16, make)


def deposit() -> str:
    def make(r):
        a, rate, m = 1000 * r.randint(1, 500), r.choice((2.4, 3.6, 4.8)), r.choice((3, 6, 12, 24, 36))
        return [a, rate, m, _money(a * (1 + rate / 1200) ** m)]
    return _table("deposit,annual_rate,months,at_maturity", 17, make)


def account_fee() -> str:
    def make(r):
        low, kind = 100 * r.randint(0, 90), r.choice(("current", "salary", "youth"))
        return [low, kind, "25.00" if kind == "current" and low < 3000 else "0.00"]
    return _table("lowest_balance,account_type,monthly_fee", 18, make)


# Cards

def cashback() -> str:
    def make(r):
        spend, card = r.randint(100, 2_000_000) / 100, r.choice(("classic", "gold", "platinum"))
        rate = {"classic": 0.005, "gold": 0.01, "platinum": 0.02}[card]
        return [spend, card, _money(min(spend * rate, 100))]
    return _table("spend,card,cashback", 19, make)


def fx() -> str:
    def make(r):
        amount, money = r.randint(100, 900_000) / 100, r.choice(("USD", "EUR", "GBP"))
        rate = {"USD": 3.75, "EUR": 4.1, "GBP": 4.76}[money]
        return [amount, money, _money(amount * rate * 1.0275)]
    return _table("amount,currency,charged_sar", 20, make)


def cash_fee() -> str:
    def make(r):
        amount, where = 50 * r.randint(1, 200), r.choice(("inside", "abroad"))
        fee = max(75, amount * 0.03) if where == "abroad" else (0 if amount <= 500 else 10)
        return [amount, where, _money(fee)]
    return _table("cash,where,fee", 21, make)


def late_fee() -> str:
    def make(r):
        due, late = 10 * r.randint(5, 2000), r.randint(0, 40)
        return [due, late, _money(0 if late <= 5 else min(due * 0.05, 150))]
    return _table("amount_due,days_late,late_fee", 22, make)


# Fintech and payments

def merchant() -> str:
    def make(r):
        sale, card = r.randint(100, 900_000) / 100, r.choice(("mada", "visa"))
        fee = _half(min(sale * 0.008, 160) if card == "mada" else sale * 0.025)
        return [sale, card, _money(fee), _money(sale - fee)]
    return _table("sale,scheme,fee,paid_to_merchant", 23, make)


def bnpl() -> str:
    def make(r):
        basket, paid, old = 10 * r.randint(2, 900), r.randint(0, 30), r.randint(0, 5)
        limit = 5000 if paid >= 10 else 2000
        return [basket, paid, old, "decline" if old > 2 or basket > limit else "approve"]
    return _table("basket,paid_orders,open_orders,decision", 24, make)


def wallet() -> str:
    def make(r):
        level, sent, amount = r.choice(("basic", "verified")), 100 * r.randint(0, 250), 50 * r.randint(1, 200)
        limit = 20_000 if level == "verified" else 3000
        return [level, sent, amount, "block" if sent + amount > limit else "allow"]
    return _table("wallet,sent_this_month,amount,result", 25, make)


def transfer() -> str:
    def make(r):
        amount, to = r.randint(100, 5_000_000) / 100, r.choice(("local", "instant", "abroad"))
        fee = {"local": 1.0, "instant": 0.5 if amount <= 2500 else 1.0, "abroad": 25.0}[to]
        return [amount, to, _money(fee), _money(_half(fee * 0.15) + fee + amount)]
    return _table("amount,type,fee,total_taken", 26, make)


# Insurance and payroll

def premium() -> str:
    def make(r):
        car, age, clean = 1000 * r.randint(20, 400), r.randint(18, 70), r.randint(0, 5)
        price = car * (0.045 if age < 25 else 0.028) * (1 - 0.05 * clean)
        return [car, age, clean, _money(price)]
    return _table("car_value,driver_age,clean_years,premium", 27, make)


def end_of_service() -> str:
    def make(r):
        pay, years = 100 * r.randint(40, 500), r.randint(1, 20)
        return [pay, years, _money(pay * 0.5 * min(years, 5) + pay * max(years - 5, 0))]
    return _table("last_salary,years,award", 28, make)


# What the "Find the rules" page offers: sector, then (name, English, Arabic, answer columns, account column, order column).
CATALOG = (
    ("Lending", "التمويل", (("instalment", "Loan instalment", "قسط القرض"), ("murabaha", "Murabaha payment", "قسط المرابحة"),
                            ("eligibility", "Loan decision", "قرار التمويل"), ("settlement", "Early settlement", "السداد المبكر"), ("loan", "Admin fee", "الرسوم الإدارية"))),
    ("Accounts", "الحسابات", (("balance", "Running balance", "الرصيد الجاري", "balance", "account", "line"), ("savings", "Savings interest", "عائد الادخار"),
                              ("deposit", "Term deposit", "الوديعة لأجل"), ("account_fee", "Monthly fee", "الرسوم الشهرية"))),
    ("Cards", "البطاقات", (("cashback", "Cashback", "الاسترداد النقدي"), ("fx", "Foreign spend", "الشراء بعملة أجنبية"), ("cash_fee", "Cash withdrawal", "السحب النقدي"), ("late_fee", "Late fee", "رسوم التأخير"))),
    ("Fintech", "التقنية المالية", (("merchant", "Merchant fee", "رسوم التاجر", "fee,paid_to_merchant"), ("bnpl", "Buy now, pay later", "اشترِ الآن وادفع لاحقاً"),
                                   ("wallet", "Wallet limit", "حد المحفظة"), ("transfer", "Transfer fee", "رسوم التحويل", "fee,total_taken"))),
    ("Insurance and payroll", "التأمين والرواتب", (("premium", "Car premium", "قسط التأمين"), ("claims", "Claims", "المطالبات"), ("payroll", "Net pay", "صافي الراتب"), ("end_of_service", "End of service", "نهاية الخدمة"))),
)

MADE = {"old": old, "new": new, **{item[0]: globals()[item[0]] for _, _, items in CATALOG for item in items}}
