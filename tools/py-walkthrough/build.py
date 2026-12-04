#!/usr/bin/env python3
"""Builds py/walkthrough.html: a replay of the 7-year grocery pipeline project (py/project/).
Everything on the page comes from a REAL run: this script executes `python -m grocery_pipeline.run_pipeline` and `pytest -q`
inside py/project/ and cuts the code excerpts out of the real source files (with ast), so output and code can never drift.
Usage: PYTHON=/path/to/venv/bin/python python3 tools/py-walkthrough/build.py     (the interpreter needs pandas, requests, pytest)
Then record it: node tools/record-py-walkthrough.js  ->  py/videos/walkthrough.mp4"""
import ast, json, os, re, subprocess, sys, datetime
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
PROJ = os.path.join(ROOT, "py", "project")
PY = os.environ.get("PYTHON", "/home/user/py-prep/.venv/bin/python")

def sh(args):
    r = subprocess.run(args, cwd=PROJ, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=300, env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1", "PYTHONUNBUFFERED": "1"})
    return r.returncode, r.stdout.rstrip("\n")

rc1, run_out = sh([PY, "-m", "grocery_pipeline.run_pipeline"])
rc2, test_out = sh([PY, "-m", "pytest", "-q", "-p", "no:cacheprovider"])
assert rc1 == 0 and "ALL CHECKS PASSED" in run_out, run_out
assert rc2 == 0 and "passed" in test_out, test_out
lines = run_out.split("\n")

def section(start, stop=None):
    i = next(k for k, l in enumerate(lines) if l.startswith(start))
    j = next((k for k in range(i + 1, len(lines)) if stop and lines[k].startswith(stop)), len(lines))
    return [l for l in lines[i:j]]

def clean(src):
    """Drop JS-flavoured comments (the lesson pages carry the C# comparisons)."""
    JS = re.compile(r"\bJS\b|axios|lodash|getFullYear|rows\.push|\{\.\.\.\}|destructuring|server\.close|performance\.now|Express")
    out = []
    for l in src.split("\n"):
        m = re.search(r"\s+#\s.*$", l)
        if m and JS.search(m.group(0)) and l[:m.start()].strip():
            l = l[:m.start()]
        elif l.strip().startswith("#") and JS.search(l):
            continue
        if re.search(r"JS equivalent", l): continue
        out.append(l)
    return "\n".join(out)

def func(path, name, cls=None):
    src = open(os.path.join(PROJ, path), encoding="utf-8").read()
    t = ast.parse(src); nodes = t.body
    if cls: nodes = next(n for n in t.body if isinstance(n, ast.ClassDef) and n.name == cls).body
    n = next(n for n in nodes if isinstance(n, ast.FunctionDef) and n.name == name)
    seg = src.split("\n")[n.lineno - 1:n.end_lineno]
    if cls: seg = [l[4:] for l in seg]
    return clean("\n".join(seg))

def lines_between(path, a, b):
    src = open(os.path.join(PROJ, path), encoding="utf-8").read().split("\n")
    i = next(k for k, l in enumerate(src) if a in l); j = next(k for k in range(i + 1, len(src)) if b in src[k])
    return clean("\n".join(l[4:] if l.startswith("    ") else l for l in src[i:j]))

tree = []
for d, _, fs in sorted(os.walk(PROJ)):
    if "__pycache__" in d or ".pytest_cache" in d: continue
    for f in sorted(fs):
        if f.endswith(".pyc"): continue
        tree.append(os.path.relpath(os.path.join(d, f), PROJ))

head = lambda cmd: ["$ " + cmd]
scenes = [
 dict(title="1. Poora flow ek jagah", file="grocery_pipeline/run_pipeline.py", code=func("grocery_pipeline/run_pipeline.py", "main"),
      notes=[("start_in_background", "Pehle ek mock finance API chalu hoti hai (asli job mein yahan company ki API hogi)."),
             ("run(server.url", "Phir run() 7 saal ka data kheenchta hai aur process karta hai."),
             ("print_report", "Printing sirf yahin: baaki logic functions hain jo data return karte hain, isliye test karna aasaan."),
             ("raise SystemExit", "Exit code: fail hua to non-zero, taaki cron / CI ko pata chale.")],
      term=head("python -m grocery_pipeline.run_pipeline") + [lines[0]]),
 dict(title="2. API fail ho to retry", file="grocery_pipeline/client.py", code=func("grocery_pipeline/client.py", "_get", "SalesClient"),
      notes=[("timeout=5", "Hamesha timeout do: requests default mein hamesha ke liye wait karta hai."),
             ("RETRY_STATUSES", "429 aur 5xx temporary hain: retry karo. 4xx (galat key) kabhi theek nahi hoga: turant fail."),
             ("self.backoff * 2**attempt", "Exponential backoff: 0.2s, 0.4s, 0.8s. Server ko saans lene do."),
             ("gave up on", "Limit ke baad saaf error: kaun sa path, kitni tries.")],
      term=[l for l in lines if "retry" in l] + ["", "(mock API har 11vi request par jaan-boojhkar 503 deta hai, taaki retry dikhe)"]),
 dict(title="3. Pagination: saare pages", file="grocery_pipeline/client.py", code=func("grocery_pipeline/client.py", "fetch_year", "SalesClient"),
      notes=[("while True", "API ek baar mein 500 rows deti hai, isliye pages ka loop."),
             ("total_rows", "API khud batati hai kitni rows hain: yehi baad mein accuracy check ka kaam aata hai."),
             ("page += 1", "Agla page tab tak jab tak saari rows na aa jayein.")],
      term=section("=== Timing", "=== Accuracy")),
 dict(title="4. pandas: poora column ek saath", file="grocery_pipeline/processing.py",
      code=func("grocery_pipeline/processing.py", "to_frame") + "\n\n\n" + func("grocery_pipeline/processing.py", "yearly_profitability"),
      notes=[("pd.DataFrame(rows)", "Dictionaries ki list se ek table (DataFrame) ban gaya."),
             ('df["revenue"] =', "Loop nahi: poore column par ek saath multiplication."),
             ("groupby(\"year\")", "SQL ka GROUP BY: har saal ka total."),
             ("margin_pct", "Margin % = profit / revenue x 100, har saal ke liye.")],
      term=section("=== Yearly", "=== Top")),
 dict(title="5. Top aur bottom products", file="grocery_pipeline/processing.py", code=func("grocery_pipeline/processing.py", "product_ranking"),
      notes=[("groupby(\"product\")", "Ab product ke hisaab se total."),
             ("sort_values", "Profit ke hisaab se ghatte hue order mein sort."),
             ("head(n)", "head = top 3, tail = bottom 3.")],
      term=section("=== Top 3", "=== Overall")),
 dict(title="6. Accuracy check: bharosa kaise", file="grocery_pipeline/run_pipeline.py", code=lines_between("grocery_pipeline/run_pipeline.py", "if verify:", "return result"),
      notes=[("rows_match_api_total", "Check 1: jitni rows API ne claim ki, utni mili?"),
             ("rows_match_expected", "Check 2: ek alag source of truth se mila ke dekho."),
             ("revenue_check", "Check 3: control total: poora revenue paise tak match.")],
      term=section("=== Accuracy")),
 dict(title="7. Tests: koi aur bhi chala sake", file="grocery_pipeline/test_pipeline.py", code=open(os.path.join(PROJ, "grocery_pipeline/test_pipeline.py"), encoding="utf-8").read().strip(),
      notes=[("fixture", "Fixture: test ke liye asli local server ek baar chalu."),
             ("assert", "Plain assert: koi special syntax nahi.")],
      term=head("pytest -q") + test_out.split("\n")),
 dict(title="8. 'Script ek bande par depend' ka ilaaj", file="", code="\n".join(tree), notes=[],
      term=["README.md       -> kaise chalana hai (setup, run, test)", "pyproject.toml  -> project ka naam + dependencies", "Dockerfile      -> har machine par same environment",
            "test_*.py       -> koi tod de to turant pata chale", "type hints + docstrings -> code khud samjhata hai"]),
]
for s in scenes:
    s["lang"] = "py" if s["file"] else "tree"
    if not s["file"]: s["file"] = "py/project/ (poora folder)"
    code = s["code"].split("\n")
    s["hl"] = [[next((i for i, l in enumerate(code) if sub in l), 0), cap] for sub, cap in s["notes"]]
    s.pop("notes")
data = {"scenes": scenes, "generated": datetime.date.today().isoformat(),
        "rows": int(re.search(r"total rows: (\d+)", run_out).group(1)), "tests": re.search(r"(\d+) passed", test_out).group(1)}
tpl = open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
out = tpl.replace("__DATA__", json.dumps(data, ensure_ascii=False).replace("<", "\\u003c"))
open(os.path.join(ROOT, "py", "walkthrough.html"), "w", encoding="utf-8").write(out)
print("walkthrough: %d scenes, %d rows, %s tests, %d KB" % (len(scenes), data["rows"], data["tests"], len(out) // 1024))
