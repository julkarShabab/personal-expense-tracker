import os
import json
import uuid
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from app import create_app, COOKIE
from ledger import initial_state, validate_state


class TrackerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = str(Path(self.temp.name) / "tracker.sqlite3")
        self.dbconfig = self.database_config()
        self.app = create_app({**self.dbconfig, "TESTING": True, "HOSTED": False, "PRODUCTION": False, "ALLOW_SIGNUP": True})
        self.client = self.app.test_client()
        self.header = {"X-Expense-Request": "1"}
        self.day = datetime.now(ZoneInfo("Asia/Dhaka")).date().isoformat()
        self.month = self.day[:7]

    def database_config(self):
        return {"DATABASE": self.path, "DATABASE_URL": ""}

    def read_password(self):
        db = self.app.extensions["tracker_database"].connect()
        try:
            return db.execute("SELECT password_hash FROM users").fetchone()["password_hash"]
        finally:
            db.close()

    def tearDown(self):
        self.temp.cleanup()

    def sign_up(self, client=None, username="julkar_test"):
        c = client or self.client
        response = c.post("/api/signup", json={"username": username, "password": "Test-password-123!"}, headers=self.header)
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertIn("HttpOnly", response.headers["Set-Cookie"])
        self.assertIn("SameSite=Strict", response.headers["Set-Cookie"])
        return c.get("/api/state").get_json()

    def example(self):
        s = initial_state()
        s["accounts"] += [
            {"id":"bank","type":"Bank","name":"Prime Bank","opening":0},
            {"id":"bkash","type":"MFS","name":"bKash","opening":0},
        ]
        s["categories"].append({"id":"medicine","name":"Medicine","icon":"tag","builtin":False})
        s["bills"] += [
            {"id":"rent","month":self.month,"name":"Rent","amount":800000,"due":self.day},
            {"id":"wifi","month":self.month,"name":"WiFi","amount":100000,"due":""}
        ]
        def tx(id,kind,amount,account,name,**kw):
            return dict(id=id,kind=kind,amount=amount,accountId=account,name=name,date=self.day,**kw)
        s["transactions"] += [
            tx("salary","salary",3000000,"bank","Salary"),
            tx("gift","extra",300000,"cash","Gift"),
            tx("rentpaid","bill",800000,"bank","Rent",billId="rent"),
            tx("transfer","transfer",500000,"bank","Transfer",toAccountId="bkash"),
            tx("daily","expense",15000,"bkash","",categoryId="medicine"),
        ]
        s["lastAccount"]="bkash"
        return s

    def write(self, client, state, revision, csrf, path="/api/state", method="PUT"):
        return client.open(path, method=method, json={"state":state,"revision":revision,"budgetSchema":1},
                           headers={**self.header, "X-CSRF-Token":csrf})

    def test_auth_required_and_invalid_password(self):
        self.assertEqual(self.client.get("/api/state").status_code,401)
        self.assertEqual(self.client.get("/").status_code,302)
        self.assertEqual(self.client.post("/api/signup",json={"username":"test_user","password":"short"},headers=self.header).status_code,400)
        self.sign_up()
        self.assertEqual(self.client.get("/").status_code,200)
        # Invalid credentials cannot establish a session.
        other=self.app.test_client()
        r=other.post("/api/login",json={"username":"julkar_test","password":"wrong-password"},headers=self.header)
        self.assertEqual(r.status_code,401)
        self.assertEqual(other.get("/api/state").status_code,401)
        saved = self.read_password()
        self.assertTrue(saved.startswith("scrypt:"))
        self.assertNotIn("Test-password",saved)

    def test_sync_isolation_and_stale_write(self):
        first=self.sign_up()
        s=self.example()
        response=self.write(self.client,s,0,first["csrf"])
        self.assertEqual(response.status_code,200,response.get_json())
        self.assertEqual(response.get_json()["revision"],1)
        # Second device with same username sees identical data.
        device=self.app.test_client()
        login=device.post("/api/login",json={"username":"JULKAR_TEST","password":"Test-password-123!"},headers=self.header)
        self.assertEqual(login.status_code,200)
        data=device.get("/api/state").get_json()
        self.assertEqual(data["state"],validate_state(s))
        self.assertEqual(data["revision"],1)
        self.assertEqual(self.write(self.client,initial_state(),0,first["csrf"]).status_code,409)
        second=self.app.test_client()
        second_state=self.sign_up(second,"another_user")
        self.assertEqual(second_state["state"],initial_state())
        self.assertNotEqual(second_state["csrf"],first["csrf"])
        self.assertEqual(self.write(second,s,0,first["csrf"]).status_code,403)
        self.assertEqual(second.get("/api/state").get_json()["state"],initial_state())
        self.assertEqual(self.client.get("/api/state").get_json()["state"],validate_state(s))

    def test_csrf_origin_and_invalid_ledger(self):
        data=self.sign_up()
        self.assertEqual(self.client.put("/api/state",json={"state":initial_state(),"revision":0},headers=self.header).status_code,403)
        cross=self.client.put("/api/state",json={"state":initial_state(),"revision":0},
                              headers={**self.header,"X-CSRF-Token":data["csrf"],"Origin":"https://untrusted.example"})
        self.assertEqual(cross.status_code,403)
        broken=self.example()
        broken["transactions"][-1]["amount"]=999999999
        self.assertEqual(self.write(self.client,broken,0,data["csrf"]).status_code,400)
        broken=self.example()
        broken["transactions"][-1]["categoryId"]="missing"
        self.assertEqual(self.write(self.client,broken,0,data["csrf"]).status_code,400)
        broken=self.example()
        broken["transactions"][1]["accountId"]="other_user_account"
        self.assertEqual(self.write(self.client,broken,0,data["csrf"]).status_code,400)
        self.assertEqual(self.client.get("/api/state").get_json()["revision"],0)

    def test_import_reset_logout_and_persistence(self):
        data=self.sign_up()
        s=self.example()
        result=self.write(self.client,s,0,data["csrf"],"/api/import","POST")
        self.assertEqual(result.status_code,200,result.get_json())
        self.assertEqual(self.write(self.client,s,1,data["csrf"],"/api/import","POST").status_code,409)
        # Re-open database in a new app instance.
        another=create_app({**self.dbconfig,"TESTING":True,"HOSTED":False,"PRODUCTION":False})
        device=another.test_client()
        device.post("/api/login",json={"username":"julkar_test","password":"Test-password-123!"},headers=self.header)
        restored=device.get("/api/state").get_json()
        self.assertEqual(restored["state"],validate_state(s))
        reset=self.write(self.client,initial_state(),1,data["csrf"])
        self.assertEqual(reset.status_code,200)
        self.assertEqual(device.get("/api/state").get_json()["state"],initial_state())
        logout=self.client.post("/api/logout",json={},headers={**self.header,"X-CSRF-Token":data["csrf"]})
        self.assertEqual(logout.status_code,200)
        self.assertEqual(self.client.get("/api/state").status_code,401)
        self.assertEqual(device.get("/api/state").status_code,200)

    def test_duplicate_and_concurrent_revision(self):
        first = self.sign_up()
        def duplicate(username):
            c = self.app.test_client()
            return c.post("/api/signup", json={"username": username, "password": "Test-password-123!"}, headers=self.header).status_code
        self.assertEqual(duplicate("JULKAR_TEST"), 409)
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(duplicate, ["new_user", "NEW_USER"]))
        self.assertEqual(sorted(results), [200,409])
        cookie = self.client.get_cookie(COOKIE)
        def attempt(state):
            c = self.app.test_client()
            c.set_cookie(COOKIE, cookie.value)
            return self.write(c,state,0,first["csrf"]).status_code
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(attempt,[self.example(),initial_state()]))
        self.assertEqual(sorted(results),[200,409])
        self.assertEqual(self.client.get("/api/state").get_json()["revision"],1)

    def test_signup_can_be_closed_and_login_still_works(self):
        self.sign_up()
        closed = create_app({**self.dbconfig, "TESTING": True, "HOSTED":False, "PRODUCTION":False, "ALLOW_SIGNUP":False})
        client = closed.test_client()
        r = client.post("/api/signup", json={"username":"blocked_user","password":"Test-password-123!"}, headers=self.header)
        self.assertEqual(r.status_code,403)
        r = client.post("/api/login", json={"username":"julkar_test","password":"Test-password-123!"}, headers=self.header)
        self.assertEqual(r.status_code,200)
        self.assertEqual(client.get("/api/state").status_code,200)

    def test_rate_limit(self):
        for _ in range(8):
            r = self.client.post("/api/login", json={"username":"unknown_user","password":"Test-password-123!"}, headers=self.header)
            self.assertEqual(r.status_code,401)
        r = self.client.post("/api/login", json={"username":"unknown_user","password":"Test-password-123!"}, headers=self.header)
        self.assertEqual(r.status_code,429)

    def test_budget_lifecycle_and_legacy_clients(self):
        first = self.sign_up()
        old = self.example()
        del old["budgets"]
        # Simulate a version-1 database row that existed before this patch.
        db = self.app.extensions["tracker_database"].connect()
        try:
            db.execute("UPDATE ledgers SET state_json=?", (json.dumps(old),))
        finally:
            db.close()
        current = self.client.get("/api/state").get_json()
        self.assertEqual(current["state"]["budgets"], [])
        self.assertEqual(current["state"]["transactions"], old["transactions"])
        state = current["state"]
        state["budgets"].append({"id":"supper","name":"Office supper","month":self.month,"amount":100000})
        response = self.write(self.client,state,0,first["csrf"])
        self.assertEqual(response.status_code,200,response.get_json())
        self.assertEqual(response.get_json()["state"]["transactions"],old["transactions"])
        state["transactions"] += [
            {"id":"meal1","kind":"expense","categoryId":"dinner","budgetId":"supper","name":"Supper","amount":12000,"date":self.day,"accountId":"cash"},
            {"id":"meal2","kind":"expense","categoryId":"dinner","budgetId":"supper","name":"Supper","amount":18000,"date":self.day,"accountId":"bkash"},
        ]
        response = self.write(self.client,state,1,first["csrf"])
        self.assertEqual(response.status_code,200,response.get_json())
        self.assertEqual(response.get_json()["state"]["transactions"][-1]["budgetId"],"supper")
        old_write = self.client.put("/api/state",json={"state":old,"revision":2},
                                    headers={**self.header,"X-CSRF-Token":first["csrf"]})
        self.assertEqual(old_write.status_code,409)
        self.assertIn("Reload", old_write.get_json()["error"])
        broken = json.loads(json.dumps(state))
        broken["transactions"][-1]["budgetId"] = "unknown"
        self.assertEqual(self.write(self.client,broken,2,first["csrf"]).status_code,400)
        broken = json.loads(json.dumps(state))
        broken["budgets"][0]["month"]="2000-01"
        self.assertEqual(self.write(self.client,broken,2,first["csrf"]).status_code,400)
        broken = json.loads(json.dumps(state))
        broken["budgets"][0]["amount"] = -1
        self.assertEqual(self.write(self.client,broken,2,first["csrf"]).status_code,400)
        broken = json.loads(json.dumps(state))
        broken["transactions"][0]["budgetId"] = "supper"
        self.assertEqual(self.write(self.client,broken,2,first["csrf"]).status_code,400)
        # Overspending is allowed as long as the actual source account can pay.
        state["transactions"][-1]["amount"]=110000
        state["budgets"][0]["amount"]=90000
        self.assertEqual(self.write(self.client,state,2,first["csrf"]).status_code,200)
        # Second device can see the exact same budget and expenses.
        other=self.app.test_client()
        self.assertEqual(other.post("/api/login",json={"username":"julkar_test","password":"Test-password-123!"},headers=self.header).status_code,200)
        self.assertEqual(other.get("/api/state").get_json()["state"],validate_state(state))
        # Budget deletion preserves every financial transaction and only unlinks it.
        state["budgets"]=[]
        for t in state["transactions"]:
            t.pop("budgetId",None)
        self.assertEqual(self.write(self.client,state,3,first["csrf"]).status_code,200)
        self.assertEqual(other.get("/api/state").get_json()["state"],validate_state(state))
        self.assertEqual(self.write(self.client,initial_state(),4,first["csrf"]).status_code,200)
        self.assertEqual(self.client.get("/api/state").get_json()["state"]["budgets"],[])

    def test_import_legacy_empty_ledger_and_budget_export(self):
        first=self.sign_up()
        legacy = initial_state()
        del legacy["budgets"]
        db = self.app.extensions["tracker_database"].connect()
        try:
            db.execute("UPDATE ledgers SET state_json=?", (json.dumps(legacy),))
        finally:
            db.close()
        data=self.example()
        data["budgets"]=[{"id":"supper","month":self.month,"name":"Office supper","amount":100000}]
        data["transactions"][-1]["budgetId"]="supper"
        r=self.write(self.client,data,0,first["csrf"],"/api/import","POST")
        self.assertEqual(r.status_code,200,r.get_json())
        self.assertEqual(r.get_json()["state"],validate_state(data))
        self.assertEqual(self.write(self.client,data,1,first["csrf"],"/api/import","POST").status_code,409)

    def test_static_assets_and_health(self):
        self.assertEqual(self.client.get("/healthz").status_code,200)
        for asset in ("styles.css","app.js","ledger.js","auth.js","auth.css"):
            with self.client.get("/static/"+asset) as response:
                self.assertEqual(response.status_code,200)

    def test_production_cookie(self):
        prod=create_app({**self.dbconfig,"TESTING":True,"HOSTED":False,"PRODUCTION":True,"PUBLIC_ORIGIN":"https://tracker.example.com"})
        c=prod.test_client()
        r=c.post("/api/signup",json={"username":"prod_user","password":"A-secure-password-123"},
                 headers={**self.header,"Origin":"https://tracker.example.com"},base_url="https://tracker.example.com")
        self.assertEqual(r.status_code,200)
        self.assertIn("Secure",r.headers["Set-Cookie"])
        self.assertIn("Strict-Transport-Security",r.headers)


@unittest.skipUnless(os.environ.get("TEST_DATABASE_URL"), "Set TEST_DATABASE_URL for real PostgreSQL tests.")
class PostgresTrackerTests(TrackerTests):
    """One isolated, randomly named schema per test; never use your main DB."""
    def database_config(self):
        import psycopg2
        from psycopg2 import sql
        url = os.environ["TEST_DATABASE_URL"]
        self.schema = "tracker_test_" + uuid.uuid4().hex
        conn = psycopg2.connect(url)
        conn.autocommit = True
        try:
            with conn.cursor() as cur:
                cur.execute(sql.SQL("CREATE SCHEMA {}").format(sql.Identifier(self.schema)))
        finally:
            conn.close()
        def cleanup():
            conn = psycopg2.connect(url)
            conn.autocommit = True
            try:
                with conn.cursor() as cur:
                    cur.execute(sql.SQL("DROP SCHEMA {} CASCADE").format(sql.Identifier(self.schema)))
            finally:
                conn.close()
        self.addCleanup(cleanup)
        parts = urlsplit(url)
        query = dict(parse_qsl(parts.query))
        query["options"] = "-csearch_path=" + self.schema
        test_url = urlunsplit(parts._replace(query=urlencode(query)))
        return {"DATABASE_URL": test_url, "DATABASE": self.path}

    def test_production_cookie(self):
        if dict(parse_qsl(urlsplit(self.dbconfig["DATABASE_URL"]).query)).get("sslmode") == "disable":
            self.skipTest("Local PostgreSQL test server does not support TLS; production cookie verified by SQLite-backed test.")
        super().test_production_cookie()

    def test_no_local_database_file(self):
        self.sign_up()
        self.assertFalse(Path(self.path).exists())

    def test_concurrent_cold_starts(self):
        apps = [create_app({**self.dbconfig, "TESTING": True,"HOSTED":False,"PRODUCTION":False}) for _ in range(3)]
        def health(app):
            return app.test_client().get("/healthz").status_code
        with ThreadPoolExecutor(max_workers=3) as executor:
            self.assertEqual(list(executor.map(health, apps)), [200,200,200])


class VercelConfigTests(unittest.TestCase):
    def test_missing_connection_never_creates_sqlite(self):
        with tempfile.TemporaryDirectory() as folder:
            path = str(Path(folder)/"must-not-exist.sqlite3")
            with patch.dict(os.environ,{"VERCEL":"1","VERCEL_ENV":"production","VERCEL_URL":"deployment.vercel.app","VERCEL_PROJECT_PRODUCTION_URL":"tracker.vercel.app","EXPENSE_PUBLIC_ORIGIN":""}):
                app = create_app({"TESTING":True,"DATABASE":path,"DATABASE_URL":""})
            c = app.test_client()
            self.assertEqual(c.get("/login",base_url="https://tracker.vercel.app").status_code,200)
            self.assertEqual(c.get("/healthz",base_url="https://tracker.vercel.app").status_code,503)
            self.assertEqual(c.get("/login",base_url="https://deployment.vercel.app").status_code,200)
            self.assertEqual(c.get("/login",base_url="https://evil.example").status_code,400)
            self.assertFalse(Path(path).exists())
            r = c.post("/api/signup",base_url="https://tracker.vercel.app",json={"username":"test_user","password":"Strong-password-123"},headers={"X-Expense-Request":"1","Origin":"https://evil.example"})
            self.assertEqual(r.status_code,403)

    def test_insecure_database_url_rejected_in_production(self):
        app = create_app({"TESTING":True,"HOSTED":True,"PRODUCTION":True,"PUBLIC_ORIGIN":"https://tracker.example.com","DATABASE_URL":"postgresql://unused@localhost/test?sslmode=disable"})
        r = app.test_client().get("/healthz",base_url="https://tracker.example.com")
        self.assertEqual(r.status_code,503)


if __name__=="__main__":
    unittest.main()
