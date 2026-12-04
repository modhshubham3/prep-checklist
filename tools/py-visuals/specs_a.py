from templates import *

flow("uv", 1, "Naya project: uv ke chaar kadam",
     [("uv init demo", "project + pyproject.toml"), ("uv add httpx", "package judta hai"), (".venv", "sirf is project ke packages"), ("uv run main.py", "wahi .venv chalta hai")],
     ["uv init: project aur pyproject.toml banta hai.", "uv add: package judta hai aur pyproject.toml mein likha jaata hai.", ".venv: sirf is project ke packages ka alag kamra.", "uv run: script isi .venv ke andar chalti hai, doosre project se takrao nahi."],
     "C# ke dotnet new, add package, run jaisa. Chaar kadam.", "Har project ka apna .venv: ek ki upgrade doosre ko nahi todti.")

trace("vars", 2, "Variable ek label hai, type value ka hota hai", ["x = 5", "x = 'hi'", "y = None", "type(x)"],
      "Python mein variable ek label hai jo value par chipka hota hai.",
      [(0, {"x": "5   (int)"}, "x naam int object 5 ko point karta hai.", None),
       (1, {"x": "'hi'   (str)"}, "Wahi naam ab string par: type naam ka nahi, value ka hota hai.", None),
       (2, {"y": "None"}, "None ka matlab 'kuch nahi': C# ka null.", None),
       (3, None, "type(x) value ka type batata hai.", "<class 'str'>")])

trace("fstr", 3, "f-string: {} mein value bhar jaati hai", ["name = 'Asha'", "n = 1234567.5", "f'Hi {name}'", "f'{n:,.2f}'"],
      "f-string ek template hai: {naam} ki jagah asli value.",
      [(0, {"name": "'Asha'"}, "name mein string hai.", None), (1, {"n": "1234567.5"}, "n mein ek number hai.", None),
       (2, None, "{name} ki jagah value bhar gayi.", "Hi Asha"), (3, None, "{n:,.2f}: hazaar ka comma aur do decimal.", "1,234,567.50")])

trace("dict", 5, "Dict: key se seedha value", ["d = {'a': 1}", "d['b'] = 2", "d.get('z', 0)", "d['z']"],
      "Dict ek diary hai: naam (key) likho, saamne value.",
      [(0, {"d": "{'a': 1}"}, "Ek key 'a' aur uski value 1.", None), (1, {"d": "{'a': 1, 'b': 2}"}, "Naya key judta hai.", None),
       (2, None, ".get(): key na ho to default milta hai, crash nahi.", "0"), (3, None, "d['z']: key nahi hai to KeyError.", "KeyError: 'z'")])

trace("setup", 6, "Set mein duplicate nahi, tuple badalta nahi", ["s = {1, 2, 2}", "s.add(3)", "t = (1, 'a')", "id_, tag = t"],
      "Set tokri hai jisme duplicate nahi; tuple seal band dabba.",
      [(0, {"s": "{1, 2}"}, "Do 2 the, par set mein ek hi raha.", None), (1, {"s": "{1, 2, 3}"}, "add() se naya item.", None),
       (2, {"t": "(1, 'a')"}, "Tuple ek baar bana to badal nahi sakta.", None), (3, {"id_": "1", "tag": "'a'"}, "Unpacking: do naam ek line mein.", None)])

trace("loop", 7, "for loop: ek ek item", ["xs = ['a', 'b']", "for i, x in enumerate(xs):", "    print(i, x)"],
      "for ek conveyor belt hai: ek ek item aata hai.",
      [(0, {"xs": "['a', 'b']"}, "Ek list.", None), (1, {"i": "0", "x": "'a'"}, "Pehla round: i = 0, x = 'a'.", None),
       (2, None, "print chalta hai.", "0 a"), (1, {"i": "1", "x": "'b'"}, "Doosra round: i = 1, x = 'b'.", None),
       (2, None, "print dobara.", "1 b")], "Items khatam to loop khatam. range, enumerate, zip sab isi tarah.")

compare("main", 9, "__name__ == '__main__' ka matlab", "Seedha chalao", "Import karo",
        [("__name__", "'__main__'", "__name__", "'main' (file ka naam)", "Python har file ko ek naam deta hai: seedha chalao to '__main__'."),
         ("main() chalta hai", "script ki tarah", "main() nahi chalta", "sirf functions milte hain", "Isliye `if __name__ == '__main__':` ka guard."),
         ("python run.py", "pipeline shuru", "import run (test mein)", "kuch shuru nahi", "Test mein import karne par 7 saal ka data nahi kheencha jaata.")],
        "Ek hi file do tarah se chal sakti hai.", "Guard laga do: file script bhi hai aur library bhi.")

flow("path", 10, "Path se checkpoint file dekhna", [("Path('raw')", "folder ka object"), ("/ f'{year}.json'", "raasta jodo"), (".exists()", "file hai ya nahi"), (".read_text()", "hai to padho, skip fetch")],
     ["Path folder ko object banata hai.", "/ se raasta jodte hain: har OS par sahi separator.", "exists() batata hai ki checkpoint pehle se bani hai ya nahi.", "Hai to padho: API call nahi."],
     "pathlib: raaste ko ek object banao.", "Isi se resume hone wali pipeline banti hai.")

compare("json", 11, "JSON aur Python ke types", "JSON", "Python",
        [("{ }  (object)", "key: value", "dict", "{'a': 1}", "object dict ban jaata hai."), ("[ ]  (array)", "kayi items", "list", "[1, 2]", "array list ban jaata hai."),
         ("true / false", "chhote akshar", "True / False", "bade akshar", "Boolean ka naam alag likhte hain."), ("null", "kuch nahi", "None", "C# ka null", "null None ban jaata hai.")],
        "json.loads text ko Python ke objects mein badalta hai.", "Paise ke liye parse_float=Decimal do, warna bade decimals float ban jaate hain.")

flow("csv", 12, "CSV padhna: DictReader", [("sales.csv", "text file"), ("DictReader", "har row ek dict"), ("row['amount']", "'10.50' (string)"), ("Decimal(row['amount'])", "ab number")],
     ["Ek saadi table: har line ek row.", "DictReader har row ko {column: value} dict banata hai.", "Saari values string aati hain, chahe number hon.", "Decimal se asli number: paise float mein nahi."],
     "csv module commas aur quotes sambhalta hai.", "line.split(',') se ye nahi hota.")

compare("hints", 14, "Type hints: hint hain, rok nahi", "Python chalate waqt", "pyright / mypy",
        [("x: int = 'a'", "koi error nahi, chal gaya", "x: int = 'a'", "error: str, int nahi", "Hint sirf hint hai: chalate waqt Python check nahi karta."),
         ("find(id) -> int | None", "None bhi aa sakta hai", "x = find(7)\nx + 1", "error: None ho sakta hai", "Editor yaad dilata hai ki None check karna hai.")],
        "Type hints C# ke types jaise dikhte hain par alag kaam karte hain.", "Hints + pyright + tests: yahi tumhara compiler hai.")

compare("pyd", 15, "dataclass vs pydantic", "dataclass", "pydantic",
        [("Person('Asha', '30')", "age str hai, chal gaya", "Person(name='Asha', age='30')", "age = 30 (int mein badla)", "pydantic type badalta aur check karta hai."),
         ("Person('A', 'abc')", "chal gaya: galat data andar", "Person(name='A', age='abc')", "ValidationError", "Galat data seedha pakda gaya.")],
        "Dono form hain; pydantic bharte waqt jaanch bhi karta hai.", "API ka response pydantic mein daalo: galti turant pakdi jaati hai.")

flow("get", 18, "Pehli API call", [("httpx.get(url, timeout=30)", "request bhejo"), ("r.raise_for_status()", "4xx / 5xx par exception"), ("r.json()", "dict / list milti hai"), ("rows", "aage ka kaam")],
     ["Request jaati hai, timeout ke saath.", "Galat response ko data samajhne se bachao.", "Body ko Python object banao.", "Ab pandas ya loop se kaam."],
     "Chaar line mein ek API call.", "Timeout aur raise_for_status bhoolna sabse aam galti hai.")

compare("tmo", 19, "Timeout: atakne se bachav", "timeout nahi", "timeout=30", good=True,
        rows=[("server atak gaya", "script intezaar karti rahi", "server atak gaya", "30 second baad exception", "Bina timeout ke script hamesha ke liye atak sakti hai."),
              ("subah 9 baje", "report nahi bani", "subah 9 baje", "retry ke baad report ready", "Timeout pakadkar retry kar sakte ho.")],
        intro="Raat 2:30 ki job mein server atak gaya.", outro="Har call mein timeout: ek line, bahut bachav.")

compare("key", 20, "API key: code mein nahi, env mein", "Galat", "Sahi", good=True,
        rows=[("API_KEY = 'sk-123'", "key code mein likhi", "os.environ['API_KEY']", "code mein sirf naam", "Key ko code mein mat likho."),
              ("git push", "key leak ho gayi", "git push", "kuch leak nahi", "Env variable git mein nahi jaata."),
              ("leak ke baad", "key badalni padegi", "key kahan?", "server ka env / secrets", "Ek baar git mein gayi key hamesha leak maano.")],
        intro="Finance API ki key kahan rakhein?", outro=".env ko .gitignore mein, aur .env.example commit karo.")

compare("auth", 21, "Key kahan bhejein", "Header (behtar)", "Query (kamzor)",
        [("Authorization: Bearer <token>", "URL mein nahi dikhta", "?api_key=abc123", "URL logs mein dikhta hai", "Header mein jaati hai to logs aur history mein nahi dikhti."),
         ("X-API-Key: abc123", "docs dekho: kaun sa naam", "?key=abc123", "browser history mein", "Jab API sirf query de, tab hi.")],
        "Server ko batana 'main wahi hoon'.", "Key ek hi jagah (client ke headers) lagao, har call mein nahi.")

compare("sess", 22, "Client ek baar kholo", "har call par naya", "ek Client", good=True,
        rows=[("call 1", "connect + TLS handshake", "call 1", "connect + TLS handshake", "Pehli call dono mein barabar."),
              ("call 2", "dobara handshake", "call 2", "wahi connection", "Client wahi connection dobara use karta hai."),
              ("call 84", "84 baar handshake", "call 84", "wahi connection", "84 mahine ke data par kaafi time bachta hai.")],
        intro="7 saal = mahine ke hisaab se 84 calls.", outro="with httpx.Client() as c: ek baar kholo, sab calls usse.")

flow("offset", 23, "Offset pagination ka khatra", [("?offset=0", "items 1 se 100"), ("?offset=100", "items 101 se 200"), ("beech mein nayi row judi", "upar insert hui"), ("?offset=200", "ek row dobara aayi")],
     ["Pehla page.", "Doosra page.", "Ab data badal gaya: sab niche khisak gaye.", ""],
     "Offset: 'pehle 100 chhodo, agle 100 do'.", "Cursor mein ye nahi hota: wo ek nishaan par tikta hai.",
     fail=(3, "Item 200 do baar aaya. Offset par data badalne par rows chhoot ya dohra sakti hain."))

flow("rate", 25, "429: bahut tez, ruko", [("loop mein bahut calls", "server par dabaav"), ("429 Too Many Requests", "server: ruko"), ("Retry-After: 30", "kitna ruko batata hai"), ("30 second ruko", "phir call")],
     ["Tez loop.", "", "Header batata hai kitna ruko.", "Header ka wait mano, andaze ka nahi."],
     "Rate limit server ki seema hai.", "Pehle se calls ke beech 1 second ka gap rakho: 429 aaye hi nahi.",
     fail=(1, "429: server ne mana kiya. Isko error nahi, 'thoda ruko' samjho."))

flow("tenacity", 27, "tenacity: retry ka saancha", [("@retry(...)", "function par decorator"), ("call: 503", "fail hua"), ("wait_exponential", "1s, 2s, 4s..."), ("stop_after_attempt(5)", "paanch baar baad ruk jao")],
     ["Decorator laga do.", "Function fail hua.", "Har baar double wait.", "Aakhir mein exception upar jaati hai."],
     "Haath ke retry loop ki jagah chhota decorator.", "retry= se exception ka type tay karo: 401 par retry mat karo.")

flow("raw", 28, "Raw file: dobara chalao to skip", [("fetch 2015", "API call"), ("raw/2015.json", "pehle file likho"), ("dobara chalao", "file hai?"), ("skip", "API call nahi, quota bacha")],
     ["API se data.", "Kachcha jawab disk par.", "Job dobara chali.", "File maujood hai to API ko mat chhedo."],
     "Idempotent: do baar chalao, natija wahi.", "Aadhi file se bachne ke liye temp mein likho, phir rename.")

compare("chunk", 29, "Bada kaam chhote tukdon mein", "ek bada kaam", "chunk + checkpoint", good=True,
        rows=[("84 mahine ek saath", "toota to sab gaya", "84 chunk, har ek file", "toota to sirf ek", "Chhota chunk, chhota nuksaan."),
              ("kahan tak hua?", "pata nahi", "manifest.json", "jo ho chuka wo skip", "Ek manifest batata hai kya ho chuka.")],
        intro="7 saal ka data kheenchna hai.", outro="Chunk ka size: retry sasta ho, par calls ki ginti bhi na phoole.")

flow("fake", 30, "Nakli server se test", [("fake server", "503, 503, 200"), ("client", "retry karta hai"), ("assert", "result == 200 ka data"), ("PASSED", "bina internet aur key ke")],
     ["Server jaan boojhkar do baar fail hota hai.", "Client dobara koshish karta hai.", "Test natija jaanchta hai.", "Asli finance API ko tang kiye bina."],
     "Asli server par test mehnga aur dheema hai.", "Backoff ka sleep test mein 0 kar do.")

compare("pdvec", 31, "pandas: poore column par ek saath", "Python loop", "pandas column", good=True,
        rows=[("for r in rows: r['a'] - r['b']", "har row par overhead", "df['a'] - df['b']", "poore column par ek saath", "Vectorised: loop andar C mein chalta hai."),
              ("10 lakh rows", "bahut dheema", "10 lakh rows", "kayi guna tez", "Isliye 7 saal ka data DataFrame mein lete hain.")],
        intro="Ek DataFrame Excel sheet hai jise code se chalate ho.", outro="Kaam poore column par socho, ek row par nahi.")

flow("csvlook", 32, "Naya data aaye to pehle ye", [("read_csv('x.csv')", "file padho"), ("df.head()", "pehli rows dekho"), ("df.info()", "type, null, memory"), ("df.describe()", "min, max, mean")],
     ["File DataFrame mein.", "Dikhta kaisa hai?", "amount number hai ya text? kitne khaali?", "Ginti ka saar: kuch ajeeb to nahi?"],
     "Data par bharosa karne se pehle jaanch.", "ID '007' int banke 7 na ho jaaye: dtype= tay karo.")

flow("mask", 33, "Filter: mask se rows chunna", [("df['store'] == 'A'", "har row: True ya False"), ("mask", "[True, False, True ...]"), ("df[mask]", "sirf True wali rows"), ("& aur |", "shartein jodo, har ek bracket mein")],
     ["Ek shart poore column par.", "True/False ki list banti hai.", "Sirf True wali rows bachti hain.", "`and` / `or` yahan nahi chalte."],
     "Loop ki jagah shart ka column.", "df[(df.year == 2019) & (df.store == 'A')]")

compare("cat", 34, "category: naam ek baar, baaki ishaara", "object (text)", "category",
        [("'Pune' x 10 lakh", "har baar poora text", "'Pune' x 10 lakh", "ek baar + chhota ishaara", "Dohrate naam category mein jaate hain."),
         ("memory", "bahut", "memory", "kayi guna kam", "info(memory_usage='deep') se naapo.")],
        "Har column ka ek type hota hai.", "Store aur product ke naam category mein: 7 saal ka data laptop mein aa jaata hai.")

flow("nan", 35, "Khaali data ka plan", [("NaN", "khaali khaana"), ("isnull().sum()", "kitne khaali"), ("tay karo", "bharo, hatao ya rakho"), ("log likho", "kya kiya aur kyun")],
     ["Missing value NaN hoti hai.", "Pehle gino.", "Ye finance ka faisla hai, code ka nahi.", "Baad mein poochhe to jawab ho."],
     "Asli data mein khaane khaali hote hain.", "NaN == NaN False hota hai: isnull() use karo.")

compare("dates", 36, "Date text nahi, date banao", "text '03/04/2024'", "datetime", good=True,
        rows=[("'03/04/2024'", "3 April ya 4 March?", "pd.to_datetime(format=...)", "saaf date", "Format batao, warna dhokha."),
              ("'2024-04-03' sort", "string sort: gadbad", "dt.month, resample('MS')", "mahine ke total", "Asli date par mahina, hafta, saal nikalna aasan.")],
        intro="Date ko text rakhna sabse aam galti hai.", outro="df.set_index('date').resample('MS')['revenue'].sum()")

flow("pivot", 39, "pivot_table: ek nazar mein", [("long table", "store, year, revenue"), ("pivot_table(...)", "index, columns, values"), ("2D table", "store x saal"), ("fill_value=0", "khaali ko 0")],
     ["Har row ek (store, saal, revenue).", "Rows aur columns tay karo.", "Ek nazar mein tulna.", "Khaali jagah NaN hoti hai."],
     "Excel wali pivot table, code se.", "groupby ka hi roop hai jo natije ko 2D table banata hai.")

flow("chunks", 40, "Badi file: chunksize", [("badi CSV", "memory se badi"), ("chunksize=100_000", "ek ek tukda"), ("partial totals", "har tukde ka sum"), ("jodo", "final total")],
     ["Poori file ek saath nahi aati.", "Iterator har baar ek DataFrame deta hai.", "Tukde ka groupby karke chhota result rakho.", "Sab partial totals jodo."],
     "Thoda thoda padho, hisaab rakho.", "Sum aur count chalte hain; median seedha nahi.")

compare("parq", 41, "CSV vs Parquet", "CSV", "Parquet",
        [("text, type andaza", "'007' -> 7 ho sakta hai", "types file mein likhe", "andaza nahi", "Parquet mein type file ke andar hota hai."),
         ("poori file padho", "dheema", "sirf zaroori column", "tez aur chhota", "Column ke hisaab se compress.")],
        "Processed data ke liye parquet behtar.", "pyarrow ya fastparquet alag install karna padta hai.")

flow("profit", 43, "Profit aur margin", [("revenue", "1000"), ("- COGS", "700"), ("gross profit", "300"), ("margin %", "300 / 1000 = 30%")],
     ["Bikri.", "Laagat (maal ki kimat).", "Bikri minus laagat.", "Profit ko bikri se bhaag do."],
     "Kitne rupaye mein se kitna bacha.", "revenue 0 ho to bhaag ka dhyan.")

compare("yoy", 44, "Sahi cheez se tulna karo", "pichhla mahina", "pichhle saal ka wahi mahina", good=True,
        rows=[("Nov vs Oct", "Diwali ka dhokha", "Nov 2024 vs Nov 2023", "sahi tulna", "Tyohaar ke mahine ki tulna usi tyohaar se."),
              ("pct_change(1)", "galat sawal", "pct_change(12)", "sahi sawal", "Mahine ke data par 12 matlab pichhla saal.")],
        intro="YoY: pichhle saal se kitna badha ya ghata.", outro="Rolling average beech ke utaar-chadhaav ko halka karta hai.")

flow("rank", 45, "Sabse kamzor 5", [("group tay karo", "har store ya poora"), ("nsmallest(5, 'revenue')", "sabse kamzor 5"), ("rank()", "har ek ko number"), ("action", "maal hatao ya badlo")],
     ["Warna galat sawal ka jawab.", "Poora sort kiye bina.", "Barabar values ko ek number.", "Management ko seedha kaam ki list."],
     "Top aur bottom nikalna.", "Ranking se pehle group tay karo.")

flow("ctrl", 46, "Control total: pehle milao", [("API kehta hai", "15,342 rows"), ("hamare paas", "15,300 rows"), ("milao", "15,342 != 15,300"), ("RUKO", "report nahi banegi")],
     ["Doosre source ka total.", "Humne jitni kheenchi.", "", ""],
     "Data khinchne ke baad pehle gino.", "Galat data par chup rehna report se bhi bura hai.",
     fail=(2, "Match nahi hua. Yahin ruko: baad mein pata chalta to 7 saal ka report galat hota."))

compare("log", 47, "print vs logging", "print", "logging",
        [("print('done')", "kab? kitna zaroori?", "log.info('done')", "time + level + naam", "Har sandesh ko level aur time milta hai."),
         ("file mein?", "khud karo", "handler", "console + file", "Handler tay karta hai sandesh kahan jaye."),
         ("band karna", "code badlo", "level = WARNING", "ek line", "Level se shor kam karo.")],
        "Raat ki job toote to subah log hi sahara hai.", "log.exception() traceback bhi likhta hai.")

compare("slog", 48, "Text log vs JSON log", "text log", "JSON log",
        [("year 2017 retry 3", "dhoondhna mushkil", "{'year': 2017, 'retries': 3}", "filter aur count aasan", "Ek line, ek event, tay khaane."),
         ("grep", "sirf shabd", "query", "'2017 ke retries'", "Bina 10,000 line padhe jawab.")],
        "Log ko pehle se tay khaanon mein likho.", "Secrets (API key) kabhi log mein nahi.")

flow("timing", 49, "Naapo, andaaza mat lagao", [("t = perf_counter()", "ghadi chalu"), ("kaam", "fetch / process"), ("perf_counter() - t", "kitna time"), ("log", "'2017: 3.2s'")],
     ["Sabse bharosemand ghadi.", "Jo naapna hai wo chalao.", "Fark = lagne wala time.", "Decorator se har function ka time."],
     "Dheema kaun sa hissa hai?", "Aksar dheema hissa network ka intezaar hota hai.")

flow("sqlite", 50, "sqlite3: ek file mein database", [("connect('x.db')", "file khulti hai"), ("execute('... ?', (x,))", "parameter se, jodkar nahi"), ("commit()", "tabhi save hota hai"), ("fetchall()", "rows wapas")],
     ["Koi server nahi chahiye.", "String jodne se SQL injection.", "commit ke bina badlav udte hain.", "Natija list of tuples."],
     "Chhote kaam aur tests ke liye poori database.", "Ek waqt mein ek hi writer.")
