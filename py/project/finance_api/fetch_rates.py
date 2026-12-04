"""Template for a finance-API automation script: env-var key, timeout, error handling, logging.

Run:  python -m finance_api.fetch_rates              (optionally FINANCE_API_KEY=xxx)

Calls a public, no-auth endpoint (Frankfurter, ECB exchange rates). Real finance APIs need a
key; we show the pattern: key from the ENVIRONMENT, never hard-coded, never logged.
JS equivalent of the key handling: `process.env.FINANCE_API_KEY` (+ dotenv in dev).
"""
from __future__ import annotations

import logging
import os
import sys

import requests

log = logging.getLogger("finance_api")
URL = "https://api.frankfurter.dev/v1/latest"  # public endpoint, no auth


class FinanceApiError(Exception):
    """One error type for callers to catch, whatever went wrong underneath."""


def get_api_key(required: bool = False) -> str | None:
    key = os.environ.get("FINANCE_API_KEY")  # JS: process.env.FINANCE_API_KEY (None == undefined)
    if required and not key:
        raise FinanceApiError("FINANCE_API_KEY is not set")  # fail early with a clear message
    return key


def fetch_rates(base: str = "USD", symbols: str = "EUR,GBP", timeout: float = 10) -> dict:
    headers = {}
    key = get_api_key()
    if key:
        headers["Authorization"] = f"Bearer {key}"  # real APIs: Bearer token or X-API-Key header
        log.info("using API key ending ...%s", key[-4:])  # never log the whole secret
    try:
        resp = requests.get(URL, params={"base": base, "symbols": symbols},
                            headers=headers, timeout=timeout)
        resp.raise_for_status()  # JS: `if (!res.ok) throw` (fetch does NOT throw on 4xx/5xx by itself)
        data = resp.json()
    except requests.Timeout as exc:
        raise FinanceApiError(f"timed out after {timeout}s") from exc
    except requests.HTTPError as exc:
        raise FinanceApiError(f"HTTP {exc.response.status_code}") from exc
    except (requests.RequestException, ValueError) as exc:  # network error or invalid JSON
        raise FinanceApiError(f"request failed: {exc}") from exc
    if "rates" not in data:  # validate the shape; APIs change under you
        raise FinanceApiError(f"unexpected response shape: {list(data)}")
    return data


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    try:
        data = fetch_rates()
    except FinanceApiError as exc:
        log.error("fetch failed: %s", exc)
        return 1  # non-zero exit code so schedulers/CI know it failed
    log.info("rates for %s on %s: %s", data["base"], data["date"], data["rates"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
