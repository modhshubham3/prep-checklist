"""pytest tests. JS equivalent: jest. `assert` replaces expect(); no describe/it needed.

`monkeypatch` is a built-in pytest fixture (function argument = dependency injection,
like jest.spyOn + auto-restore). We replace requests.get so NO real network call happens.
"""
import pytest
import requests

from finance_api import fetch_rates as fr


class FakeResponse:
    def __init__(self, status=200, payload=None):
        self.status_code, self._payload = status, payload

    def json(self):
        return self._payload

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError(response=self)


def test_happy_path(monkeypatch):
    payload = {"base": "USD", "date": "2027-01-18", "rates": {"EUR": 0.9}}
    seen = {}

    def fake_get(url, params, headers, timeout):  # same signature the code calls
        seen.update(headers=headers, timeout=timeout)
        return FakeResponse(200, payload)

    monkeypatch.setattr(fr.requests, "get", fake_get)
    monkeypatch.setenv("FINANCE_API_KEY", "secret1234")
    assert fr.fetch_rates() == payload
    assert seen["headers"]["Authorization"] == "Bearer secret1234"  # key came from env
    assert seen["timeout"] == 10                                    # a timeout is always set


def test_http_error_becomes_finance_error(monkeypatch):
    monkeypatch.setattr(fr.requests, "get", lambda *a, **k: FakeResponse(500, {}))
    with pytest.raises(fr.FinanceApiError, match="HTTP 500"):  # JS: expect(...).toThrow(/HTTP 500/)
        fr.fetch_rates()


def test_timeout(monkeypatch):
    def boom(*a, **k):
        raise requests.Timeout()
    monkeypatch.setattr(fr.requests, "get", boom)
    with pytest.raises(fr.FinanceApiError, match="timed out"):
        fr.fetch_rates()


def test_unexpected_shape(monkeypatch):
    monkeypatch.setattr(fr.requests, "get", lambda *a, **k: FakeResponse(200, {"oops": 1}))
    with pytest.raises(fr.FinanceApiError, match="unexpected"):
        fr.fetch_rates()


def test_required_key_missing(monkeypatch):
    monkeypatch.delenv("FINANCE_API_KEY", raising=False)
    with pytest.raises(fr.FinanceApiError, match="not set"):
        fr.get_api_key(required=True)
