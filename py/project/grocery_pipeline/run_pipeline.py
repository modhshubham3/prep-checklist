"""Orchestrator: start mock API -> fetch 7 years -> process -> print report + checks.

Run from the repo root:   python -m grocery_pipeline.run_pipeline
(`-m` runs it as a module so the relative imports `from .x import y` work.)

This is the file a new teammate should read FIRST: the whole flow is visible in main().
"""
from __future__ import annotations

import logging
import time

import pandas as pd

from .client import SalesClient
from .generate_data import YEARS, generate_year
from .mock_api import API_KEY, start_in_background
from .processing import overall, product_ranking, to_frame, yearly_profitability


def run(base_url: str, api_key: str, years: list[int] = YEARS, verify: bool = True) -> dict:
    """Core logic as a plain function returning data -> easy to unit test (no printing here)."""
    client = SalesClient(base_url, api_key)
    all_rows: list[dict] = []
    per_year: dict[int, dict] = {}
    t0 = time.perf_counter()  # JS: performance.now() (but in seconds)
    for year in years:
        t_year = time.perf_counter()
        rows, claimed = client.fetch_year(year)
        per_year[year] = {"fetched": len(rows), "claimed": claimed,
                          "seconds": time.perf_counter() - t_year}
        all_rows.extend(rows)
    fetch_seconds = time.perf_counter() - t0

    t1 = time.perf_counter()
    df = to_frame(all_rows)
    result = {
        "df": df,
        "yearly": yearly_profitability(df),
        "top_bottom": product_ranking(df),
        "overall": overall(df),
        "per_year": per_year,
        "fetch_seconds": fetch_seconds,
        "process_seconds": time.perf_counter() - t1,
        "retries": client.retries_used,
    }
    if verify:
        # ACCURACY CHECK: compare what we got to an independent source of truth.
        # (With a real API you would compare to a control total / DB count / finance report.)
        result["checks"] = {
            year: {
                "rows_match_api_total": info["fetched"] == info["claimed"],
                "rows_match_expected": info["fetched"] == len(generate_year(year)),
            }
            for year, info in per_year.items()
        }
        expected_revenue = 0.0
        for y in years:
            g = generate_year(y)
            expected_revenue += float((g["quantity"] * g["unit_price"]).sum())
        result["revenue_check"] = abs(df["revenue"].sum() - expected_revenue) < 0.01
    return result


def print_report(r: dict) -> None:
    pd.options.display.float_format = "{:,.2f}".format  # global pandas print format
    print("\n=== Yearly profitability ===")
    print(r["yearly"])
    top, bottom = r["top_bottom"]
    print("\n=== Top 3 products by profit ===");    print(top)
    print("\n=== Bottom 3 products by profit ===");  print(bottom)
    print("\n=== Overall ===", r["overall"])

    print("\n=== Timing ===")
    for y, i in r["per_year"].items():
        print(f"  {y}: {i['fetched']:>5} rows in {i['seconds']:.2f}s")
    print(f"  fetch total: {r['fetch_seconds']:.2f}s | pandas processing: {r['process_seconds']:.3f}s "
          f"| retries used: {r['retries']}")

    print("\n=== Accuracy checks ===")
    ok = True
    for y, c in r["checks"].items():
        passed = all(c.values())
        ok &= passed
        print(f"  {y}: {'PASS' if passed else 'FAIL'} {c}")
    ok &= r["revenue_check"]
    print(f"  revenue control total: {'PASS' if r['revenue_check'] else 'FAIL'}")
    print(f"  total rows: {len(r['df'])} across {len(r['per_year'])} years")
    print("\nRESULT:", "ALL CHECKS PASSED" if ok else "CHECKS FAILED")


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    # fail_every=11 -> every 11th request returns 503 so you can SEE retries working.
    server = start_in_background(fail_every=11)
    try:
        print(f"Mock API at {server.url}")
        result = run(server.url, API_KEY)
        print_report(result)
        return 0 if all(all(c.values()) for c in result["checks"].values()) and result["revenue_check"] else 1
    finally:
        server.shutdown()  # JS: server.close()


if __name__ == "__main__":
    raise SystemExit(main())  # exit code != 0 makes CI / cron notice failure
