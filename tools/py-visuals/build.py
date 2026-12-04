#!/usr/bin/env python3
"""Regenerates content/py-visuals.json: the 14 hand-placed explainers (hand.py) plus one template-based explainer for every other
lesson (specs_a.py: lessons 1-50, specs_b.py: lessons 51-100, using flow / compare / trace from templates.py).
Usage: python3 tools/py-visuals/build.py     then: node tools/record-py-videos.js (videos) and node tools/build-py.js (the page).
Editing one visual's text: change its spec here and re-run; or edit content/py-visuals.json directly (this script overwrites it)."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hand                      # writes the 14 hand-placed visuals to content/py-visuals.json
import templates, specs_a, specs_b
OUT = hand.OUT
base = json.load(open(OUT, encoding="utf-8"))
allv = base + templates.REG
ids = [v["id"] for v in allv]
assert len(ids) == len(set(ids)), "duplicate visual ids"
for v in allv:
    item_ids = [i["id"] for i in v["items"]]
    assert len(item_ids) == len(set(item_ids)), v["id"]
    for st in v["steps"]:
        for k in st["set"]:
            assert k in item_ids, (v["id"], k)
missing = [n for n in range(1, 101) if n not in {v["lesson"] for v in allv}]
assert not missing, "lessons without an explainer: %s" % missing
allv.sort(key=lambda v: (v["lesson"], v["id"]))
json.dump(allv, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("wrote %d explainers covering all 100 lessons" % len(allv))
