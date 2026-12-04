"""Pandas processing. JS equivalent: lodash/arquero/d3-array pipelines over arrays of objects.

A DataFrame is a table; a column is a Series. Operations are VECTORISED: you write
`df["a"] * df["b"]` instead of `rows.map(r => r.a * r.b)` (faster and shorter).
"""
from __future__ import annotations

import pandas as pd


def to_frame(rows: list[dict]) -> pd.DataFrame:
    df = pd.DataFrame(rows)  # JS: no equivalent; builds a table from an array of objects
    df["date"] = pd.to_datetime(df["date"])
    df["year"] = df["date"].dt.year  # `.dt` = date accessor, like date.getFullYear() on every row
    # Derived columns. JS: rows.map(r => ({...r, revenue: r.quantity * r.unit_price}))
    df["revenue"] = df["quantity"] * df["unit_price"]
    df["cost"] = df["quantity"] * df["unit_cost"]
    df["profit"] = df["revenue"] - df["cost"]
    return df


def yearly_profitability(df: pd.DataFrame) -> pd.DataFrame:
    """One row per year: revenue, cost, profit, margin %. (SQL: GROUP BY year)"""
    g = df.groupby("year")[["revenue", "cost", "profit"]].sum()  # JS: lodash groupBy + sum
    g["margin_pct"] = g["profit"] / g["revenue"] * 100
    return g.round(2)


def product_ranking(df: pd.DataFrame, n: int = 3) -> tuple[pd.DataFrame, pd.DataFrame]:
    """(top n, bottom n) products by total profit across all years."""
    p = df.groupby("product")[["revenue", "profit"]].sum()
    p["margin_pct"] = p["profit"] / p["revenue"] * 100
    p = p.sort_values("profit", ascending=False).round(2)  # JS: arr.sort((a,b) => b.profit-a.profit)
    return p.head(n), p.tail(n)  # head/tail ~ slice(0,n) / slice(-n)


def overall(df: pd.DataFrame) -> dict:
    rev, prof = float(df["revenue"].sum()), float(df["profit"].sum())  # float(): plain number, not numpy type
    return {"revenue": round(rev, 2), "profit": round(prof, 2), "margin_pct": round(prof / rev * 100, 2)}
