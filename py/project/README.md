# py-prep: Python practice repo for a JS developer

Three small, runnable mini-projects that mirror the job: finance-API scripts, a grocery
7-year pipeline, and an employee performance matrix. Every file has `JS equivalent:` comments.

## Setup (once)
```bash
python3 -m venv .venv            # JS: like node_modules, but a whole isolated Python
source .venv/bin/activate        # (Windows: .venv\Scripts\activate)
pip install -r requirements.txt  # JS: npm install
```

## Run
```bash
python -m grocery_pipeline.run_pipeline   # starts mock API, fetches 2015-2021, prints report + checks
python -m performance_matrix.matrix       # per-user matrix
python -m finance_api.fetch_rates         # needs internet; optional: FINANCE_API_KEY=xxx
pytest -q                                 # all tests (JS: npm test)
```
Docker: `docker build -t py-prep .` then `docker run --rm py-prep`
(override: `docker run --rm -e FINANCE_API_KEY=xxx py-prep python -m finance_api.fetch_rates`).

## What each file teaches
| File | Teaches |
|---|---|
| `grocery_pipeline/generate_data.py` | dicts/lists, loops, seeded random data, DataFrame creation |
| `grocery_pipeline/mock_api.py` | stdlib HTTP server, API-key check, pagination, deliberate 503s |
| `grocery_pipeline/client.py` | `requests`, timeouts, retry + exponential backoff, custom exceptions, logging |
| `grocery_pipeline/processing.py` | pandas: derived columns, `groupby`, sort, head/tail |
| `grocery_pipeline/run_pipeline.py` | orchestration, timing, accuracy/control-total checks, exit codes |
| `grocery_pipeline/test_pipeline.py` | pytest fixtures, testing against a real local server |
| `performance_matrix/*` | event log -> per-user aggregation; weights kept in one constant |
| `finance_api/fetch_rates.py` | env-var secrets, error translation, validation of response shape |
| `finance_api/test_fetch_rates.py` | mocking with `monkeypatch`, `pytest.raises` |
| `Dockerfile`, `pyproject.toml`, `requirements.txt` | packaging/containers (JS: Dockerfile, package.json) |

## Addressing "the script depends on one person"
The code is organised so someone else can take over: one-purpose modules, logic in functions
that return data (printing only in `print_report`), tests, type hints, docstrings stating
*why*, config in env vars, a Dockerfile (same environment everywhere), and this README.
When you build the real thing, copy this structure and add a short runbook (how to run, what
failure looks like, who to ask).

## What to change to make this real
- **Data source**: replace `mock_api.py` + `generate_data.py` with the real API. Set
  `base_url` and the key via env vars (`os.environ["GROCERY_API_KEY"]`), not constants.
  Delete `rows_match_expected` checks (no ground truth) and keep/extend `rows_match_api_total`;
  add control totals from the finance team.
- **Real API quirks**: check its pagination style (cursor vs page), rate limits (`429`,
  `Retry-After` header), auth scheme (Bearer vs `X-API-Key`), and the true `year` parameter name.
- **Scale**: 7 years is small. If volume grows, fetch years in parallel
  (`concurrent.futures.ThreadPoolExecutor`) and write results to a DB/Parquet instead of memory.
- **Money**: use `Decimal` or integer cents for real financial figures, not floats.
- **Performance matrix**: take events from your real task system; agree the weights and
  definitions of "error" and "follow-up" with stakeholders before using scores on people.
- **Ops**: log to files/JSON, schedule with cron/CI, add alerting on non-zero exit codes,
  add GitHub Actions running `pytest`, pin dependency versions (lockfile), add `ruff`/`black`.
- **Finance script**: swap `URL` for the real endpoint, send the real auth header, never log keys.

## Honest limits
Mock data is synthetic; the finance endpoint needs internet; the Dockerfile has NOT been built or run
(the authoring container had no Docker daemon): try it yourself and fix any issue.
