"""Templates (flow / compare / trace) that turn a short spec into the items/steps the Python tab's player understands (content/py-visuals.json)."""
REG = []

def _box(id, x, y, w, h, label="", sub="", c="mute", op=1):
    return {"id": id, "t": "box", "x": x, "y": y, "w": w, "h": h, "label": label, "sub": sub, "c": c, "op": op}
def _txt(id, x, y, label="", size=13, anchor="start", c="text", op=1):
    return {"id": id, "t": "text", "x": x, "y": y, "label": label, "size": size, "anchor": anchor, "c": c, "op": op}
def _arr(id, x1, y1, x2, y2, label="", c="mute", op=1):
    return {"id": id, "t": "arrow", "x1": x1, "y1": y1, "x2": x2, "y2": y2, "label": label, "c": c, "op": op}
def _add(id, lesson, title, w, h, items, steps):
    REG.append({"id": id, "lesson": lesson, "title": title, "w": w, "h": h, "items": items, "steps": steps})

def flow(id, lesson, title, nodes, caps, intro, outro, arrows=None, fail=None):
    """A vertical chain of boxes that light up one by one. fail=(k, caption): node k turns red and the chain stops there."""
    n = len(nodes); X, W, H, G = 115, 330, 46, 26
    items = []
    for i, (lab, sub) in enumerate(nodes):
        items.append(_box("n%d" % i, X, 14 + i * (H + G), W, H, lab, sub, "mute"))
    for i in range(n - 1):
        y1 = 14 + i * (H + G) + H
        items.append(_arr("a%d" % i, X + W // 2, y1, X + W // 2, y1 + G, "", "mute", 0.35))
        if arrows and arrows[i]:
            items.append(_txt("al%d" % i, X + W // 2 + 14, y1 + G // 2 + 4, arrows[i], 12, "start", "mute", 0.35))
    steps = [{"cap": intro, "set": {}}]
    for i in range(n):
        s = {}
        for j in range(i):
            s["n%d" % j] = {"c": "c"}
        bad = bool(fail) and fail[0] == i
        s["n%d" % i] = {"c": "bad" if bad else "a"}
        if i > 0:
            s["a%d" % (i - 1)] = {"op": 1, "c": "bad" if bad else "c"}
            if arrows and arrows[i - 1]:
                s["al%d" % (i - 1)] = {"op": 1}
        steps.append({"cap": fail[1] if bad else caps[i], "set": s})
        if bad:
            break
    steps.append({"cap": outro, "set": {}})
    _add(id, lesson, title, 560, 14 + n * (H + G), items, steps)

def compare(id, lesson, title, lt, rt, rows, intro, outro, good=False):
    """Two columns, rows appear one at a time. rows: (left label, left sub, right label, right sub, caption).
    good=True: left is the wrong way (red), right the right way (green); otherwise left orange, right blue."""
    lc, rc = ("bad", "c") if good else ("b", "a")
    items = [_txt("lt", 20, 22, lt, 14, "start", lc), _txt("rt", 290, 22, rt, 14, "start", rc)]
    for i, (ll, ls, rl, rs, cap) in enumerate(rows):
        y = 34 + i * 64
        items.append(_box("l%d" % i, 20, y, 250, 54, ll, ls, lc, 0))
        items.append(_box("r%d" % i, 290, y, 250, 54, rl, rs, rc, 0))
    steps = [{"cap": intro, "set": {}}]
    for i, row in enumerate(rows):
        steps.append({"cap": row[4], "set": {"l%d" % i: {"op": 1}, "r%d" % i: {"op": 1}}})
    steps.append({"cap": outro, "set": {}})
    _add(id, lesson, title, 560, 34 + len(rows) * 64 + 8, items, steps)

def trace(id, lesson, title, code, intro, steps_spec, outro=None):
    """Code on the left, the variables on the right. steps_spec: (line index or None, {var: value}, caption, output or None)."""
    names = []
    for _, vs, _, _ in steps_spec:
        for k in (vs or {}):
            if k not in names:
                names.append(k)
    K = len(names)
    items = [_box("hl", 12, 22, 330, 24, "", "", "a", 0)]
    for i, line in enumerate(code):
        items.append(_txt("c%d" % i, 24, 40 + i * 26, line, 13, "start", "text"))
    for k, nm in enumerate(names):
        items.append(_box("v_" + nm, 360, 24 + k * 50, 180, 42, nm, "", "a", 0))
    items.append(_box("out", 360, 24 + K * 50 + 6, 180, 36, "", "", "c", 0))
    steps = [{"cap": intro, "set": {}}]
    seen = []
    for line, vs, cap, out in steps_spec:
        s = {}
        if line is None:
            s["hl"] = {"op": 0}
        else:
            s["hl"] = {"op": 1, "y": 22 + line * 26}
        for nm in seen:
            s["v_" + nm] = {"c": "a"}
        for nm, val in (vs or {}).items():
            s["v_" + nm] = {"op": 1, "sub": val, "c": "b"}
            if nm not in seen:
                seen.append(nm)
        if out is not None:
            s["out"] = {"op": 1, "label": "→ " + out}
        steps.append({"cap": cap, "set": s})
    if outro:
        steps.append({"cap": outro, "set": {"hl": {"op": 0}}})
    h = max(40 + len(code) * 26 + 16, 24 + K * 50 + 56)
    _add(id, lesson, title, 560, h, items, steps)
