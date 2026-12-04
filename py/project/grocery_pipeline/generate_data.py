"""Synthetic grocery sales generator (stands in for the company's real database).

JS equivalent: a seed script / faker.js factory.
Python notes for a JS dev:
  * `import x` / `from x import y`  ==  ES module imports. No `export` keyword: every
    top-level name is importable.
  * Indentation IS the block syntax (no braces). 4 spaces.
  * Type hints (`year: int`, `-> pd.DataFrame`) are optional like TypeScript, but are
    NOT checked at runtime. They make code self-documenting (helps the "bus factor").
"""
from __future__ import annotations

import numpy as np
import pandas as pd

YEARS = list(range(2015, 2022))  # range() end is exclusive, like slice(); 2015..2021 -> 7 years

# name -> (category, base unit cost, markup). dict literal == JS object literal.
PRODUCTS = {
    "Milk 1L": ("Dairy", 0.80, 0.35),
    "Cheddar 200g": ("Dairy", 1.90, 0.45),
    "Bread": ("Bakery", 0.70, 0.60),
    "Bananas 1kg": ("Produce", 0.90, 0.40),
    "Apples 1kg": ("Produce", 1.40, 0.35),
    "Chicken 1kg": ("Meat", 4.20, 0.30),
    "Rice 1kg": ("Pantry", 1.10, 0.25),
    "Olive Oil 1L": ("Pantry", 5.00, 0.20),
    "Chocolate": ("Snacks", 0.95, 0.90),
    "Cola 2L": ("Drinks", 0.85, 0.80),
}


def generate_year(year: int, seed: int = 42) -> pd.DataFrame:
    """Return one DataFrame (think: array of row objects, but columnar) of sales for `year`.

    Deterministic: same year + seed -> same data, so tests and the accuracy check are stable.
    """
    rng = np.random.default_rng(seed + year)  # seeded RNG; JS has no built-in seedable Math.random
    days = pd.date_range(f"{year}-01-01", f"{year}-12-31", freq="D")
    rows = []
    for day in days:  # for...of
        # ~6 sold product lines per day; `rng.choice` picks without replacement
        for name in rng.choice(list(PRODUCTS), size=6, replace=False):
            category, cost, markup = PRODUCTS[name]
            inflation = 1 + 0.03 * (year - 2015)  # prices drift up each year
            unit_cost = round(cost * inflation, 2)
            unit_price = round(unit_cost * (1 + markup), 2)
            qty = int(rng.integers(5, 60))
            rows.append(
                {  # JS: rows.push({...})
                    "date": day.strftime("%Y-%m-%d"),
                    "product": str(name),
                    "category": category,
                    "quantity": qty,
                    "unit_price": unit_price,
                    "unit_cost": unit_cost,
                }
            )
    return pd.DataFrame(rows)
