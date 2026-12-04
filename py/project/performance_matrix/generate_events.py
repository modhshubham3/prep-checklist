"""Synthetic event log: who processed which task, how long, with what errors/follow-ups.

JS equivalent: a faker.js seed script producing an array of event objects.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

# user -> (typical minutes per task, error probability, follow-up probability)
# Built so the "right" ranking is known: alice is fast+accurate, dave is slow+sloppy.
USER_PROFILES = {
    "alice": (6, 0.02, 0.05),
    "bob": (9, 0.05, 0.10),
    "carol": (7, 0.10, 0.20),
    "dave": (14, 0.15, 0.30),
}


def generate_events(tasks_per_user: int = 200, seed: int = 7) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    base = pd.Timestamp("2027-01-18 09:00")  # the first working day
    rows = []
    for user, (mins, p_err, p_follow) in USER_PROFILES.items():
        clock = base
        for i in range(tasks_per_user):
            duration = max(1.0, rng.normal(mins, mins * 0.25))  # minutes, never below 1
            start = clock
            end = start + pd.Timedelta(minutes=float(duration))
            rows.append({
                "task_id": f"{user[:2].upper()}-{i:04d}",
                "user": user,
                "start": start,
                "end": end,
                "had_error": bool(rng.random() < p_err),
                "needed_followup": bool(rng.random() < p_follow),
            })
            clock = end + pd.Timedelta(minutes=2)
    return pd.DataFrame(rows)
