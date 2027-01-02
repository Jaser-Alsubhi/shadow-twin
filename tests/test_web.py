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
@pytest.mark.parametrize("item", [item for _, _, items in samples.CATALOG for item in items], ids=lambda item: item[0])
def test_every_example_on_the_rules_page_is_worked_out(tmp_path, item):
    name, answers, by, order = item[0], *(list(item[3:]) + ["", "", ""])[:3]
    (tmp_path / "a.csv").write_text(samples.MADE[name]())
    share = node(f'''const d=read("{tmp_path}/a.csv"),at=(n)=>n?d.columns.indexOf(n):null,t="{answers}"?"{answers}".split(",").map(at):[d.columns.length-1];
        const m=R.learnAll(d,t,{{by:at("{by}"),order:at("{order}")}});return m.matched/m.held''')
    assert share >= 0.98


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


def told(code: str, arabic: bool = False) -> dict:
    return json.loads(subprocess.run(["node", "-e", f'process.stdout.write(JSON.stringify(require("{STATIC}/cobol.calc.js").tell({json.dumps(code)},{json.dumps(arabic)})))'], capture_output=True, text=True, check=True).stdout)


def said(steps: list) -> list[str]:
    return [x for s in steps for x in [s["text"], *said(s["inner"])]]


@needs_node
def test_cobol_in_words():
    fixed = """000100 DATA DIVISION.
000200 WORKING-STORAGE SECTION.
000300 01  WS-EOF          PIC X VALUE 'N'.
000400     88  NO-MORE     VALUE 'Y'.
000500 01  WS-HOURS        PIC 9(3)V9.
000600 01  WS-PAY          PIC 9(5)V99.
000700 PROCEDURE DIVISION.
000800 MAIN-LINE.
000900     PERFORM READ-IT UNTIL NO-MORE.
001000     STOP RUN.
001100 READ-IT.
001200* MOVE 1 TO WS-PAY.
001300     READ EMP-FILE AT END SET NO-MORE TO TRUE.
001400     IF WS-HOURS NOT > 40
001500         COMPUTE WS-PAY = WS-HOURS * 12.55
001600     ELSE
001700         DIVIDE 7 BY WS-HOURS GIVING WS-PAY ROUNDED.
001800 OLD-BONUS.
001900     UNSTRING WS-EOF INTO WS-PAY."""
    r = told(fixed)
    words = said([s for p in r["parts"] for s in p["steps"]])
    assert "Do “read it” again and again until eof is “Y”" in words and "If hours is at most 40" in words and "Set pay to hours × 12.55" in words and "Set pay to 7 ÷ hours, rounded" in words
    assert "If there is nothing left to read" in words and not any("Set pay to 1" in w for w in words)
    looks = " ".join(x["text"] for x in r["looks"])
    assert "cut off, not rounded" in looks and "nothing handles a zero" in looks and "Nothing ever runs “old bonus”" in looks
    assert len(r["unread"]) == 1 and told("hello") is None
    for file in (site.ROOT / "legacy").rglob("*.c[ob][bl]"):
        for arabic in (False, True):
            r = told(file.read_text(encoding="utf-8"), arabic)
            assert r["size"] > 15 and not r["unread"] and "undefined" not in json.dumps(r)


@needs_node
def test_command_line_and_assistants(tmp_path):
    for name in ("old", "new"):
        (tmp_path / f"{name}.csv").write_text(samples.MADE[name](), encoding="utf-8")
    tool = ["node", str(site.ROOT / "cli" / "shadow-twin.js")]
    go = lambda *a, **more: subprocess.run([*tool, *a], capture_output=True, text=True, cwd=tmp_path, **more)  # noqa: E731
    found = go("compare", "old.csv", "new.csv", "--key", "employee")
    assert found.returncode == 1 and "102 of 1200" in found.stdout and "shift is night" in found.stdout
    assert go("compare", "old.csv", "new.csv", "--key", "employee", "--allow", "102").returncode == 0
    assert go("compare", "old.csv", "old.csv").returncode == 0 and go("compare", "old.csv").returncode == 2
    assert go("tests", "old.csv").stdout.startswith("employee,basic") and "def old_system" in go("rules", "old.csv").stdout
    lines = [{"id": 1, "method": "initialize", "params": {}}, {"method": "notifications/initialized"}, {"id": 2, "method": "tools/list"},
             {"id": 3, "method": "tools/call", "params": {"name": "compare_systems", "arguments": {"old_file": "old.csv", "new_file": "new.csv"}}}, {"id": 4, "method": "tools/call", "params": {"name": "read_cobol", "arguments": {"file": "nothing"}}}]
    replies = [json.loads(x) for x in go("mcp", input="\n".join(json.dumps({"jsonrpc": "2.0", **m}) for m in lines) + "\n").stdout.splitlines()]
    assert [r["id"] for r in replies] == [1, 2, 3, 4] and len(replies[1]["result"]["tools"]) == 4
    assert "102 of 1200" in replies[2]["result"]["content"][0]["text"] and replies[3]["result"]["isError"]


def test_only_real_files_are_remembered(client):
    assert "max-age" in client.get("/static/kit.js").headers["cache-control"] and "cache-control" not in client.get("/static/none.js").headers
    film = client.get("/static/demo.mp4", headers={"range": "bytes=0-99"})
    assert film.status_code == 206 and len(film.content) == 100


def test_strange_input_is_refused_not_repeated(client):
    for body in ('{"weight_g": 1e999}', '{"weight_g": NaN, "zone": 1}', "[", "[" * 50_000, '{"weight_g": "<script>"}'):
        for path in ("/api/price", "/api/probe"):
            reply = client.post(path, content=body, headers={"content-type": "application/json"})
            assert reply.status_code in (400, 422) and "<script>" not in reply.text


ASKED = {"whats this": "how", "how accurate are the results": "results", "is it private?": "privacy", "can i try it with my companys data": "find-the-rules", "i need to compare 2 csv files": "compare",
         "nobody here knows cobol": "read-cobol", "how long does it take": "results", "does it support java": "find-the-rules", "why not use chatgpt to translate it": "case", "what happens if it goes wrong after the switch, can we roll back": "plant-a-bug",
         "can I install it locally": "computer", "was the ai shown the source code": "how", "does it work for a big bank": "mistakes", "where can i contact you": "privacy", "can i create an account": "your-work", "how do i save it": "your-work", "show me a video": "demo",
         "ما دقة النتائج": "results", "هل بياناتي سرية": "privacy", "عندي برنامج كوبول قديم": "read-cobol", "كيف اقارن ملفين": "compare", "وش هو شادو توين": "how", "هل يدعم جافا": "find-the-rules", "كم ياخذ وقت": "results", "ايش الاخطاء اللي فيه": "mistakes"}


@needs_node
def test_the_assistant_finds_the_right_answer(client):
    known = client.get("/api/answers").json()
    assert all(x["page"] in site.PAGES for x in known) and "%" in known[1]["en"]["a"]
    script = f"""const Ask = require("{STATIC}/ask.calc.js"), list = {json.dumps(known)}, asked = {json.dumps([*ASKED, "what is the weather in riyadh", "best pizza recipe", "من فاز بالمباراة"])};
    process.stdout.write(JSON.stringify(asked.map((q) => {{ const side = /[\\u0600-\\u06ff]/.test(q) ? "ar" : "en", f = Ask.find(q, list.map((x) => x[side])); return f[0] ? list[f[0].i].page : null; }})))"""
    got = json.loads(subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True).stdout)
    wrong = {q: g for (q, page), g in zip(ASKED.items(), got) if g != page}
    assert not wrong and got[-3:] == [None, None, None], (wrong, got[-3:])
    # Each question, asked as it is written, leads to its own answer.
    script = f"""const Ask = require("{STATIC}/ask.calc.js"), list = {json.dumps(known)}; process.stdout.write(JSON.stringify(["en", "ar"].flatMap((s) => list.map((x, i) => Ask.find(x[s].q, list.map((y) => y[s]))[0]?.i === i ? null : x[s].q)).filter(Boolean)))"""
    assert json.loads(subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True).stdout) == []


def test_the_model_answers_when_it_can_and_says_so_when_it_cannot(client, monkeypatch):
    from web import chat
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    assert client.post("/api/ask", json={"text": "hello"}).status_code == 503
    monkeypatch.setenv("LLM_API_KEY", "test")
    monkeypatch.setattr(chat, "stream", lambda system, turns: iter(["It asks ", "questions."]) if "Shadow Twin" in system else iter([]))
    reply = client.post("/api/ask", json={"text": "how?", "before": [{"me": True, "text": "hi"}]})
    assert (reply.status_code, reply.text) == (200, "It asks questions.")
    monkeypatch.setattr(chat, "stream", lambda system, turns: iter([]))
    assert client.post("/api/ask", json={"text": "how?"}).status_code == 503
    assert client.post("/api/ask", json={"text": "x" * 501}).status_code == 422
