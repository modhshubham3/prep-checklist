"""A tiny fake REST API using only the standard library (no Flask/FastAPI needed).

JS equivalent: a 10-line Express app / json-server.

Endpoint:  GET /sales?year=2015&page=1&page_size=500
Auth:      header  X-API-Key: <key>      (401 if wrong)
Response:  {"year":2015, "page":1, "page_size":500, "total_rows":2190, "rows":[...]}

To demonstrate retries, the server can deliberately fail every Nth request with a 503
(`fail_every`). Real APIs do this under load / rate limiting (429).
"""
from __future__ import annotations

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from .generate_data import YEARS, generate_year

API_KEY = "demo-key-123"


class Handler(BaseHTTPRequestHandler):
    # `self.server` is the MockServer below; we hang shared state (cache, counters) on it.

    def _send(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):  # noqa: N802  (http.server requires this exact name; JS: app.get(...))
        srv = self.server
        with srv.lock:  # threads share counters -> lock (JS is single-threaded, so no analog)
            srv.request_count += 1
            n = srv.request_count
        if srv.fail_every and n % srv.fail_every == 0:
            return self._send(503, {"error": "temporarily unavailable"})

        if self.headers.get("X-API-Key") != API_KEY:
            return self._send(401, {"error": "bad or missing API key"})

        url = urlparse(self.path)
        if url.path != "/sales":
            return self._send(404, {"error": "not found"})
        q = parse_qs(url.query)  # values are lists: {"year": ["2015"]}
        try:
            year = int(q["year"][0])
            page = int(q.get("page", ["1"])[0])
            size = int(q.get("page_size", ["500"])[0])
        except (KeyError, ValueError):
            return self._send(400, {"error": "year (int) is required"})
        if year not in YEARS:
            return self._send(404, {"error": f"no data for {year}"})

        with srv.lock:
            if year not in srv.cache:
                srv.cache[year] = generate_year(year)
        df = srv.cache[year]
        chunk = df.iloc[(page - 1) * size : page * size]  # slicing like arr.slice(a, b)
        self._send(200, {"year": year, "page": page, "page_size": size,
                         "total_rows": len(df), "rows": chunk.to_dict("records")})

    def log_message(self, *args):  # silence per-request logging
        pass


class MockServer(ThreadingHTTPServer):
    def __init__(self, port: int = 0, fail_every: int = 0):
        super().__init__(("127.0.0.1", port), Handler)  # port 0 = OS picks a free port
        self.cache: dict = {}
        self.lock = threading.Lock()
        self.request_count = 0
        self.fail_every = fail_every

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server_address[1]}"


def start_in_background(port: int = 0, fail_every: int = 0) -> MockServer:
    """Start server in a daemon thread (dies with the program). Returns the server."""
    server = MockServer(port, fail_every)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


if __name__ == "__main__":  # JS: `if (require.main === module)`. Runs only via `python -m ...`
    s = MockServer(8000)
    print(f"Mock API on {s.url}  (key: {API_KEY})")
    s.serve_forever()
