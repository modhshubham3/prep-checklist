"""API client: auth header, timeouts, retries with exponential backoff, pagination.

JS equivalent: an axios instance + axios-retry, or a fetch wrapper.
"""
from __future__ import annotations

import logging
import time

import requests  # JS equivalent: axios (fetch's friendlier cousin)

log = logging.getLogger(__name__)  # JS: a `debug`/`pino` logger scoped by module name

RETRY_STATUSES = {429, 500, 502, 503, 504}  # `{...}` here is a SET, not an object


class ApiError(Exception):  # JS: class ApiError extends Error {}
    pass


class SalesClient:
    def __init__(self, base_url: str, api_key: str, max_retries: int = 4, backoff: float = 0.2):
        self.base_url = base_url
        self.max_retries = max_retries
        self.backoff = backoff
        self.retries_used = 0  # exposed so the pipeline can report it
        self.session = requests.Session()  # reuses connections (keep-alive)
        self.session.headers["X-API-Key"] = api_key  # sent on every request

    def _get(self, path: str, params: dict) -> dict:
        for attempt in range(self.max_retries + 1):
            try:
                # ALWAYS set a timeout: requests waits forever by default (unlike browsers).
                resp = self.session.get(self.base_url + path, params=params, timeout=5)
            except (requests.ConnectionError, requests.Timeout) as exc:
                reason = repr(exc)
            else:
                if resp.status_code == 200:
                    return resp.json()
                if resp.status_code not in RETRY_STATUSES:
                    # 4xx (bad key, bad year) will never succeed on retry -> fail fast
                    raise ApiError(f"{resp.status_code} from {path}: {resp.text[:100]}")
                reason = f"HTTP {resp.status_code}"
            if attempt == self.max_retries:
                raise ApiError(f"gave up on {path} {params} after {attempt + 1} tries ({reason})")
            delay = self.backoff * 2**attempt  # 0.2, 0.4, 0.8 ... exponential backoff
            self.retries_used += 1
            log.warning("retry %d for %s (%s), sleeping %.1fs", attempt + 1, path, reason, delay)
            time.sleep(delay)

    def fetch_year(self, year: int, page_size: int = 500) -> tuple[list[dict], int]:
        """Fetch ALL pages for one year. Returns (rows, total_rows_the_API_claims)."""
        rows: list[dict] = []
        page = 1
        while True:
            data = self._get("/sales", {"year": year, "page": page, "page_size": page_size})
            rows.extend(data["rows"])  # JS: rows.push(...data.rows)
            if len(rows) >= data["total_rows"] or not data["rows"]:
                return rows, data["total_rows"]  # tuple return ~ JS [rows, total] destructuring
            page += 1
