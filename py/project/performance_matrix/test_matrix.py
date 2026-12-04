from performance_matrix.generate_events import generate_events
from performance_matrix.matrix import build_matrix


def test_ranking_and_ranges():
    m = build_matrix(generate_events())
    assert m.index[0] == "alice" and m.index[-1] == "dave"   # known-good vs known-bad profile
    assert m["composite_score"].between(0, 100).all()
    assert (m["tasks"] == 200).all()
