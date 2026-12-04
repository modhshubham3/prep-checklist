"""The 14 hand-placed explainers (slicing, retry, groupby, ...). Importing this writes content/py-visuals.json with just these 14;
build.py then adds the template-based ones."""
import json

import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "content", "py-visuals.json")

def B(id, x, y, w, h, label="", sub="", c="mute", op=1):
    return {"id": id, "t": "box", "x": x, "y": y, "w": w, "h": h, "label": label, "sub": sub, "c": c, "op": op}
def T(id, x, y, label="", size=13, anchor="start", c="text", op=1):
    return {"id": id, "t": "text", "x": x, "y": y, "label": label, "size": size, "anchor": anchor, "c": c, "op": op}
def A(id, x1, y1, x2, y2, label="", c="mute", op=1):
    return {"id": id, "t": "arrow", "x1": x1, "y1": y1, "x2": x2, "y2": y2, "label": label, "c": c, "op": op}
def S(cap, **kw):
    return {"cap": cap, "set": kw.get("s", {})}

V = []
def vis(id, lesson, title, w, h, items, steps):
    V.append({"id": id, "lesson": lesson, "title": title, "w": w, "h": h, "items": items, "steps": steps})

# ------------------------------------------------------------------ 1. slicing (lesson 4)
items = [T("t", 20, 24, "xs = [10, 20, 30, 40, 50, 60]", 14)]
for i in range(6):
    items.append(B("b%d" % i, 30 + i * 82, 70, 66, 46, str(10 * (i + 1)), "index %d" % i))
    items.append(T("n%d" % i, 30 + i * 82 + 33, 138, str(i - 6), 12, "middle", "mute"))
items += [T("st", 30 + 82 + 33, 170, "start=1", 12, "middle", "a", 0), T("sp", 30 + 4 * 82 + 33, 170, "stop=4 (shamil nahi)", 12, "middle", "b", 0),
          B("R", 150, 190, 260, 36, "", "", "c", 0)]
vis("slice", 4, "List slicing: xs[1:4]", 560, 240, items, [
    S("xs ek list hai. Har item ka index 0 se shuru hota hai. Neeche negative index hain: -1 matlab aakhri."),
    S("xs[1:4]: index 1 se shuru, index 4 se PEHLE ruk jao. Index 4 khud shamil nahi.", s={"b1": {"c": "a"}, "b2": {"c": "a"}, "b3": {"c": "a"}, "st": {"op": 1}, "sp": {"op": 1}}),
    S("Result ek nayi list hai: [20, 30, 40]. Original xs waisi ki waisi rehti hai.", s={"R": {"op": 1, "label": "[20, 30, 40]"}}),
    S("xs[-2:]: negative index peeche se ginta hai. -2 se aakhir tak, yaani aakhri do.", s={"b1": {"c": "mute"}, "b2": {"c": "mute"}, "b3": {"c": "mute"}, "b4": {"c": "a"}, "b5": {"c": "a"}, "st": {"x": 30 + 4 * 82 + 33, "label": "start=-2"}, "sp": {"op": 0}, "R": {"label": "[50, 60]"}}),
    S("xs[::2]: har doosra item (step = 2).", s={"b4": {"c": "a"}, "b5": {"c": "mute"}, "b0": {"c": "a"}, "b2": {"c": "a"}, "st": {"op": 0}, "R": {"label": "[10, 30, 50]"}}),
    S("Yaad rakho: [start:stop:step]. Stop shamil nahi hota, aur negative index peeche se ginta hai."),
])

# ------------------------------------------------------------------ 2. comprehension as a pipeline (lesson 4)
vis("pipeline", 4, "[x * 2 for x in xs if x > 1] ek pipeline hai", 560, 220, [
    T("xl", 20, 22, "xs = [1, 2, 3]", 13), T("rl", 480, 22, "result", 13),
    B("F", 170, 48, 120, 110, "if x > 1", "filter (Where)", "b"), B("M", 330, 48, 120, 110, "x * 2", "map (Select)", "a"),
    B("t1", 20, 40, 48, 38, "1"), B("t2", 20, 95, 48, 38, "2"), B("t3", 20, 150, 48, 38, "3"),
], [
    S("C# mein xs.Where(x => x > 1).Select(x => x * 2). Python mein wahi ek line mein. Dekho ek ek item kaise guzarta hai."),
    S("x = 1 aaya. Filter poochta hai: 1 > 1?", s={"t1": {"x": 190, "y": 80, "c": "b"}}),
    S("Nahi (1 > 1 galat). Isliye ye bahar gir gaya, aage nahi jaayega.", s={"t1": {"c": "bad", "op": 0.25, "y": 175}}),
    S("x = 2 aaya: 2 > 1? Haan, pass ho gaya.", s={"t2": {"x": 190, "y": 80, "c": "b"}}),
    S("Ab map: x * 2 lagta hai.", s={"t2": {"x": 350, "y": 80, "c": "a"}}),
    S("2 * 2 = 4. Result mein gaya.", s={"t2": {"x": 480, "y": 70, "label": "4", "c": "c"}}),
    S("x = 3: 3 > 1 haan, pass.", s={"t3": {"x": 190, "y": 80, "c": "b"}}),
    S("Map: 3 * 2 = 6.", s={"t3": {"x": 350, "y": 80, "c": "a"}}),
    S("Result = [4, 6]. Ek line, bina loop aur bina temporary list ke.", s={"t3": {"x": 480, "y": 125, "label": "6", "c": "c"}}),
])

# ------------------------------------------------------------------ 3. mutable default argument (lesson 8)
vis("mutdef", 8, "Mutable default: ek hi list sab calls mein", 560, 250, [
    T("code", 20, 24, "def bad(x, items=[]): items.append(x); return items", 13),
    B("L", 330, 80, 200, 60, "items = []", "ek hi list (def ke waqt bani)", "b"),
    B("c1", 20, 70, 110, 42, "bad(1)", "", "mute", 0), B("c2", 20, 140, 110, 42, "bad(2)", "", "mute", 0),
    A("a1", 130, 91, 330, 100, "x = 1", "a", 0), A("a2", 130, 161, 330, 125, "x = 2", "a", 0),
    B("g1", 330, 175, 95, 40, "[1]", "nayi list", "c", 0), B("g2", 435, 175, 95, 40, "[2]", "nayi list", "c", 0),
    T("fix", 20, 238, "Sahi: def good(x, items=None): items = [] if items is None else items", 12, "start", "c", 0),
], [
    S("def wali line chalte hi default [] ek baar banti hai, aur function ke saath rehti hai."),
    S("bad(1): x = 1 usi list mein judta hai, to [1].", s={"c1": {"op": 1}, "a1": {"op": 1}, "L": {"label": "items = [1]"}}),
    S("bad(2): nayi list nahi mili, wahi purani: ab [1, 2]. Ye bug hai.", s={"c2": {"op": 1}, "a2": {"op": 1}, "L": {"label": "items = [1, 2]", "c": "bad"}}),
    S("Fix: default None rakho aur andar nayi list banao. Ab har call ko apni list.", s={"g1": {"op": 1}, "g2": {"op": 1}, "fix": {"op": 1}, "a1": {"op": 0.25}, "a2": {"op": 0.25}}),
])

# ------------------------------------------------------------------ 4. names and objects (lesson 16)
vis("refs", 16, "b = a copy nahi hai: dono naam ek object ko dekhte hain", 560, 270, [
    T("code", 20, 24, "a = [1, 2]", 14, "start", "a"),
    B("na", 20, 60, 80, 40, "a", "naam", "a"), B("nb", 20, 150, 80, 40, "b", "naam", "a", 0),
    B("O", 300, 80, 190, 60, "[1, 2]", "list object", "b"), B("O2", 300, 190, 190, 60, "[1, 2, 3]", "nayi copy", "c", 0),
    A("aa", 100, 80, 300, 100, "point karta hai", "a"), A("ab", 100, 170, 300, 125, "point karta hai", "a", 0), A("ab2", 100, 180, 300, 215, "point karta hai", "c", 0),
], [
    S("a = [1, 2]: a ek naam hai, list ek object. Naam object ko point karta hai."),
    S("b = a: copy NAHI hui. b bhi usi object ko point karta hai.", s={"nb": {"op": 1}, "ab": {"op": 1}, "code": {"label": "b = a"}}),
    S("b.append(3): object hi badal gaya. Dono naam usi ko dekhte hain.", s={"O": {"label": "[1, 2, 3]"}, "code": {"label": "b.append(3)"}}),
    S("print(a) dikhata hai [1, 2, 3]. Tumne a ko chhua nahi, phir bhi badal gaya.", s={"na": {"c": "bad"}, "code": {"label": "print(a)   # [1, 2, 3]"}}),
    S("Alag copy chahiye to b = a.copy() (ya a[:]). Ab b ka apna object hai.", s={"O2": {"op": 1}, "ab": {"op": 0}, "ab2": {"op": 1}, "na": {"c": "a"}, "code": {"label": "b = a.copy()"}}),
])

# ------------------------------------------------------------------ 5. try / except / else / finally (lesson 13)
vis("exc", 13, "try / except / else / finally: code ka raasta", 560, 240, [
    B("try", 20, 80, 120, 60, "try", "kaam karke dekho", "a"), B("else", 220, 20, 120, 60, "else", "error nahi aayi", "mute"),
    B("exc", 220, 150, 120, 60, "except", "error pakdi", "mute"), B("fin", 410, 85, 120, 60, "finally", "hamesha chalega", "mute"),
    A("a1", 140, 100, 220, 55, "error nahi", "mute"), A("a2", 140, 125, 220, 175, "error aayi", "mute"),
    A("a3", 340, 50, 410, 100, "", "mute"), A("a4", 340, 180, 410, 130, "", "mute"),
    B("p", 28, 86, 20, 20, "", "", "b"),
], [
    S("try / except / else / finally: dekho code kis raaste se guzarta hai."),
    S("Case 1: try ke andar sab theek chala."),
    S("Koi error nahi, to else chalta hai.", s={"p": {"x": 228, "y": 26}, "else": {"c": "c"}}),
    S("Phir finally: ye hamesha chalta hai, error ho ya na ho.", s={"p": {"x": 418, "y": 91}, "fin": {"c": "c"}}),
    S("Case 2: ab error aayi (jaise KeyError).", s={"p": {"x": 28, "y": 86, "c": "bad"}, "else": {"c": "mute"}, "fin": {"c": "mute"}}),
    S("Error aayi, to seedha except. else chhoot gaya.", s={"p": {"x": 228, "y": 156}, "exc": {"c": "b"}}),
    S("finally phir bhi chala. Isliye cleanup (file band karna) finally ya `with` mein hoti hai.", s={"p": {"x": 418, "y": 91}, "fin": {"c": "c"}}),
])

# ------------------------------------------------------------------ 6. HTTP request / response (lesson 17)
vis("http", 17, "HTTP: request jaati hai, response aati hai", 560, 230, [
    B("cl", 20, 60, 120, 90, "Client", "tumhara script", "a"), B("sv", 420, 60, 120, 90, "Server", "API", "mute"),
    A("rq", 140, 85, 420, 85, "GET /items/7  +  X-API-Key", "a", 0), A("rs", 420, 125, 140, 125, "200 OK  +  JSON", "c", 0),
], [
    S("HTTP mein client request bhejta hai, server response deta hai. Bas itna."),
    S("Request: method (GET), path (/items/7), headers (API key), kabhi body.", s={"rq": {"op": 1}}),
    S("Server key check karta hai aur kaam karta hai.", s={"sv": {"c": "b", "sub": "key check + DB"}}),
    S("Response: status code (200 = theek) aur body (JSON). .json() se seedha dict milta hai.", s={"rs": {"op": 1}}),
    S("503 ya 429 aaye: server busy ya bahut zyada requests. Dono mein thoda ruk kar retry theek hai.", s={"rs": {"c": "bad", "label": "503 / 429"}, "sv": {"c": "bad"}}),
    S("401 ya 404: request hi galat. Retry se kuch nahi badlega: pehle request theek karo.", s={"rs": {"c": "b", "label": "401 / 404"}, "sv": {"c": "mute", "sub": "API"}}),
])

# ------------------------------------------------------------------ 7. cursor pagination as a generator (lesson 24)
items = [B("gen", 20, 40, 150, 80, "for item in\nfetch_all():", "generator", "a"), B("api", 390, 40, 150, 80, "API", "/items", "mute"),
         A("q", 170, 65, 390, 65, "GET /items", "a", 0), A("r", 390, 100, 170, 100, "page 1 + next=B", "c", 0),
         T("out", 20, 180, "yield se ek ek item:", 12, "start", "mute")]
for i in range(6):
    items.append(B("o%d" % i, 20 + i * 88, 195, 76, 40, "item %d" % (i + 1), "", "mute", 0))
vis("cursor", 24, "Cursor pagination + generator", 560, 250, items, [
    S("API saara data ek saath nahi deti: pages mein deti hai aur agle page ka cursor batati hai."),
    S("Pehli request: koi cursor nahi.", s={"q": {"op": 1}}),
    S("Page 1 aaya: items 1 se 3 aur next=B.", s={"r": {"op": 1}}),
    S("Generator ek ek item yield karta hai. Memory mein sirf ek page rehta hai.", s={"o0": {"op": 1, "c": "c"}, "o1": {"op": 1, "c": "c"}, "o2": {"op": 1, "c": "c"}}),
    S("Ab cursor=B ke saath agli request.", s={"q": {"label": "GET /items?cursor=B"}, "r": {"op": 0}}),
    S("Page 2: items 4 se 6 aur next=None, matlab aakhri page.", s={"r": {"op": 1, "label": "page 2 + next=None"}}),
    S("next=None par loop khatam. 7 saal ka data bhi isi tarah chalta hai, ek page ek baar.", s={"o3": {"op": 1, "c": "c"}, "o4": {"op": 1, "c": "c"}, "o5": {"op": 1, "c": "c"}}),
])

# ------------------------------------------------------------------ 8. retry with exponential backoff (lesson 26)
vis("retry", 26, "Retry with exponential backoff", 560, 230, [
    T("ax", 20, 40, "samay  →", 12, "start", "mute"),
    B("a1", 20, 70, 56, 50, "try 1", "503", "bad", 0), B("w1", 80, 86, 30, 18, "1s", "", "mute", 0),
    B("a2", 114, 70, 56, 50, "try 2", "503", "bad", 0), B("w2", 174, 86, 60, 18, "2s", "", "mute", 0),
    B("a3", 238, 70, 56, 50, "try 3", "503", "bad", 0), B("w3", 298, 86, 120, 18, "4s", "", "mute", 0),
    B("a4", 422, 70, 56, 50, "try 4", "200 OK", "c", 0),
    T("j1", 20, 170, "Jitter: wait mein thoda random jodo, taaki sab clients ek saath", 12, "start", "b", 0),
    T("j2", 20, 190, "dobara na toote. Retry-After header ho to wahi suno.", 12, "start", "b", 0),
], [
    S("Server busy ho to turant dobara mat maaro: thoda ruko, phir try karo."),
    S("Try 1: 503 (server busy).", s={"a1": {"op": 1}}),
    S("1 second ruko.", s={"w1": {"op": 1}}),
    S("Try 2 bhi fail. Ab 2 second ruko: wait double.", s={"a2": {"op": 1}, "w2": {"op": 1}}),
    S("Try 3 bhi fail. Ab 4 second. Har baar double: yahi exponential backoff hai.", s={"a3": {"op": 1}, "w3": {"op": 1}}),
    S("Try 4: 200 OK. Kaam ho gaya, aur server par dabaav bhi nahi pada.", s={"a4": {"op": 1}}),
    S("Ek aur cheez: jitter aur Retry-After.", s={"j1": {"op": 1}, "j2": {"op": 1}}),
])

# ------------------------------------------------------------------ 9. groupby: split, apply, combine (lesson 37)
rows = [("A", 10), ("B", 5), ("A", 20), ("B", 15), ("A", 30)]
items = [T("th", 20, 20, "store · revenue", 12, "start", "mute"),
         B("gA", 250, 26, 160, 124, "", "", "mute", 0), T("gAt", 258, 42, "store = A", 12, "start", "a", 0),
         B("gB", 250, 162, 160, 88, "", "", "mute", 0), T("gBt", 258, 178, "store = B", 12, "start", "a", 0)]   # drawn first: rows must sit on top
for i, (s, v) in enumerate(rows):
    items.append(B("r%d" % i, 20, 32 + i * 40, 130, 32, "%s · %d" % (s, v)))
items += [B("oA", 450, 66, 100, 48, "A → 60", "sum", "c", 0), B("oB", 450, 182, 100, 48, "B → 20", "sum", "c", 0)]
mv = lambda y: {"x": 262, "y": y, "w": 126, "h": 26}
vis("groupby", 37, "groupby: split, apply, combine", 560, 262, items, [
    S("Ek table: store aur revenue. Sawaal: har store ka total kitna?"),
    S("Split: store ke hisaab se rows alag alag groups mein baant do.", s={"gA": {"op": 1}, "gB": {"op": 1}, "gAt": {"op": 1}, "gBt": {"op": 1}, "r0": mv(52), "r2": mv(82), "r4": mv(112), "r1": mv(190), "r3": mv(220)}),
    S("Apply: har group par sum().", s={"oA": {"op": 1}, "oB": {"op": 1}}),
    S("Combine: ek chhota table. Code: df.groupby('store')['revenue'].sum(). C# ke GroupBy + Sum jaisa, ek line mein.", s={"r0": {"c": "c"}, "r2": {"c": "c"}, "r4": {"c": "c"}, "r1": {"c": "c"}, "r3": {"c": "c"}}),
])

# ------------------------------------------------------------------ 10. merge / join (lesson 38)
vis("merge", 38, "merge: inner vs left join", 560, 250, [
    T("lt", 20, 20, "sales (store_id, amount)", 12, "start", "mute"), T("rt", 200, 20, "stores (id, city)", 12, "start", "mute"), T("res", 370, 20, "result", 12, "start", "mute"),
    B("s1", 20, 34, 150, 34, "1 · 100"), B("s2", 20, 78, 150, 34, "2 · 50"), B("s3", 20, 122, 150, 34, "3 · 70"),
    B("t1", 200, 34, 130, 34, "1 · Pune"), B("t2", 200, 78, 130, 34, "2 · Delhi"),
    A("m1", 170, 51, 200, 51, "", "c", 0), A("m2", 170, 95, 200, 95, "", "c", 0), A("m3", 170, 139, 200, 139, "", "bad", 0),
    T("nm", 205, 143, "koi match nahi", 12, "start", "bad", 0),
    B("r1", 370, 34, 170, 34, "100 · Pune", "", "c", 0), B("r2", 370, 78, 170, 34, "50 · Delhi", "", "c", 0), B("r3", 370, 122, 170, 34, "70 · NaN", "", "b", 0),
], [
    S("Do tables aur ek common key: store_id = id."),
    S("Key milti hai: 1 se 1, 2 se 2.", s={"m1": {"op": 1}, "m2": {"op": 1}}),
    S("Store 3 ka koi match nahi.", s={"m3": {"op": 1}, "nm": {"op": 1}, "s3": {"c": "bad"}}),
    S("how='inner': sirf wahi rows jo dono mein hain. Row 3 chup-chaap gir gayi.", s={"r1": {"op": 1}, "r2": {"op": 1}}),
    S("how='left': left table ki saari rows rakho, jahan match nahi wahan NaN. Merge ke baad row count zaroor check karo.", s={"r3": {"op": 1}}),
])

# ------------------------------------------------------------------ 11. float vs Decimal (lesson 42)
vis("float", 42, "float vs Decimal: paise ke saath", 560, 270, [
    T("hf", 20, 24, "float:  0.1 + 0.2", 14), T("hd", 300, 24, "Decimal", 14),
    B("f1", 20, 44, 240, 44, "0.1", "asal mein 0.1000000000000000055…", "mute"), B("f2", 20, 98, 240, 44, "0.2", "asal mein 0.2000000000000000111…", "mute"),
    B("fs", 20, 152, 240, 50, "= 0.30000000000000004", "paise mein ye galat hai", "bad", 0),
    B("d1", 300, 44, 240, 44, "Decimal(\"0.1\")", "string se banaya", "mute"), B("d2", 300, 98, 240, 44, "Decimal(\"0.2\")", "string se banaya", "mute"),
    B("ds", 300, 152, 240, 50, "= 0.3", "bilkul sahi", "c", 0),
    T("w1", 20, 232, "Dhyan: Decimal(0.1) (float se banaya) galat hai, float ka error saath aa jaata hai.", 12, "start", "b", 0),
    T("w2", 20, 252, "Hamesha string se: Decimal(\"0.1\"). Ye C# ke decimal jaisa hai.", 12, "start", "b", 0),
], [
    S("Computer float ko binary mein rakhta hai. 0.1 ka exact binary roop banta hi nahi, bas kareeb ka."),
    S("Jodne par chhota sa error nikalta hai: 0.30000000000000004.", s={"fs": {"op": 1}}),
    S("Decimal decimal mein hi rakhta hai: 0.1 + 0.2 = 0.3, bilkul sahi.", s={"ds": {"op": 1}}),
    S("Finance ka rule: paise Decimal mein, aur Decimal hamesha string se banao.", s={"w1": {"op": 1}, "w2": {"op": 1}}),
])

# ------------------------------------------------------------------ 12. Docker layers and cache (lesson 72)
L = ["FROM python:3.12-slim", "COPY requirements.txt .", "RUN pip install -r requirements.txt", "COPY . ."]
Wr = ["FROM python:3.12-slim", "COPY . .", "RUN pip install -r requirements.txt", "CMD [\"python\", \"main.py\"]"]
items = [T("hl", 20, 22, "Sahi order", 14, "start", "c"), T("hr", 300, 22, "Galat order", 14, "start", "bad")]
for i in range(4):
    items.append(B("l%d" % (i + 1), 20, 40 + i * 52, 250, 42, L[i], "", "c"))
    items.append(B("w%d" % (i + 1), 290, 40 + i * 52, 250, 42, Wr[i], "", "c"))
vis("docker", 72, "Dockerfile: layers aur cache", 560, 262, items, [
    S("Docker har line ek layer banata hai aur purani layers cache mein rakhta hai."),
    S("Tumne sirf apna code badla. Ab dekho kya dobara banta hai.", s={"l4": {"c": "b"}, "w2": {"c": "b"}}),
    S("Sahi order: sirf aakhri layer dobara bani. pip install cache se aaya: kuch second.", s={"l2": {"sub": "cache"}, "l3": {"sub": "cache"}, "l4": {"sub": "dobara bani"}}),
    S("Galat order: COPY . . pehle aaya, to uske baad ki har layer dobara bani, pip install bhi: har baar minutes.", s={"w2": {"sub": "dobara bani"}, "w3": {"c": "bad", "sub": "dobara pip install!"}, "w4": {"c": "b", "sub": "dobara bani"}}),
])

# ------------------------------------------------------------------ 13. validate LLM output (lesson 80)
vis("llm", 80, "LLM ka jawab: parse, validate, fallback", 560, 270, [
    T("tl", 20, 20, "", 12, "start", "mute"),
    B("tk", 55, 32, 20, 20, "", "", "b", 0),
    B("n1", 10, 60, 110, 60, "LLM", "jawab deta hai", "mute"), B("n2", 150, 60, 110, 60, "json.loads", "parse", "mute"),
    B("n3", 290, 60, 110, 60, "category\nallowed?", "validate", "mute"), B("n4", 430, 60, 110, 60, "use karo", "result", "mute"),
    A("a12", 120, 90, 150, 90), A("a23", 260, 90, 290, 90), A("a34", 400, 90, 430, 90),
    A("f2", 205, 120, 250, 175, "fail", "bad", 0), A("f3", 345, 120, 340, 175, "fail", "bad", 0),
    B("fb", 220, 175, 180, 56, "unknown", "review ke liye mark", "b"),
], [
    S("LLM ka jawab kabhi bhi galat shape mein aa sakta hai. Isliye do guard: parse aur allowed list."),
    S("Case 1: sahi jawab.", s={"tl": {"label": "jawab: {\"category\": \"fuel\"}"}, "tk": {"op": 1, "c": "a"}}),
    S("json.loads chal gaya.", s={"tk": {"x": 195}, "n2": {"c": "c"}}),
    S("'fuel' allowed list mein hai.", s={"tk": {"x": 335}, "n3": {"c": "c"}}),
    S("Use karo.", s={"tk": {"x": 475}, "n4": {"c": "c"}}),
    S("Case 2: model ne sentence bhej diya, JSON nahi.", s={"tl": {"label": "jawab: Sure! The category is travel"}, "tk": {"x": 55, "c": "bad"}, "n2": {"c": "mute"}, "n3": {"c": "mute"}, "n4": {"c": "mute"}}),
    S("json.loads fail: fallback. Crash nahi, unknown aur review.", s={"tk": {"x": 190, "y": 190}, "n2": {"c": "bad"}, "f2": {"op": 1}}),
    S("Case 3: JSON sahi hai par category allowed nahi.", s={"tl": {"label": "jawab: {\"category\": \"shopping\"}"}, "tk": {"x": 55, "y": 32, "c": "b"}, "n2": {"c": "mute"}, "f2": {"op": 0}}),
    S("Allowed list mein 'shopping' nahi: fallback.", s={"tk": {"x": 335}, "n2": {"c": "c"}, "n3": {"c": "bad"}, "f3": {"op": 1}}),
    S("Teen raaste: sahi to use, kharab format to unknown, allowed ke bahar to unknown. Kabhi crash nahi.", s={"tk": {"x": 335, "y": 190, "c": "bad"}}),
])

# ------------------------------------------------------------------ 14. resumable pipeline (lesson 89)
items = [B("api", 10, 60, 90, 56, "API", "2015 se 2021", "mute"), B("fe", 120, 60, 90, 56, "fetch", "saal ba saal", "a"),
         B("disk", 230, 60, 100, 56, "raw/2015.json", "checkpoint (disk)", "b"), B("val", 350, 60, 90, 56, "validate", "rows, totals", "mute"),
         B("pd", 460, 60, 90, 56, "pandas", "profit, margin", "mute"),
         A("a1", 100, 88, 120, 88), A("a2", 210, 88, 230, 88), A("a3", 330, 88, 350, 88), A("a4", 440, 88, 460, 88),
         T("yl", 20, 168, "saal:", 12, "start", "mute")]
for i in range(7):
    items.append(B("y%d" % i, 20 + i * 76, 180, 64, 38, str(2015 + i), "", "mute"))
vis("pipeline2", 89, "Pipeline jo toot kar wahin se resume hoti hai", 560, 240, items, [
    S("Pipeline: har saal alag fetch, disk par save, phir validate aur process."),
    S("2015 aur 2016 fetch hue aur disk par save: ye checkpoint hain.", s={"y0": {"c": "c"}, "y1": {"c": "c"}}),
    S("2017 par server gir gaya: job toot gayi. Par 2015 aur 2016 disk par safe hain.", s={"y2": {"c": "bad"}, "fe": {"c": "bad"}}),
    S("Dobara chalao: jin saalon ki file maujood hai unhe skip, 2017 se resume.", s={"y0": {"sub": "skip"}, "y1": {"sub": "skip"}, "y2": {"c": "b"}, "fe": {"c": "a"}}),
    S("Baaki saal bhi aa gaye. Ab validate: har saal ka row count aur total theek?", s={"y2": {"c": "c"}, "y3": {"c": "c"}, "y4": {"c": "c"}, "y5": {"c": "c"}, "y6": {"c": "c"}, "val": {"c": "c"}}),
    S("Sab theek to pandas se profit. Ek saal bhi galat mile to poora run rok do: galat data se report mat banao.", s={"pd": {"c": "c"}}),
])

# nudge two diagonal arrow labels off the lines
for v in V:
    if v["id"] == "exc":
        for it in v["items"]:
            if it["id"] == "a1": it["lx"], it["ly"] = -16, -4
            if it["id"] == "a2": it["lx"], it["ly"] = -16, 16
# ---- sanity: every set key exists, ids unique

# ------------------------------------------------------------------ 15. pandas column vs python loop (lesson 31)
items = [T("h1", 20, 22, "Python loop: ek ek cell", 14, "start", "b"), T("h2", 300, 22, "pandas: poora column ek saath", 14, "start", "a"),
         T("fx", 20, 52, "df['profit'] = df['rev'] - df['cost']", 12, "start", "mute")]
for i in range(5):
    items.append(B("l%d" % i, 20, 72 + i * 38, 220, 32, "rev - cost", "row %d" % i, "mute"))
    items.append(B("p%d" % i, 300, 72 + i * 38, 220, 32, "rev - cost", "row %d" % i, "mute"))
items += [T("n1", 20, 280, "", 13, "start", "b"), T("n2", 300, 280, "", 13, "start", "a")]
st = [S("Dono taraf wahi kaam: har row ka profit = rev - cost. Fark yeh hai ki kaam kaise hota hai.")]
for i in range(5):
    cap = "Loop: row %d ka cell bhara. Har baar Python ka overhead (type check, loop step)." % i
    st.append(S(cap, s={"l%d" % i: {"c": "c"}, "n1": {"label": "%d / 5 cells bhare" % (i + 1)}}))
    if i == 0:
        st[-1]["set"].update({"p%d" % k: {"c": "a"} for k in range(5)})
        st[-1]["set"]["n2"] = {"label": "5 / 5 ek hi baar mein"}
st.append(S("pandas ne poora column C ke andar ek saath compute kiya. 10 lakh rows par ye kayi guna tez hai: isiliye loop nahi, column socho."))
vis("pdvec", 31, "pandas: loop nahi, poora column ek saath", 560, 310, items, st)

# ------------------------------------------------------------------ 16. category dtype (lesson 34)
items = [T("t1", 20, 22, "status column (object): har row mein poora text", 13, "start", "b"),
         T("t2", 20, 188, "status column (category): lookup table + chhote codes", 13, "start", "a", 0)]
words = ["PAID", "PENDING", "PAID", "REFUND", "PAID", "PENDING"]
for i, w in enumerate(words):
    items.append(B("o%d" % i, 20 + i * 88, 46, 80, 40, w, "text", "mute"))
items += [T("om", 20, 112, "memory: 6 x poora text", 12, "start", "b")]
codes = {"PAID": 0, "PENDING": 1, "REFUND": 2}
for i, w in enumerate(words):
    items.append(B("c%d" % i, 20 + i * 88, 216, 80, 40, str(codes[w]), "code", "mute", 0))
for k, (w, c) in enumerate(codes.items()):
    items.append(B("k%d" % k, 20 + k * 150, 290, 140, 38, "%d = %s" % (c, w), "lookup table", "a", 0))
items += [T("cm", 20, 352, "memory: 3 naam ek baar + 6 chhote integers", 12, "start", "a", 0)]
vis("cat", 34, "category: naam ek baar, rows mein sirf code", 560, 380, items, [
    S("object column mein har row ka poora text alag store hota hai. 'PAID' 10 lakh baar likha jaata hai."),
    S("Matlab dohrate naam baar baar memory khate hain.", s={"o0": {"c": "bad"}, "o2": {"c": "bad"}, "o4": {"c": "bad"}}),
    S("astype('category') karo: pandas unique naam ek baar ek lookup table mein rakhta hai.", s={"k0": {"op": 1}, "k1": {"op": 1}, "k2": {"op": 1}, "t2": {"op": 1}}),
    S("Har row mein ab sirf chhota integer code hai (PAID = 0).", s={"c%d" % i: {"op": 1} for i in range(6)}),
    S("Dekhne mein wahi values, par memory kayi guna kam. 7 saal ka data laptop mein aa jaata hai.", s={"cm": {"op": 1}, "o0": {"c": "mute"}, "o2": {"c": "mute"}, "o4": {"c": "mute"}}),
])

# ------------------------------------------------------------------ 17. CSV (rows) vs Parquet (columns) (lesson 41)
items = [T("a", 20, 22, "CSV: row-by-row text file", 14, "start", "b"), T("b", 300, 22, "Parquet: column-by-column", 14, "start", "a")]
cols = ["id", "store", "amount"]
for r in range(4):
    for c in range(3):
        items.append(B("r%d%d" % (r, c), 20 + c * 82, 50 + r * 40, 76, 34, cols[c] if r == 0 else ["%d" % r, "S%d" % r, "%d" % (r * 100)][c], "", "mute"))
        items.append(B("q%d%d" % (r, c), 300 + c * 82, 50 + r * 40, 76, 34, cols[c] if r == 0 else ["%d" % r, "S%d" % r, "%d" % (r * 100)][c], "", "mute"))
items += [T("n1", 20, 235, "", 13, "start", "b"), T("n2", 300, 235, "", 13, "start", "a")]
allr = ["r%d%d" % (r, c) for r in range(4) for c in range(3)]
vis("parq", 41, "CSV vs Parquet: sirf amount chahiye to?", 560, 265, items, [
    S("Wahi table do format mein. CSV ek ek row ka text likhta hai. Parquet ek ek column alag block mein rakhta hai."),
    S("Sawaal: sirf 'amount' column chahiye.", s={"r02": {"c": "a"}, "q02": {"c": "a"}, "q12": {"c": "a"}, "q22": {"c": "a"}, "q32": {"c": "a"}, "r12": {"c": "a"}, "r22": {"c": "a"}, "r32": {"c": "a"}}),
    S("CSV: poori file ki har line padhni padti hai, phir amount alag karo.", s=dict({k: {"c": "bad"} for k in allr if not k.endswith("2")}, n1={"label": "12 cells padhe, 4 kaam ke"})),
    S("Parquet: sirf amount wala block padha. Baaki columns chhue hi nahi.", s={"n2": {"label": "4 cells padhe, 4 kaam ke"}, "q00": {"op": 0.2}, "q10": {"op": 0.2}, "q20": {"op": 0.2}, "q30": {"op": 0.2}, "q01": {"op": 0.2}, "q11": {"op": 0.2}, "q21": {"op": 0.2}, "q31": {"op": 0.2}}),
    S("Upar se Parquet mein type file ke andar likha hota hai ('007' kabhi 7 nahi banta) aur column compress hota hai: chhota aur tez."),
])

# ------------------------------------------------------------------ 18. git commit graph (lesson 63)
items = [T("t", 20, 22, "Har commit apne parent ko point karta hai", 13, "start", "mute")]
for i, nm in enumerate("ABC"):
    items.append(B("c" + nm, 20 + i * 120, 110, 70, 46, nm, "commit", "b"))
items += [A("ab", 90, 133, 140, 133, "", "mute", 0), A("bc", 210, 133, 260, 133, "", "mute", 0),
          B("main", 250, 40, 100, 34, "main", "branch label", "a", 0), A("mm", 300, 74, 300, 108, "", "a", 0),
          B("cD", 380, 190, 70, 46, "D", "feature", "c", 0), A("dc", 385, 190, 330, 156, "", "mute", 0),
          B("cM", 470, 110, 90, 46, "M", "merge commit", "c", 0), A("mc", 470, 133, 332, 133, "", "c", 0), A("md", 510, 156, 450, 195, "", "c", 0)]
vis("commits", 63, "Git: commits ki zanjeer aur branch", 560, 270, items, [
    S("Commit A: poore project ka snapshot. Pehla commit, koi parent nahi."),
    S("Commit B: naya snapshot, aur ye A ko yaad rakhta hai (parent).", s={"ab": {"op": 1}}),
    S("Commit C: B ko point karta hai. Itihaas ek zanjeer ban gaya.", s={"bc": {"op": 1}}),
    S("Branch 'main' sirf ek label hai jo C par laga hai. Isliye branch banana sasta hai.", s={"main": {"op": 1}, "mm": {"op": 1}}),
    S("Nayi branch 'feature' C se nikli aur usme naya commit D bana. main wahin C par hai.", s={"cD": {"op": 1}, "dc": {"op": 1}}),
    S("Merge karne par ek naya commit bante hain jiske do parent hote hain. History badalti nahi, sirf jud jaati hai.", s={"cM": {"op": 1}, "mc": {"op": 1}, "md": {"op": 1}}),
])

# ------------------------------------------------------------------ 19. docker image layers vs containers (lesson 71)
items = [T("t", 20, 22, "Ek image, kayi containers", 14, "start", "mute"),
         B("L1", 20, 60, 190, 40, "python:3.13-slim", "layer 1 (read-only)", "b"), B("L2", 20, 104, 190, 40, "pip install -r requirements", "layer 2 (read-only)", "b"),
         B("L3", 20, 148, 190, 40, "COPY src/", "layer 3 (read-only)", "b"),
         T("im", 115, 210, "IMAGE (band, shared)", 12, "middle", "b")]
for i in range(2):
    x = 280 + i * 140
    items += [B("w%d" % i, x, 150, 120, 38, "likhne wali layer", "patli, apni", "c", 0), B("cn%d" % i, x, 60, 120, 84, "container %d" % (i + 1), "image ki layers chalti", "a", 0)]
items += [B("vol", 280, 230, 260, 38, "volume (data/)", "container hata, data bacha", "a", 0), A("va", 400, 190, 400, 230, "", "a", 0)]
vis("dockc", 71, "Docker: image ki layers aur container", 560, 290, items, [
    S("Image read-only layers ka stack hai: base Python, phir pip install, phir tumhara code."),
    S("docker run karte hi ek container bana: wahi layers, upar se ek patli likhne wali layer.", s={"cn0": {"op": 1}, "w0": {"op": 1}}),
    S("Doosra container bhi usi image se: layers copy nahi hoti, shared rehti hain. Isliye container sasta hai.", s={"cn1": {"op": 1}, "w1": {"op": 1}}),
    S("Container ke andar jo likha wo uski patli layer mein jaata hai. Container hata to wo data bhi gaya.", s={"w0": {"c": "bad"}, "w1": {"c": "bad"}}),
    S("Data bachana hai to volume mount karo: wo container ke bahar rehta hai.", s={"vol": {"op": 1}, "va": {"op": 1}, "w0": {"c": "c"}, "w1": {"c": "c"}}),
])

# ------------------------------------------------------------------ 20. tool use sequence (lesson 86)
items = [B("U", 20, 20, 140, 36, "User", "", "mute"), B("M", 210, 20, 140, 36, "Model", "", "b"), B("C", 400, 20, 140, 36, "Tumhara code", "", "a")]
for k, x in enumerate((90, 280, 470)):
    items.append(A("lf%d" % k, x, 58, x, 300, "", "mute"))
items += [A("s1", 90, 90, 280, 90, "sawaal: A ka 2019 margin?", "mute", 0),
          A("s2", 280, 130, 470, 130, "tool_use: get_margin(A, 2019)", "b", 0),
          B("pd", 400, 150, 140, 40, "pandas se asli", "number nikala", "a", 0),
          A("s3", 470, 220, 280, 220, "tool_result: 18.4%", "a", 0),
          A("s4", 280, 270, 90, 270, "jawab: margin 18.4% tha", "c", 0)]
vis("tool", 86, "Tool use: model maangta hai, tumhara code karta hai", 560, 320, items, [
    S("Teen kirdar: user, model, aur tumhara code. Model khud koi function nahi chalata."),
    S("User sawaal puchta hai. Model ko tools ki list (naam + schema) pehle se di hui hai.", s={"s1": {"op": 1}}),
    S("Model text ke badle ek structured request bhejta hai: get_margin(A, 2019).", s={"s2": {"op": 1}}),
    S("Tumhara code arguments validate karke asli function chalata hai. Number tumhare data se aata hai.", s={"pd": {"op": 1}}),
    S("Result model ko wapas jaata hai (tool_result).", s={"s3": {"op": 1}}),
    S("Model ab us number se jawab likhta hai. Andaza nahi, data se.", s={"s4": {"op": 1}}),
])

for v in V:
    ids = [i["id"] for i in v["items"]]
    assert len(ids) == len(set(ids)), v["id"]
    for st in v["steps"]:
        for k in st["set"]:
            assert k in ids, (v["id"], k)
json.dump(V, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(V), "visuals,", sum(len(v["steps"]) for v in V), "steps")
