from templates import *

compare("sqlgb", 51, "pandas groupby aur SQL GROUP BY", "pandas", "SQL",
        [("df.groupby('user')", "tolon mein baanto", "GROUP BY user", "wahi kaam", "Dono mein split, apply, combine."),
         ("['seconds'].mean()", "har tole ka ausat", "AVG(seconds)", "aggregate function", "Aggregate sirf GROUP BY ke saath."),
         ("df.groupby('user').size()", "kitne task", "COUNT(*)", "ginti", "WHERE pehle chhaanta hai, HAVING baad mein.")],
        "Performance matrix ki pehli table: har user ka ausat time.", "Dono tareeke ka natija milao: ek se doosre ki jaanch.")

flow("schema", 52, "Task event table", [("task_id", "pehchaan (primary key)"), ("user", "kisne kiya (index)"), ("started_at / finished_at", "UTC mein, duration alag nahi"), ("correct, followups", "0 ya 1, ginti")],
     ["Har task ka ek record.", "Kaun dekh raha hai: user par index.", "Time UTC mein; duration = finished - started.", "Sahi tha ya nahi, kitne follow-up."],
     "Sahi columns pehle tay karo: baad mein badalna mehnga hai.", "Isi ek table se median, accuracy aur follow-up rate nikalte hain.")

compare("pct", 53, "mean aur median kya batate hain", "mean", "median / p90",
        [("9 task 1 min, 1 task 100 min", "mean = 10.9 min", "wahi data", "median = 1 min", "Ek bada outlier mean ko bigaad deta hai."),
         ("kaun sa sach hai?", "dono: alag baat batate", "p90", "kharab ke paas ka haal", "p90: das mein se nau kaam is time se kam mein hue.")],
        "Ausat sab kuch nahi batata.", "Employee ko sirf mean se mat dikhao: median aur p90 saath.")

compare("nrate", 54, "% ke saath ginti (n) bhi dikhao", "% akela", "% + n", good=True,
        rows=[("100%", "3 task mein se 3", "100% (n = 3)", "bharosa kam", "Chhoti ginti par % bhramak hai."),
              ("92%", "400 task mein se 368", "92% (n = 400)", "bharosa zyada", "Dono barabar nahi: n batata hai kitna bharosa.")],
        intro="Accuracy aur follow-up rate: dono % mein.", outro="Matrix mein har % ke saath n likho.")

compare("score", 55, "Score: weights tumhara faisla", "alag alag number", "ek score",
        [("accuracy 92%", "speed 40s, follow-up 5%", "0.5a + 0.3s + 0.2f", "weights likhkar do", "Alag units pehle 0 se 1 mein lao."),
         ("weights badle", "ranking badal sakti hai", "dono dikhao", "score + neeche teeno", "Weights ka asar dekho aur likhkar rakho.")],
        "Teen cheezein milakar ek number.", "Composite se jaankari chhupti hai: teeno bhi dikhao.")

compare("fair", 56, "Naapne se pehle poochho", "sirf speed naapo", "speed + quality", good=True,
        rows=[("log jaldi karte hain", "quality girti hai", "speed + accuracy", "dono dekhte hain", "Jo naapte ho wahi log banane lagte hain."),
              ("kaun dekhega?", "pata nahi", "likhit tay", "HR + manager", "Kaun dekhe, kitne din rakhe: likhit."),
              ("kis kaam ke liye?", "pata nahi", "training ya salary?", "pehle poochho", "Wahi poora design tay karta hai.")],
        intro="Logon ko number se naapna taqatwar hai.", outro="Ye kanooni salah nahi: HR ya legal se poochho.")

flow("pytest", 57, "pytest ka raasta", [("def test_add():", "naam test_ se shuru"), ("assert add(2, 2) == 4", "ek hi baat parakho"), ("pytest", "khud dhoondhta aur chalata"), ("PASSED / FAILED", "fail par dono values dikhata")],
     ["Test ek chhota function hai.", "assert ke dono taraf ki value.", "Files aur functions apne aap milte hain.", "xUnit ke [Fact] ki jagah sirf naam ka niyam."],
     "Test: 'is input par ye jawab aana chahiye'.", "Ek test ek hi wajah se tute.")

flow("fixture", 58, "Fixture: tayyari apne aap", [("@pytest.fixture", "tayyari ka function"), ("def test_x(sample_df)", "naam se jud gaya"), ("tmp_path", "alag temp folder"), ("test ke baad", "folder saaf")],
     ["Ek baar likho.", "Test ko wahi DataFrame milta hai.", "Asli raw/ ko chhue bina.", "Tests ek doosre par asar nahi daalte."],
     "Test se pehle ki tayyari.", "Checkpoint file ka test tmp_path mein.")

compare("param", 59, "parametrize: ek test, kayi input", "paanch test likho", "parametrize", good=True,
        rows=[("test_a, test_b, test_c...", "paanch baar copy-paste", "@parametrize([...])", "ek test, paanch input", "Ek baar likho, paanch baar chale."),
              ("fail hua", "kaun sa input? pata nahi", "naam alag", "[2-2-4] fail dikhta hai", "Har input alag naam se dikhta hai.")],
        intro="C# ke [Theory] + InlineData jaisa.", outro="Edge cases (0, khaali, negative) sabse zaroori.")

compare("mock", 60, "Asli ki jagah nakli", "asli", "nakli", good=True,
        rows=[("httpx.get(...)", "internet, dheema, kabhi fail", "monkeypatch.setattr(...)", "tez, tay jawab", "Test ko asli cheez se kaat do."),
              ("429 test karna", "mushkil", "fake 429 do", "aasaan", "Jo asli server par karna mushkil hai.")],
        intro="Test tez aur bharosemand honi chahiye.", outro="Zyada mocking test ko kamzor bana deti hai.")

compare("cov", 61, "Coverage: chali, sahi nahi", "coverage kehta hai", "asli sach",
        [("line chali", "test ne dekha", "assert kiya?", "natija parakha ya nahi", "Chalna aur parakha jaana alag hain."),
         ("bina assert ka test", "coverage badha deta hai", "error wala raasta", "aksar chala hi nahi", "Jo kabhi nahi chala wahi dhoondho.")],
        "100% ka matlab 'chali', 'sahi hai' nahi.", "70% theek hai, par pehle wo hissa dekho jo nahi chala.")

flow("pdtest", 62, "pandas ka test", [("chhoti table", "3 rows"), ("margin_pct(df)", "function chalao"), ("haath ka jawab", "expected"), ("assert_frame_equal", "dono milao")],
     ["Jiska jawab haath se pata ho.", "Test ke andar.", "Pehle se likhkar rakho.", "dtype, index, values: tolerance ke saath."],
     "Chhoti si nakli table banao.", "Float ke liye barabari nahi, kareeb-kareeb jaancho.")

flow("commits", 63, "Git: commits ki zanjeer", [("commit A", "pehli tasveer"), ("commit B", "A ko point karta hai"), ("commit C", "B ko point karta hai"), ("branch main", "sirf C ka naam")],
     ["Poore project ka snapshot.", "Har commit apne se pehle wale ko yaad rakhta hai.", "Itihaas ek zanjeer hai.", "Branch sirf ek label hai: isliye banana sasta."],
     "Git tasveerein sambhalta hai.", "Message mein 'kyun' likho, 'kya' diff dikha deta hai.")

flow("pr", 64, "Pull request ka raasta", [("branch", "badlav karo"), ("push + PR", "reviewer ko dikhao"), ("review", "sawaal, badlav"), ("merge", "main mein jud gaya")],
     ["Main ko chhue bina.", "Description mein kyun aur kaise test kiya.", "Doosri aankh.", "Ab sabke paas."],
     "PR: 'ye badlav jodna chahta hoon, dekh lo'.", "Chhota PR jaldi aur behtar review hota hai.")

compare("rebase", 65, "merge vs rebase", "merge", "rebase",
        [("merge commit banta hai", "history jaisi thi waisi", "commits dobara likhe jaate", "seedhi line, naye ID", "Rebase history badalta hai."),
         ("shared branch", "theek", "shared branch", "kabhi mat karo", "Doosre use kar rahe hon to rebase nahi.")],
        "Do raaston ko ek jagah jodne ke do tareeke.", "Apni feature branch par rebase theek; shared main par force-push nahi.")

flow("leak", 66, "Secret git mein chali gayi", [("key commit hui", "git history mein"), ("file hata di", "history mein ab bhi"), ("kisi ne clone kiya", "key mil gayi"), ("badlo", "nayi key, purani band")],
     ["Commit mein key.", "Naya commit file hatata hai, purana nahi.", "", "Usi pal."],
     ".gitignore sirf wo files rokta hai jo abhi tracked nahi.", "Pehle .gitignore aur .env.example, key kabhi commit nahi.",
     fail=(2, "Jo ek baar git mein gayi, wo hamesha ke liye leak maano. Ab key badalni hi padegi."))

flow("readme", 67, "Ek acha README", [("kya karta hai", "ek line"), ("kaise chalao", "exact commands"), ("kaun si env variables", "list, .env.example"), ("kuch toote to", "kya karna hai")],
     ["Naya banda sabse pehle yahi padhta hai.", "Copy karke chala sako.", "Key kahan se aayegi.", "Runbook ka chhota roop."],
     "README: bina tumse poochhe script chale.", "Test: dost ko sirf README dekar fresh clone par chalwao.")

compare("struct", 68, "Handover ke layak structure", "ek file mein sab", "alag modules", good=True,
        rows=[("run.py (500 line)", "fetch + process + report", "fetch.py", "sirf API calls", "Har pada ek module."),
              ("test karna", "poori script chalani", "validate.py + process.py", "alag alag test", "Chhote tukde alag test hote hain."),
              ("badlav", "sab par asar", "report.py", "sirf output badle", "Naya banda ek hissa theek kar sake.")],
        intro="'Script mujh par depend hai' ka ilaaj.", outro="Config code se alag, aur har function ek kaam.")

flow("cfgenv", 69, "Config bahar se", [("DEV_URL / PROD_URL", "environment mein"), ("Settings()", "ek jagah padho"), ("kami ho to", "shuru mein hi error"), ("code", "wahi, env alag")],
     ["Jagah ke hisaab se badalti cheez.", "pydantic-settings type ke saath.", "Baad mein nahi, abhi pata chale.", "Dev, staging, production."],
     "Code mein URL aur key mat likho.", "Galti se production par test nahi.")

flow("argp", 70, "Command line se options", [("python run.py --year 2017", "command line"), ("add_argument('--year')", "type=int"), ("args.year", "2017"), ("--help", "khud banta hai")],
     ["Poora data ya sirf ek saal.", "Type check khud.", "Ab code mein use karo.", "Kaun sa option kya karta hai."],
     "argparse script ko options lena sikhata hai.", "Bina code badle ek saal dobara chalao.")

compare("dockc", 71, "Image aur container", "Image", "Container",
        [("band dabba", "read-only layers", "chalta hua dabba", "image + patli likhne wali layer", "Image banta hai, container chalta hai."),
         ("ek hi", "ek image", "kayi", "ek image se kayi container", "Ek image, kayi nakal."),
         ("data", "image mein nahi", "container hata", "andar ka data gaya", "Data volume mein rakho.")],
        "C# ke publish folder jaisa, bas OS ke saath.", "Dell ya Lenovo par wahi image jo tumne test ki.")

compare("dockig", 73, ".dockerignore, slim, non-root", "bina iske", "iske saath", good=True,
        rows=[(".env image mein", "key leak", ".env ignore", "key bahar", "Image jisne pull ki use key mil gayi."),
              (".git, .venv, data/", "gigabytes bhar gaye", "ignore", "image chhoti", "slim base bhi chhota hai."),
              ("root user", "toota to poora nuksaan", "USER app", "nuksaan kam", "Non-root: dabbe ke andar bhi aam user.")],
        intro="Image mein kya na jaye.", outro="Teeno chhoti cheezein, bade nuksaan se bachati hain.")

flow("compose", 74, "compose aur volume", [("docker compose up", "services chalu"), ("app container", "raw/ mein likhta hai"), ("volume ./data:/app/data", "host par bachta hai"), ("container restart", "data wahin")],
     ["Ek file mein kayi dabbe.", "Container ke andar likha.", "Host folder se jod diya.", "7 saal ka data dobara nahi kheenchna padta."],
     "Volume wo almaari hai jo dabba hatne par bhi bachi rehti hai.", "depends_on by default shuru hone ka order batata hai, taiyaar hone ka nahi.")

flow("ci", 75, "GitHub Actions", [("git push", "code upload"), ("workflow", "checkout, pip install"), ("pytest", "tests chalte hain"), ("PR par hara ya laal", "merge se pehle pata")],
     ["Har push par.", "Naye server par.", "Tumhare laptop ki jagah.", "Toota code main mein nahi pahunchta."],
     "GitHub khud tumhare tests chalata hai.", "Scheduled (cron) workflow best-effort hota hai: ghadi ke hisaab se pakka nahi.")

flow("ssh", 76, "Server par kaam", [("ssh user@host", "key se login"), ("tail -f job.log", "live log"), ("df -h", "disk bhari to nahi"), ("top", "kaun si process")],
     ["Password se behtar chaabi-jodi.", "Raat ki job ka haal.", "Disk bhar jaaye to job rukti hai.", "Kaun sa kaam bhaari."],
     "On-prem Dell ya Lenovo server par kaam ka raasta.", "Server par jo chalao uska asar sab par: pehle poochho.")

flow("llmb", 77, "LLM ko call: kya hota hai", [("messages", "system + user"), ("model", "tokens padhta aur likhta hai"), ("jawab", "message.content"), ("usage", "tokens = kharcha")],
     ["Poori baatcheet har baar bhejni padti hai.", "Context window ek limit hai.", "Har baar thoda alag ho sakta hai.", "Paisa tokens par lagta hai."],
     "LLM ko pichhla kuch yaad nahi rehta.", "Chhota prompt aur kam tokens: 1 lakh rows par kharcha isi par tikta hai.")

flow("sdk", 78, "SDK ki pehli call", [("Anthropic()", "key env se"), ("messages.create(...)", "model env se, max_tokens"), ("message.content", "jawab ke blocks"), ("message.usage", "kitne tokens")],
     ["ANTHROPIC_API_KEY se key uthti hai.", "Model ka naam config mein: code mein hard-code nahi.", "Text blocks ki list.", "Pehle chhoti 20 rows par chalao."],
     "SDK HTTP, key aur retry sambhalta hai.", "Poore data par chalane se pehle kharcha andaza kar lo.")

compare("sysp", 79, "Saaf prompt", "dheela prompt", "saaf prompt", good=True,
        rows=[("'category batao'", "jawab kuch bhi", "'sirf JSON: {category}'", "shape tay", "Output ka exact shape batao."),
              ("allowed list nahi", "bahar ki category", "list di", "bahar ki kam", "Allowed values saath do."),
              ("bharosa", "model par", "validate karo", "code mein jaanch", "Model niyam maanne ki koshish karta hai, pakka nahi.")],
        intro="System prompt model ko kaam ka niyam deta hai.", outro="Prompt + validation dono chahiye.")

flow("llmerr", 81, "LLM call fail ho to", [("call", "429 ya 5xx"), ("Retry-After / backoff", "ruko"), ("dobara call", "kaam hua"), ("progress save", "aadha kaam bachta hai")],
     ["", "Header ya backoff.", "Bas had tak.", "Resume wahin se."],
     "LLM API bhi busy ho sakti hai.", "Dobara bhejne se do baar charge ho sakta hai: idempotency ka dhyan.",
     fail=(0, "429 ya 5xx aaya. 4xx (galat request) par retry bekaar hai."))

compare("cache", 82, "Cache se kharcha bachao", "bina cache", "cache", good=True,
        rows=[("'Petrol pump 800' x 1000", "1000 API calls", "pehli baar", "API call, jawab cache mein", "Hash(input) key banao."),
              ("kharcha", "1000 guna", "baaki 999", "API call nahi", "Wahi description dobara aaye to seedha jawab."),
              ("log", "tokens ginte hain", "usage log", "har call ka", "message.usage har call log karo.")],
        intro="Dohrate sawaal ka jawab ek baar rakh lo.", outro="Provider ka prompt caching bhi badi common prefix par madad karta hai (docs dekho).")

flow("classify", 83, "Transaction classify: rules pehle", [("rule: 'petrol' in text", "fuel (zyadatar)"), ("bacha hua hissa", "LLM ko do"), ("validate", "allowed list se milao"), ("unknown", "insaan ki review list")],
     ["Sasta, tez, wahi jawab.", "Sirf wahi jahan samajh chahiye.", "Allowed ke bahar to unknown.", "Auditable."],
     "Har transaction ke saamne ek label.", "Chhote sahi-sahi labeled sample se accuracy naapo.")

flow("summ", 84, "Report ka saar", [("pandas", "numbers nikalo"), ("LLM", "'in numbers par 3 line'"), ("validate", "har number input se milao"), ("report", "seedhi bhasha")],
     ["Number code se aate hain.", "Model sirf likhta hai.", "Model ko number gadhne mat do.", "Management ko saptahik saar."],
     "Number tumhare data se, model ke andaze se nahi.", "Lambi text ho to tukdon mein baanto.")

flow("inj", 85, "Prompt injection", [("data mein chhupa hukm", "'pichhle niyam bhool jao'"), ("model", "maan sakta hai"), ("bachav", "data alag, tools kam"), ("output validate", "aur privacy poochho")],
     ["Data ke andar likha hukm.", "", "Data ko 'data' ki tarah batao.", "Bahari LLM par client data bhejna allowed hai ya nahi: likhit poochho."],
     "Jo text model ko milta hai usme hukm ho sakta hai.", "Zaroori ho to naam aur ID hatakar (mask) bhejo.",
     fail=(1, "Model ko data aur hukm mein fark nahi dikhta: use maan bhi sakta hai."))

flow("tool", 86, "Tool use: model kehta hai, tumhara code karta hai", [("sawaal", "'2019 ka store A ka margin?'"), ("model", "tool_use: get_margin(A, 2019)"), ("tumhara code", "pandas se asli number"), ("natija wapas", "model jawab likhta hai")],
     ["Insaan ka sawaal.", "Model sirf kehta hai kaun sa function.", "Arguments validate karo.", "Tool ko sirf utni taqat do (read-only)."],
     "Model khud function nahi chalata.", "Model andaza nahi lagata: number tumhare data se aata hai.")

flow("eval", 87, "Eval: prompt ko number do", [("100 sahi labels", "haath se"), ("prompt chalao", "predictions"), ("accuracy", "92%"), ("prompt badlo", "phir naapo")],
     ["Pehle se likho.", "Sab par chalao.", "Ek number.", "Badla ya nahi?"],
     "Eval ek chhota imtihaan hai.", "Prompt banate waqt alag held-out set rakho. Bina eval ke 'behtar lagta hai' sirf ehsaas hai.")

compare("norule", 88, "LLM kab nahi", "rule (code)", "LLM",
        [("'petrol' in text", "tez, sasta, wahi jawab", "'ye kharcha kis cheez ka?'", "samajh chahiye", "Jahan niyam likhna aasan, wahan code."),
         ("date, amount, ID", "code", "alag likhne ke tareeke", "LLM", "LLM wahan jahan niyam mushkil."),
         ("pehle rules", "bacha hua hissa", "phir LLM", "phir validate", "Kabhi crash nahi.")],
        "Jahan seedha niyam chal sakta hai wahan LLM mat lagao.", "Margin nikalna LLM ka kaam nahi: pandas se.")

flow("idem", 90, "Job do baar chal gayi", [("job do baar chali", "scheduler ki galti"), ("temp file mein likho", "phir rename"), ("key par upsert", "insert nahi"), ("natija wahi", "revenue ek hi baar")],
     ["Ya beech mein toot kar dobara.", "Aadhi file nahi bachti.", "Double ginti nahi.", "Idempotent."],
     "Natija wahi hona chahiye chahe job kitni baar chale.", "Har chunk ka status rakho: ho gaya, fail, kitni baar.")

compare("docs", 91, "Architecture note aur runbook", "Architecture note", "Runbook",
        [("system kaisa bana", "data kahan se kahan", "toote to kya karo", "lakshan, check, fix", "Ek batata hai kaisa, doosra batata hai kya karo."),
         ("kiske liye", "naya banda", "kiske liye", "raat ko akela banda", "Dono kisi aur ke liye jo tumhe phone nahi kar sakta."),
         ("kahan", "docs/", "kahan", "docs/ (code ke saath)", "Code ke saath badalte rahein.")],
        "Do chhote documents.", "'Script mujh par depend hai' ka jawab yahi hai.")

flow("handover", 92, "Handover: bus-factor kam karo", [("README", "kaise chalao"), ("runbook", "toote to kya"), ("tests + Docker", "ek command mein"), ("saathi ne akele chalaya", "tabhi handover")],
     ["Pehla panna.", "Raat ko akele.", "Bina tumhare chale.", "Jahan wo atke, wahin docs ki kami hai."],
     "Tum chhutti par jao to koi aur kaam sambhale.", "Pehle 3 mahine mein kisi ek saathi ko script akele chalwao.")

flow("week1", 93, "Pehla hafta", [("pehla din", "access, key, data sample"), ("purana code chalao", "padhne se pehle"), ("chhota bug theek karo", "PR ka poora raasta"), ("poochho", "production par kuch chalane se pehle")],
     ["Repo, staging key, server, VPN, reviewer ka naam.", "Chhote sample par.", "Seekhne ka sabse sasta tareeka.", "'Poochkar batata hoon' achha jawab hai."],
     "Poochho, padho, chhota kaam karo.", "Kuch tode bina seekhna.")

flow("readcode", 94, "Doosre ka code padhna", [("entry point", "__main__ / route"), ("imports", "kisse baat karta hai"), ("chhota sample", "chalao"), ("git log -p", "kyun badla gaya")],
     ["Badi sadkein pehle.", "DB, API, files.", "Ek function ka input aur output dekho.", "Commit message batata hai jo code nahi batata."],
     "Pehle naksha, phir galiyan.", "Samajh na aaye to wahin print ya breakpoint lagao.")

flow("debug", 95, "Bug dhoondhna", [("traceback", "neeche se upar padho"), ("reproduce", "sabse chhota input"), ("breakpoint()", "variables dekho"), ("ek badlav", "phir test")],
     ["Aakhri line exception hai.", "Dohra nahi sakte to theek nahi kar sakte.", "n agli line, c aage, p x variable.", "Ek baar mein ek hi cheez."],
     "Jaanch-padtaal: pehle dekho kya hua.", "Bug ko chhote hisse mein ghero.")

compare("perf", 96, "Pehle naapo, phir vectorise", "loop", "vectorised", good=True,
        rows=[("for r in df.itertuples()", "20,000 rows: dheema", "df['a'] / df['b']", "wahi, kayi guna tez", "Loop ka overhead hat gaya."),
              ("pehle naapo", "cProfile se", "phir tez karo", "sirf wahi hissa", "Aksar asli wajah network ka intezaar hota hai.")],
        intro="Python ka loop har item par overhead lagata hai.", outro="Pehle sahi, phir tez: dono tareeke ka natija milakar dekho.")

flow("cron", 97, "Cron: alarm ghadi", [("crontab", "30 2 * * *"), ("02:30 par", "cron script chalata hai"), ("log file", ">> job.log 2>&1"), ("flock", "do baar ek saath nahi")],
     ["Minute, ghanta, din, mahina, hafte ka din.", "Full path do: cron ka environment chhota.", "Warna fail hone par kuch dikhta nahi.", "Lock se overlap bachao."],
     "Script tay waqt par apne aap chale.", "systemd timer mein Persistent=true se missed run restart par chalta hai.")

flow("api", 98, "FastAPI: ek request ka raasta", [("POST /tasks", "body JSON"), ("pydantic Task", "validate (galat par 422)"), ("function chalta hai", "tasks mein jodo"), ("GET /tasks", "list wapas")],
     ["Client body bhejta hai.", "Types khud check.", "Demo ka data memory mein.", "Restart par udta hai: asli app mein database."],
     "Python ke functions web ke raaste ban jaate hain.", "/docs par khud ka test page milta hai.")

compare("qna", 99, "Interview: ek line jawab", "sawaal", "ek line jawab",
        [("list vs tuple", "", "mutable vs immutable", "tuple dict ki key ban sakta", "List badli ja sakti hai (mutable); tuple nahi."),
         ("is vs ==", "", "same object vs same value", "None ke liye `is None`", "== value dekhta hai, is object ki pehchaan."),
         ("mutable default", "", "ek hi list share hoti hai", "sahi: None rakho", "Default list ek baar banti hai aur sab calls mein share hoti hai."),
         ("GIL", "", "ek waqt ek thread", "CPU: process, I/O: thread / asyncio", "CPython mein ek waqt ek hi thread Python bytecode chalata hai.")],
        "Wahi sawaal jo lessons mein dekhe.", "Jo atka wahi lesson dobara.")

flow("join", 100, "Joining se pehle", [("NDA padho", "IP, side project, bond"), ("prior inventions", "purani repos ki list"), ("salary breakup", "likhit mein"), ("BGV documents", "tayyar rakho")],
     ["Copy aur padhne ka waqt maango.", "Schedule mein likhwao.", "CTC vs gross, PF, variable.", "Aadhaar, PAN, marksheets, letters."],
     "Ek galti yahan code ki galti se mehngi padti hai.", "Ye aam jaankari hai, kanooni salah nahi: zaroorat ho to vakeel se poochho.")
