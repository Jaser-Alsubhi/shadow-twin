import json
import re
import shutil
import subprocess

import pytest
from fastapi.testclient import TestClient

from web import app as site
from web import samples, warm

BODY = {"weight_g": 2500, "zone": 2, "value": 30000, "day": 1}
STATIC = site.STATIC


@pytest.fixture
def client():
    site.hits.clear()
    return TestClient(site.app)


@pytest.mark.parametrize("path", list(site.PAGES))
def test_every_page_in_both_languages(client, path):
    for lead in ("", "/ar"):
        reply = client.get(f"{lead}/{path}".rstrip("/") or "/")
        assert reply.status_code == 200 and 'name="description"' in reply.text
        assert not re.search(r"\bfree\b", re.sub(r"<pre.*?</pre>", "", reply.text, flags=re.S), re.I), "the site never sells itself as free"
    assert "the system" not in client.get("/ar").text


def test_links_go_somewhere(client):
    found = {link for path in site.PAGES for link in re.findall(r'href="(/[^"#?]*)', client.get(f"/{path}").text)}
    assert len(found) > 25
    assert not [link for link in found if client.get(link).status_code != 200]
    assert client.get("/nothing-here").status_code == 404 and client.get("/api/nothing").json() == {"detail": "Not found."}


def test_both_programs_answer(client):
    reply = client.post("/api/price", json=BODY).json()
    assert reply["match"] and reply["legacy"]["price"] == 3105 and reply["texts"]
    assert client.post("/api/price", json={**BODY, "zone": 99}).status_code == 422
    odd = client.post("/api/price", json={"weight_g": 100, "zone": 2, "value": 50001, "day": 1}).json()
    assert odd["unsure"] and not odd["match"] and 6 in odd["rules"]


def test_the_probe_finds_the_exact_gram(client):
    jumps = client.post("/api/probe", json={"field": "weight_g", "zone": 2}).json()["jumps"]
    assert [(j["last"], j["next"]) for j in jumps] == [(499, 500), (2000, 2001), (4999, 5000), (10100, 10101), (11100, 11101)]


@pytest.mark.parametrize("bug", ["friday", "member", "round", "limit", "edge"])
def test_no_planted_bug_gets_through(client, bug):
    reply = client.post(f"/api/rollout?bug={bug}").json()
    assert reply["outcome"] == "rolled_back" or reply["edges"]["wrong"] > reply["edges"]["known"]
    assert client.post("/api/rollout?bug=other").status_code == 422


def test_the_numbers_come_from_the_runs():
    runs = [json.loads(p.read_text()) for p in (site.ARTIFACTS / "experiments").glob("*.json")]
    full = [r["agent"] for r in runs if r["experiments"]]
    facts = site.facts()
    assert facts["runs"] == len(runs) and facts["worst"] == min(full) and abs(facts["average"] - sum(full) / len(full)) < 1e-9


def test_the_page_shows_every_part_of_the_old_program():
    shown = " ".join(" ".join(p["text"].split()) for p in site.parts())
    whole = " ".join((site.ROOT / "legacy" / "parcel.cob").read_text().split())
    assert shown == whole[whole.index("check-input. if"):]


def test_nobody_floods_it_or_frames_it(client):
    home = client.get("/")
    assert "default-src 'self'" in home.headers["content-security-policy"] and home.headers["x-frame-options"] == "DENY"
    assert not re.search(r"<script(?![^>]*(src=|application/json))", home.text)
    assert client.post("/api/price", content=b"x" * 6_500_000).status_code == 413
    codes = [client.post("/api/rollout").status_code for _ in range(17)]
    assert codes[0] == 200 and codes[-1] == 429


def test_answers_kept_at_build_time_are_the_real_ones():
    for p in warm.traffic(0)[:25]:
        assert site.legacy(p) == site.run(p)


def test_health_and_files(client):
    assert client.get("/health").json()["ok"]
    assert client.get("/regression.csv").text.startswith("weight_g")
    assert client.get("/sitemap.xml").text.count("<loc>") == 2 * len(site.PAGES)
    for name in samples.MADE:
        assert client.get(f"/sample/{name}.csv").text.count("\n") > 1000
    assert client.get("/sample/other.csv").status_code == 404


def node(code: str):
    done = subprocess.run(["node", "-e", f"""const T=require("{STATIC}/table.js"),R=require("{STATIC}/rules.calc.js"),D=require("{STATIC}/differ.calc.js"),read=(f)=>T.read(require("fs").readFileSync(f,"utf8"));
        console.log(JSON.stringify((()=>{{{code}}})()))"""], capture_output=True, text=True, timeout=60)
    assert not done.returncode, done.stderr
    return json.loads(done.stdout)


needs_node = pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")


@needs_node
@pytest.mark.parametrize("name, least", [("payroll", 0.99), ("loan", 1), ("claims", 1)])
def test_the_rules_are_found_and_the_python_agrees(tmp_path, name, least):
    """The rules are learned in the browser code. The Python it writes is then run here, on every row."""
    text = samples.MADE[name]()
    (tmp_path / "a.csv").write_text(text)
    found = node(f'const d=read("{tmp_path}/a.csv"),m=R.learn(d,d.columns.length-1);return {{share:m.matched/m.held,python:R.python(m)}}')
    assert found["share"] >= least
    space: dict = {}
    exec(found["python"], space)
    head, *rows = [line.split(",") for line in text.strip().split("\n")]
    number = lambda x: float(x) if re.fullmatch(r"-?[\d.]+", x) else x  # noqa: E731
    right = sum(space["old_system"]({k: number(v) for k, v in zip(head, r)}) == pytest.approx(number(r[-1]), abs=0.011) if isinstance(number(r[-1]), float)
                else space["old_system"]({k: number(v) for k, v in zip(head, r)}) == r[-1] for r in rows)
    assert right / len(rows) >= 0.99


@needs_node
def test_noise_is_not_turned_into_rules():
    share = node('let s=5;const r=()=>(s=s*48271%2147483647)%1000;const rows=Array.from({length:800},()=>[r(),r(),r()].map(String)),m=R.learn({columns:["a","b","out"],rows},2);return m.matched/m.held')
    assert share < 0.05


@needs_node
def test_two_systems_and_the_reason_they_differ(tmp_path):
    for name in ("old", "new"):
        (tmp_path / f"{name}.csv").write_text(samples.MADE[name]())
    r = node(f'const r=D.compare(read("{tmp_path}/old.csv"),read("{tmp_path}/new.csv"),{{key:["employee"],answer:"net_pay"}});return {{...r,wrong:r.wrong.length}}')
    assert r["checked"] == 1200 and r["wrong"] == 102 and r["over"] == 0
    first = r["causes"][0]
    assert first["hit"] == first["all"] == 102 and {(c["name"], c.get("is"), c.get("from")) for c in first["when"]} == {("shift", "night", None), ("extra_hours", None, 30)}


@needs_node
def test_tables_as_people_paste_them():
    r = node(r'return [T.read("a;b\n1;\"x;y\"\n2;z").rows, T.read("1,2\n3,4").columns, T.number("١٬٢"), T.number("1,200.5"), T.number("007"), T.write(["a"],[["=1+1"],["-5"],["a,b"]])]')
    assert r == [[["1", "x;y"], ["2", "z"]], ["column 1", "column 2"], None, 1200.5, None, 'a\n\'=1+1\n-5\n"a,b"\n']


@needs_node
@pytest.mark.parametrize("given, answer", [("rate:1,checked:5000,edges:1,rollback:1,parallel:1,owner:1,data:1,sign:1", "go"), ("rate:0.9995,checked:5000,edges:1,rollback:1,parallel:1,owner:1,data:1,sign:1", "wait"),
                                           ("rate:1,checked:5000,edges:1,rollback:0,parallel:1,owner:1,data:1,sign:1", "no"), ("rate:0.99,checked:5000,edges:1,rollback:1,parallel:1,owner:1,data:1,sign:1", "no")])
def test_ready(given, answer):
    assert node(f"return D.ready({{{given}}}).answer") == answer
