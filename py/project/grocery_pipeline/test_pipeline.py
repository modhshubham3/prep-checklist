"""End-to-end test: real mock server (random free port), real client, real pandas."""
import pytest

from grocery_pipeline.client import ApiError, SalesClient
from grocery_pipeline.generate_data import generate_year
from grocery_pipeline.mock_api import API_KEY, start_in_background
from grocery_pipeline.run_pipeline import run


@pytest.fixture  # JS: beforeAll/afterAll rolled into one; `yield` splits setup from teardown
def server():
    s = start_in_background(fail_every=5)  # flaky on purpose
    yield s
    s.shutdown()


def test_full_run_survives_flaky_api(server):
    r = run(server.url, API_KEY, years=[2015, 2016])
    assert r["retries"] > 0
    assert all(all(c.values()) for c in r["checks"].values())
    assert len(r["df"]) == len(generate_year(2015)) + len(generate_year(2016))


def test_bad_key_fails_fast(server):
    with pytest.raises(ApiError, match="401"):
        SalesClient(server.url, "wrong").fetch_year(2015)
