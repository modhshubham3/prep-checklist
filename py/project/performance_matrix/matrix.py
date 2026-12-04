"""Turn the event log into a per-user performance matrix.

Run from repo root:  python -m performance_matrix.matrix

Scoring (all weights are in ONE place, WEIGHTS, so reviewers can argue about them):
  speed_score    = team median avg time / user's avg time, capped at 1  (faster than median -> 1.0)
  accuracy       = 1 - error rate
  followup_score = 1 - follow-up rate
  composite      = weighted sum * 100
"""
from __future__ import annotations

import pandas as pd

from .generate_events import generate_events

WEIGHTS = {"speed": 0.4, "accuracy": 0.4, "followup": 0.2}  # must sum to 1


def build_matrix(events: pd.DataFrame) -> pd.DataFrame:
    events = events.copy()
    # Subtracting two datetime columns gives timedeltas; convert to minutes.
    events["minutes"] = (events["end"] - events["start"]).dt.total_seconds() / 60

    # groupby + named aggregation. JS: lodash groupBy then map each group to a summary object.
    m = events.groupby("user").agg(
        tasks=("task_id", "count"),
        avg_minutes=("minutes", "mean"),
        error_rate=("had_error", "mean"),        # mean of booleans == fraction True
        followup_rate=("needed_followup", "mean"),
    )
    m["accuracy_pct"] = (1 - m["error_rate"]) * 100
    m["followup_rate_pct"] = m["followup_rate"] * 100

    speed = (m["avg_minutes"].median() / m["avg_minutes"]).clip(upper=1.0)  # clip == Math.min per row
    m["composite_score"] = 100 * (
        WEIGHTS["speed"] * speed
        + WEIGHTS["accuracy"] * (1 - m["error_rate"])
        + WEIGHTS["followup"] * (1 - m["followup_rate"])
    )
    out = m[["tasks", "avg_minutes", "accuracy_pct", "followup_rate_pct", "composite_score"]]
    return out.sort_values("composite_score", ascending=False).round(2)


if __name__ == "__main__":
    ev = generate_events()
    print(f"{len(ev)} events for {ev['user'].nunique()} users\n")
    print(build_matrix(ev).to_string())
