"""Server-side validation of the same integer-paisa ledger used by the browser."""
from datetime import date, datetime
from zoneinfo import ZoneInfo
from collections import defaultdict
import re

BUILTIN = [
    ("breakfast", "Breakfast", "sandwich"),
    ("lunch", "Lunch", "utensils"),
    ("dinner", "Dinner", "bowl"),
    ("snacks", "Snacks", "coffee"),
    ("transport", "Transport", "bus"),
    ("other", "Other", "dots"),
]
MAX_AMOUNT = 100_000_000_000
ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,100}$")
MONTH_RE = re.compile(r"^\d{4}-\d{2}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def initial_state():
    return {
        "version": 1,
        "accounts": [{"id": "cash", "type": "Cash", "name": "Cash", "opening": 0}],
        "categories": [{"id": i, "name": n, "icon": icon, "builtin": True} for i, n, icon in BUILTIN],
        "transactions": [], "bills": [], "budgets": [], "lastAccount": "cash",
    }


def is_empty(state):
    """An account may only import before adding any personal records."""
    return isinstance(state, dict) and {"budgets": [], **state} == initial_state()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def valid_date(value):
    if not isinstance(value, str) or not DATE_RE.fullmatch(value):
        return False
    try:
        return date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


def safe_id(value):
    return isinstance(value, str) and ID_RE.fullmatch(value) and value not in {"__proto__", "constructor", "prototype"}


def name_ok(value, limit, allow_empty=False):
    return isinstance(value, str) and len(value) <= limit and (allow_empty or bool(value.strip())) and not any(ord(c) < 32 or ord(c) == 127 or 0xD800 <= ord(c) <= 0xDFFF for c in value)


def amount_ok(value, allow_zero=False):
    return type(value) is int and (0 if allow_zero else 1) <= value <= MAX_AMOUNT


def records(value, limit, label):
    require(isinstance(value, list) and len(value) <= limit and all(isinstance(v, dict) for v in value), f"Invalid {label}.")
    return value


def validate_state(state):
    """Return a sanitized ledger or raise ValueError; reject unauthorized or inconsistent data."""
    require(isinstance(state, dict) and type(state.get("version")) is int and state["version"] == 1, "Invalid ledger version.")
    accounts = records(state.get("accounts"), 200, "accounts")
    categories = records(state.get("categories"), 200, "categories")
    bills = records(state.get("bills"), 15000, "fixed expenses")
    tx = records(state.get("transactions"), 20000, "transactions")
    budgets = records(state.get("budgets", []), 15000, "budgets")
    clean = {"version": 1, "accounts": [], "categories": [], "transactions": [], "bills": [], "budgets": [], "lastAccount": state.get("lastAccount")}
    acc_ids, acc_names = set(), set()
    for a in accounts:
        aid, typ, name, opening = a.get("id"), a.get("type"), a.get("name"), a.get("opening")
        require(safe_id(aid) and aid not in acc_ids and typ in ("Cash", "Bank", "MFS") and name_ok(name, 60) and amount_ok(opening, True), "Invalid account.")
        require((typ == "Cash") == (aid == "cash") and (aid != "cash" or name == "Cash"), "Cash is a permanent account.")
        require(name.strip().casefold() not in acc_names, "Duplicate account name.")
        acc_ids.add(aid); acc_names.add(name.strip().casefold())
        clean["accounts"].append({"id": aid, "type": typ, "name": name, "opening": opening})
    require("cash" in acc_ids and safe_id(clean["lastAccount"]) and clean["lastAccount"] in acc_ids, "Missing account or invalid default payment source.")

    defaults = {i: (n, icon) for i, n, icon in BUILTIN}
    cat_ids, cat_names = set(), set()
    for c in categories:
        cid, name, icon, builtin = c.get("id"), c.get("name"), c.get("icon"), c.get("builtin")
        require(safe_id(cid) and cid not in cat_ids and name_ok(name, 50) and type(builtin) is bool, "Invalid category.")
        require((cid in defaults and builtin and defaults[cid] == (name, icon)) or (cid not in defaults and not builtin and icon == "tag"), "Invalid category definition.")
        require(name.strip().casefold() not in cat_names, "Duplicate category name.")
        cat_ids.add(cid); cat_names.add(name.strip().casefold()); clean["categories"].append({"id": cid, "name": name, "icon": icon, "builtin": builtin})
    require(set(defaults).issubset(cat_ids), "Default categories cannot be removed.")

    current = datetime.now(ZoneInfo("Asia/Dhaka")).date().isoformat()
    by_budget, budget_names = {}, set()
    for budget in budgets:
        bid, month, name, amount = budget.get("id"), budget.get("month"), budget.get("name"), budget.get("amount")
        require(safe_id(bid) and bid not in by_budget and isinstance(month, str) and MONTH_RE.fullmatch(month) and valid_date(month + "-01") and month <= current[:7], "Invalid budget month or ID.")
        require(name_ok(name, 80) and amount_ok(amount), "Invalid budget name or amount.")
        key = (month, name.strip().casefold())
        require(key not in budget_names, "A budget with this name already exists in this month.")
        budget_names.add(key)
        item = {"id": bid, "month": month, "name": name, "amount": amount}
        by_budget[bid] = item
        clean["budgets"].append(item)

    by_bill = {}
    for b in bills:
        bid, month, name, amount, due = b.get("id"), b.get("month"), b.get("name"), b.get("amount"), b.get("due", "")
        require(safe_id(bid) and bid not in by_bill and isinstance(month, str) and MONTH_RE.fullmatch(month) and valid_date(month + "-01") and month <= current[:7], "Invalid fixed expense month.")
        require(name_ok(name, 80) and amount_ok(amount) and isinstance(due, str) and (not due or (valid_date(due) and due[:7] == month)), "Invalid fixed expense.")
        item = {"id": bid, "month": month, "name": name, "amount": amount, "due": due}
        by_bill[bid] = item; clean["bills"].append(item)

    seen, salaries, paid = set(), set(), set()
    daily = defaultdict(lambda: defaultdict(int))
    for t in tx:
        tid, kind = t.get("id"), t.get("kind")
        amount, day, source, name = t.get("amount"), t.get("date"), t.get("accountId"), t.get("name", "")
        require(safe_id(tid) and tid not in seen and kind in ("salary", "extra", "expense", "bill", "transfer"), "Invalid transaction.")
        require(amount_ok(amount) and valid_date(day) and day <= current and safe_id(source) and source in acc_ids and name_ok(name, 100, kind == "expense"), "Invalid transaction amount, date, account or description.")
        item = {"id": tid, "kind": kind, "amount": amount, "date": day, "accountId": source, "name": name}
        seen.add(tid)
        require(kind == "expense" or "budgetId" not in t, "Only daily expenses can use a budget.")
        if kind in ("salary", "extra"):
            if kind == "salary":
                require(day[:7] not in salaries, "Only one salary is allowed per month.")
                require(name == "Salary", "Invalid salary description.")
                salaries.add(day[:7])
            daily[day][source] += amount
        else:
            daily[day][source] -= amount
            if kind == "expense":
                cid = t.get("categoryId")
                require(safe_id(cid) and cid in cat_ids and (cid != "other" or bool(name.strip())), "Invalid expense category or description.")
                item["categoryId"] = cid
                if "budgetId" in t:
                    budget_id = t["budgetId"]
                    require(safe_id(budget_id) and budget_id in by_budget and by_budget[budget_id]["month"] == day[:7], "Choose a budget for the expense month.")
                    item["budgetId"] = budget_id
            elif kind == "bill":
                bid = t.get("billId")
                require(safe_id(bid) and bid in by_bill and bid not in paid, "Invalid fixed expense payment.")
                b = by_bill[bid]
                require(amount == b["amount"] and day[:7] == b["month"] and name == b["name"], "Payment must match the fixed expense.")
                item["billId"] = bid; paid.add(bid)
            else:
                target = t.get("toAccountId")
                require(safe_id(target) and target in acc_ids and target != source, "Choose two accounts for a transfer.")
                item["toAccountId"] = target
                daily[day][target] += amount
        clean["transactions"].append(item)

    balances = {a["id"]: a["opening"] for a in clean["accounts"]}
    for day, deltas in sorted(daily.items()):
        for account, delta in deltas.items():
            balances[account] += delta
            require(balances[account] >= 0, f"Insufficient account balance on {day}.")
            require(balances[account] <= 9_007_199_254_740_991, "Account balance is too large.")
    require(sum(balances.values()) <= 9_007_199_254_740_991, "Total balance is too large.")
    return clean
