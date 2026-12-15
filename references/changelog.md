# 版本記錄

## 未發行

- 新增獨立子命令 `scan`：`trace.mjs scan --root <repo> --out <結果.json>` 唯讀、不用模型，輸出 trace-scan/1（寫死值的數字、網址、路徑、人話、陣列、具名常數，附脈絡與 `MVP-FIXED` 標記）。只報事實；沿用語法樹載入器，沒有就退回文字比對並寫入 limits。格式見 [scan](scan.md)。
- 接入卡可填有來源的領域規則與相容性釘選，以及結構化路由和排除條件。新增欄位會顯示在鏈卡和 HTML，可用 `trace.mjs export-integrate` 匯出交接 JSON。格式見 [接入分診](integrate.md#領域知識轉接釘選與路由)。

## 1.38.0-rc.5 (2026-11-21，測試中)：未知類別填錯當場說

- `fill --unknown` 第 2 欄類別不在固定清單（沒去跑、由模型決定、單次異常、資料沒了、要負責人判斷、範圍或授權外，或對應英文代碼）就當場拒收並列出可用類別，不再等到產鏈卡才發現。status 的「類別無效」也列出可用類別與 `fix --class` 改法。起因：Wayloom 穩定度卡填了 runtime、record，到最後一步才發現。
- 修正：SKILL.md 版本號跟上 rc.5；rc.3 的試跑授權端到端自測改成明確回答「不跑」（rc.4 把「能不能實際跑」預設改成「只開本機」後，原本靠預設的那一案會失敗）。

## 1.38.0-rc.4 (2026-11-20，測試中)：結論誠實、agent 自答、Windows 能試跑

- route：問句點名的功能有程式、但從入口追不到時記成未知（not-reached），不再寫「這條路沒有寫檔的站、未知 0 項」。起因：astryx CLI 的 component 指令在登錄表後面，路線停在版本檢查卻給出乾淨結論。路線上沒讀輸入檔時，用法不再寫 `<檔案>`。自我測試 G440。
- 開卡前檢查：讀檔、寫檔（限指定資料夾）、跑其他程式、隔離試跑（預設只開本機）、掃描工具與排除範圍由 agent 依預設答（`answer --agent-defaults`）；只有連外網、花錢、真帳號、機密、讓模型下系統指令才問負責人，沒有這些需要時印「不用問負責人」。
- Windows 試跑經 WSL：`unshare -rnm`、只掛暫存副本、藏起 /mnt；只做命令列試跑，會開連線埠與介面試跑仍要 Linux。程式在 WSL 裡沒有時回報「試跑沒跑成」，不再把結束碼 127 當成工具行為。node_modules 在 Windows 用 junction。自我測試 G450（只在 Windows 跑）；用途路線的 Linux 試跑組在 Windows 上整組略過。

## 1.38.0-rc.3 (2026-11-20，測試中)：試跑先問准、沒隔離就不跑

- 試跑授權擋在最前面：`--trial` 先讀 `--preflight` 答覆，負責人在「能不能實際跑」選「網路全關」或「只開本機」才跑。沒答覆、選不跑、還沒回答、題目對不上、選容器時，命令列試跑、`--help` 推論、dev 伺服器、無頭瀏覽器一個都不啟動，路線檔與報告寫「試跑沒跑：原因」。會開連線埠的路線和介面試跑要「只開本機」。
- 建不出網路隔離（`unshare -rn`）就不跑（fail closed）：命令列試跑、`--help` 推論、本機服務試讀、介面試跑都回報「不能建立網路隔離」並略過，拿掉原本沒隔離照跑的退路。
- 自我測試：授權矩陣；用假的 `unshare`／`python3` 記下每次啟動，證明沒准時什麼都沒啟動、沒有暫存副本；隔離不可用時命令列與介面試跑都不啟動（啟動計數不變）。
- Windows：沒有網路隔離時，--help 推論不再先複製 repo；原本建 node_modules 連結遇 EPERM 會讓整條路線建不出來，並留下暫存副本。副本建失敗也會清掉暫存。
- 自我測試：用途路線各組在沒有 unshare 的機器上整組略過並寫明原因（原本裝了語法樹的 Windows 會失敗）。
- SKILL.md 回到短入口，完整用法搬到 references/route.md；拿掉私人原文片段檔。

## 1.38.0-rc.2 (2026-11-20，測試中)：用途路線（語法樹）

- 能力邊界：SKILL.md 新增「能力邊界」（看得到／看不到）。報告在函式判斷、match／switch／case、三元運算、條件旗標對不回的寫檔站標「這裡看不到，不保證」；有外部套件或動態呼叫沒追進去時，不再寫「這條路不寫檔」，改寫「沒看到寫檔，但有 N 處 … 沒追進去，不保證」。拿回一句分清預設跑法與另外加旗標的試跑。自測 +1。

## 1.38.0-rc.1 (2026-11-20)：用途路線（語法樹）

- 新增 `trace.mjs route`：從一句用途開始，自動找入口（package.json bin／exports／main、README 用法），沿語法樹追「使用說明 → 入口 → 讀取輸入 → 轉換 → 輸出 → 錯誤」，每站附檔案:行與該行雜湊；報告第一段是「怎麼接」（入口、給它、拿回、會碰、成功失敗怎麼認、已核對／待確認）。
- `--trial`：複製 repo 到暫存資料夾，用 `unshare -rn` 關網路，以假檔跑正常、重跑、格式錯、檔案不存在四種情況，記結束碼、標準輸出是否為 JSON、有沒有改檔；結果自動寫進「怎麼接」。
- 新增 `trace.mjs wired`（功能接好沒：A → … → B，原碼接線完整／沒接上；有測試走到會註明）與 `route-report --answer`（agent 讀碼後改寫答案）。
- 新增 `scripts/ast-graph.mjs`：tree-sitter（web-tree-sitter，選配）解析 JS/TS，建呼叫圖：函式、類別與 ES5 prototype 方法、跨檔 import／require／re-export／`export *`、workspace 套件、別名（`const _fetch = fetch`、解構改名、多次指派）、詞法作用域（參數與區域變數會遮蔽全域）、每個命中都記行號。串流 `_transform`、`then` 與依方法名對到的呼叫標成推論。
- 開卡前檢查改用語法樹偵測執行程式、連網、開連線埠、付費、真帳號、模型工具；只有入口走得到的才問，走不到的列為「repo 有但入口走不到」。沒裝語法樹時退回原本的文字比對並標明。
- 試用：csvtojson（CSV → JSON）、axios、simple-git。舊的漏抓與誤報：`_fetch(` 別名、每檔只記第一筆、`正則.exec(` 誤報、型別宣告誤報都已由語法樹解決。
- 既有自測新增七例（G380）。
- Python（選配 tree-sitter-python，沒裝時 .py 退回文字比對）：`import x`／`from x import y as z`／相對 import／套件 `__init__.py` 轉出口與子模組、`[project.scripts]`／`[tool.poetry.scripts]`／setup.cfg／setup.py console_scripts、`__main__.py`（`python -m`）；`if __name__ == '__main__'` 區塊只在直接執行時算。能力：subprocess／os.system 類、requests／httpx／urllib／socket／aiohttp 等、`open()` 依模式分讀寫、pathlib／shutil／os 寫檔、`print(file=sys.stderr)`、`os.environ`／`getenv`（記變數名）、`sys.exit`／`raise SystemExit`、eval／exec。類別呼叫即建立（`__init__`），`self.x =` 欄位、參數遮蔽同名模組。
- 動態載入：`import_module(f'{prefix}{name}')` 會解出前綴（含 `prefix = 'a.' if … else 'b.'`），用途路線依問句挑模組（csv → parsers/csv.py），`wired` 依目標挑，開卡前檢查把前綴下的模組都算走得到；前綴對不到 repo 的標成「會載入 repo 以外的程式碼」。
- 條件更準：能力本身在 `if` 裡標「有條件」；只在 `當 …` 分支才會跑的危險動作，「怎麼接」寫「只在特定情況（檔:行 只在「當 …」時）」，不再一律寫成「這條路會」。呼叫處的條件另列在「有條件才會走的動作」。
- 試跑：`--run "… < {input}"` 改由標準輸入餵檔，第四種情況換成空輸入；Python 試跑設 PYTHONPATH 指向副本、不寫 .pyc、不用使用者 site-packages，不安裝任何套件，缺的套件記在案例與注意事項。
- 試用：jc（`jc --csv`，Python）。既有自測新增五例（G390）。
- 合併報告：路線頁加「能不能接」（結論、這條路需要的能力與授權 已准／沒准／還沒問、你要決定、目前准的），鏈卡細節收合在後；`report --card … --route …` 一個指令產單一網頁（舊的鏈卡頁另存 `.card.html`），`route|wired --preflight <答覆.json>` 帶入授權。兩份 JSON 都內嵌。
- 試跑參數自動推論：沒給 `--run` 時讀 README／docs 用法與隔離副本裡的 `--help`，挑對到問句的指令與旗標，標成推論並列依據；repo 有 `.venv` 時用它的 python。會開連線埠的路線：只開本機回環，等服務起來後 GET 試讀再關掉。
- 框架入口：click／typer（群組與 `name=`）、argparse `set_defaults(func=…)`、commander `.command().action()`、yargs `.command(…, handler)`、Express／Fastify／Koa（含 `router.route().get().post()`）、Flask／FastAPI 路由。問句點名或由動詞／文件用法推論的才進路線；`wired` 從群組函式能走到子指令。
- 修正：`require('./')` 結尾斜線、`module.exports = function`、bin 指向未建置的 `lib/` 時退回 `src/`、`.venv`／site-packages 不再被掃、`from .utils import sqlite3` 這類轉出口與 try/except 備援 import 追到標準庫、`sqlite3.connect` 算寫檔、`express()` 本身不再算開連線埠（只有 `.listen`）、只在特定條件才連網的會標「只在特定情況」。
- 試用：sqlite-utils（click）、json-server（yargs＋Express）；jc、csvtojson 不再需要手寫 `--run`。既有自測新增 G400。
- 接線合約：報告新增「接線」（呼叫、給它、拿回、成功／失敗、動到的檔、要准、還要試的、步驟描述），路線檔多 `adapter`。
- 多入口：monorepo（npm workspaces、pnpm／lerna／nx／turbo、packages/*、Python src 版面）入口自動列出並排序，其餘入口與路由放「其他候選」；多條路由對上時挑最相關的一條（問句字、文件、測試、內部路由降分）。
- 試跑：依問句做 DOCX／PDF／HTML／Markdown 假檔並檢查內容有沒有帶出；在空的工作資料夾執行；記錄每種情況耗時；文件用法略過 cd／pip 等安裝行，偏好帶輸入檔、旗標少的行。
- 修正：`requests.Session()` 本身不算連網、`shutil.copyfileobj` 不算寫檔、套件資料夾裡 `__main__.py` 旁的轉換程式不再被略過、vendor／third_party 等不掃、只交給外部套件的薄路線會直說。
- 試用：markitdown（Python monorepo，DOCX → Markdown）、remark（npm workspaces，Markdown 整理）。既有自測新增 G410。
- 目標系統已有／缺口：`--target <系統 repo> [--target-name 名稱]` 先在要接進的系統裡找同功能的模組、函式、知名套件（分讀進來／產出）、只接受副檔名或文件提到的地方，以及已經裝了這個工具的哪個版本；只看 git 追蹤的檔，測試／退役／暫存副本不算。結果進「怎麼接」與「接線」。
- 問句要的能力不在這條路上時（PDF／PPTX 匯出在介面按鈕裡），點名檔案與誰載入它；問到登入 Claude／Codex 時，列出 repo 啟動 AI 代理 CLI 的位置（路線上或別處）。
- 工具類試跑：建立專案的指令在空資料夾跑、沒網路卡住時用 `--help` 的離線旗標（`--no-install` 等）再跑、同資料夾重跑；問句點名多個指令時在同一個假專案依序跑（連上 repo 裡的 peer 套件），分只讀與會寫檔，含 `--help` 範例與 `--apply` 先預覽再套用；家目錄與暫存資料夾的寫入也記下（快取資料夾收成一行）。
- 修正：`npx／pnpm dlx <套件>` 用法對到該套件的 bin、pnpm 每個套件的 node_modules 連進副本、tsconfig `paths` 別名、被 git 忽略的 dist／build 產物改讀原始碼（試跑仍用建置好的檔）、`const importSrc = rel => import(…rel)` 動態載入小幫手、檔名裡的 `package.json` 不再算 JSON 格式、大 monorepo 只解析入口套件與依賴的 workspace 套件。
- 試用：open-slide（pnpm＋Vite／React 簡報框架）、Astryx（pnpm 設計系統 CLI）；markitdown 重驗 DOCX 已有。既有自測新增 G420。
- 介面按鈕試跑（`scripts/ui-trial.mjs`、`ui-probe.mjs`、`ui-driver.py`）：問句要的格式只在介面檔時，`--trial` 同時在隔離副本開 dev 伺服器（只有本機回環、不連外），用無頭瀏覽器點按鈕（會先開 Download／Export 選單）、收下載；`window.print()` 由無頭瀏覽器代存 PDF。驗產出（PDF 頁數／頁面大小／可選取文字，PPTX 投影片數／第 1 張可編輯文字），列對外連線、副本與家目錄寫入。`--no-ui-trial`、`--ui-keep`。open-slide 實測：PDF 16 頁 1440×810 pt、PPTX 16 張可編輯。
- 大 monorepo：依賴只在程式真的 import 才解析，測試／stories／fixtures／範例／benchmark 不解析（Astryx 路線 57.9 秒 → 約 14 秒，答案不變）；入口檔指定 `--entry 檔` 時對到同一個已知入口。
- 已有／缺口：「已有」只算程式證據（有人 import 的模組、有人呼叫的函式、import／宣告依賴的套件）；定義了沒人用 = 部分；只在文件提到另列（弱）；`new X` 只在 X 是那個套件時算；加 SheetJS（`xlsx`）、xlsxwriter。
- 怎麼挑的：入口、試跑用法、路由的候選、分數與理由列在報告；第二名差距 ≤ 15% 時在怎麼接點名並給換的方法；同名入口加上套件名區分。
- 新增 `check-quotes`：草稿或抽取結果裡的數字與單位對回引用的 檔:行（別名 `` `SA` = `OS:path` ``、`:12,13`、「出處：」整段），分不在原文、單位不同、範圍一端（要看）、標明的換算。
- 既有自測新增 G430（十例；有瀏覽器驅動時含端到端按鈕試跑）。
- 盲測 sqlparse（Python `sqlformat`）修正：`模組:main` 而 main 只是從 cli.py import 進來時追進 cli.py（原本路線停在 `__main__.py`、看不到讀寫檔）；README 裡 YAML 的 `- id:` 不算用法；問句的「縮排／大寫／關鍵字」對到旗標；範例的 .sql 等檔名會換成輸入；SQL 假檔；標準輸入寫出觸發條件（`filename == '-'`）；試跑沒走到的寫檔會點名與可能的觸發參數；入口站略過註解與模組說明字串。自測 +1。
- 寫檔條件（`scripts/guards.mjs`）：路線上的寫檔、跑程式、連網等站會附上觸發條件：外層 if／elif／else，加上前面那串 if 其他分支提早 return／raise／exit 的情況（看縮排，Python 與 JS/TS），再把條件裡的變數對回命令列旗標（argparse、click、commander、yargs、util.parseArgs）。報告寫成「加 --outfile <值> 才會寫檔（條件 檔 第 N 行）」、「沒加 --dry-run 才會寫檔」，標成推論。
- 試跑加旗標：有條件的寫檔時，在隔離副本用正常輸入的複本，各加一個觸發旗標再跑一次（要值的旗標給工作資料夾裡的新檔），記下寫出的新檔、原檔有沒有被覆蓋、還動了哪些檔。sqlparse：`--outfile` 寫出新檔、原檔沒變；`--in-place` 覆蓋原檔。markitdown：`--output` 寫出新檔。
- 用語：排版類工具格式錯也回 0 改列為正常說明，不再當警告；目標系統完全沒有時寫「接進來就是補上 X」；試跑用法候選去重。自測 +2。

## 1.37.0-rc.1 (2026-11-19，測試中)

- 開卡前檢查：`trace.mjs preflight` 只讀掃環境與受查 repo（不安裝、不下載、不執行），印出給負責人的問題原文（甲乙丙一鍵回、附建議）；掃描或安全規則能決定的不問，列為「不用回」。寫給 agent 的指令檔一律只列檔名；CI 與容器設定預設一起查。
- `trace.mjs answer` 把回覆（照建議或「3甲乙」）轉成答覆檔並核對問題雜湊；模擬回覆須加 `--simulated`。`start --preflight` 把授權範圍寫進卡片開頭；問題只在開卡前問。
- 接入結論上限：沒做開卡前檢查、負責人仍有未回覆項目，或卡上需要的能力負責人沒准，結論最多「有條件可接」，填「可接」會被拒絕。
- 需要授權的能力改成固定選項（讀檔、寫檔、執行其他程式、連外網、用真帳號、花錢、讀機密、讓模型下系統指令），範圍放在「|」後一句補充；自動對照負責人准的項目，補充與對不上選項的標「需人看」。
- `trace.mjs report` 一個命令跑唯讀分診（接入看指定範圍，其他情境只看卡上引用的檔）、套用不查範圍、產鏈卡與單檔離線網頁報告：頂部是結論、為什麼、你要決定、證據在哪；測試程式另計；內嵌給 agent 的機器資料。
- 分診片段的註解一律遮蔽，報告再遮一次。錨點寫在章節後也算該步有錨點。
- 已知限制：試跑的「網路全關」只攔常見寫法，攔不住 UDP、DNS、子執行緒與允許清單內的程式。
- 既有自測新增七例（G370）。
- 外部專案試用修正：開卡前掃描不再把 `正則.exec(`、`物件.exec(` 當成執行其他程式；`--unknown` 的類別可直接寫中文（如「超出範圍」）；介面沒有錨點時，fill 當下就提醒。
- 高星專案試用修正：開卡前掃描把引入 http／https／net、`new XMLHttpRequest(`、引入 child_process 也算線索（axios 原本 0 筆）；型別宣告檔（.d.ts、typings/）只列不算能力需求；新增 `fix` 指令，可刪除已填項目或改未知類別；補充說明含括號時改用冒號，不再疊兩層括號。

## 1.36.2 (2026-11-15)

- 未知新增是否影響本題結論；未填視為不確定並提示缺欄。僅沒去跑、可免費讀取或隔離試跑且影響或可能影響結論者標應先補做；不影響者只交代、不提醒。
- 卡片摘要分列影響結論與僅記錄數；填卡支援可省略的第八欄，保留七欄相容。補查止於本卡問題或成品驗收，不為清零擴張或自動開卡。
- 既有自測新增兩例，涵蓋不影響時的標示與提醒、雙數摘要、七／八欄與缺欄相容；沿用檔案建立的隔離儲存庫。

## 1.36.1 (2026-11-15)

- TRACE-P4：fill 錨點依參數位置歸屬，錯誤參數逐項說明並保留合法寫入；版本可填一欄或兩欄。
- start 唯讀取得提交及工作樹狀態，Git 拒絕則保留未知與原因；沿用原欄位名，在 version 內補 worktree／reason。
- Markdown 錨點雜湊縮為前 8 碼，JSON 保留完整值；trace 與 fill 說明列齊參數與例子。
- 症狀、Git 歷史與接入分診提供有界白話摘要及外部 JSON 輸出；字面搜尋辨識常見丟錯敘述，錯誤與原碼優先，預設 20 筆並計省略數。

## 1.36.0 (2026-11-15)

- 四個接入分診命令支援明示 --no-git 有界資料夾掃描、機密檔名隔離與清冊雜湊，零掃描在終端說明原因與下一步。
- flows 收緊為同函式（無邊界時 ±40 行）的具名賦值及一步關聯，排除標準輸出誤判，共現只計數，預設列 50 筆並支援 --all。
- 步進器一鍵填卡、即時核對並帶出下一步；未開始步驟不再逐條提醒缺錨點。
- 接入分診沿用入口、停止位置與提示詞辨識，補邊界、遮蔽機密、同檔流向、離線相依與外部掃描結果核對；全部只列候選。
- 接入鏈卡增加結論、條件、授權能力與人工讀碼填寫的介面摘要，沿用錨點與未知五欄。

## 1.35.0 (2026-11-15)

- 四本劇本、十條通則與常見原因資料化；單一步進器只印當前步驟，缺項與未知僅提醒，保留跳步。
- 新增症狀字面、寫入候選與記錄差異，以及唯讀提交、字面歷史、熱區、共同改動證據。
- 技能本體改為情境路口；原有流程保留按需讀取，鏈卡保存情境與步驟。

## 1.34.0 (2026-11-15)

- 預設一題一張五節鏈卡；輕量錨點自算 hash、容許 ±3 行唯一校正，不符列限制仍產卡，保留按需整輪 audit。
- 鏈卡與體檢卡共用 UNKNOWN 五欄與對策；缺原因、便宜未跑與無效類別只標示、不改判。
- stop-sites 新增按檔分組的提示詞限制候選清冊及 pattern 篩選；instrument 乾淨環境保留 Python UTF-8 設定。

## 1.33.1 (2026-11-04)

- 修正靜態查線的 toolVersion 仍只讀頂層 version 的相容性遺漏；可讀 metadata.version 並保留舊欄位支援。既有螢光魚執行紀錄不改判。

## 1.33.0 (2026-11-04)

- water-source 在啟動前核對 line／anchor 與來源錨點；dry plan 顯示結果，enable 保存拒絕紀錄，錯位不啟動且不耗執行次數。生成後才存在的目標用 sourceAnchor 綁既有來源，仍須通過執行後觀察。
- 可明示 runtimeRoot 使用獨立短隔離路徑；原 outputRoot 保留情境歷史、三次上限及 PASS 快取。原始追蹤留在短執行根，不刪證據。

## 1.32.0 (2026-11-04)

- 新增 agent-followup 的路線工單與證據收回。由 agent 追共用呼叫者／宣告／設定，工具核對原 finding ID、來源與證據錨點，明列未分派、缺回覆及不符項目；保留原機器判決，語意與執行證據仍由管理者覆核。不綁模型，不自動派工。

## 1.31.0 (2026-11-04)

- audit 初始化以 Git tracked 檔案母體探索；非 Git 保留有界檔案系統回退。boundary 對已證明局部函式 require 排除模組載入誤報，並新增用途分類計數。water-source CLI 預設摘要，--verbose 輸出完整報告。


## 1.30.0 (2026-11-01)

- 修正 derive-map 漏列 TS/JS 裸套件匯入：`import … from '@scope/pkg/sub'`、`export … from 'pkg'`、`import type` 與字面 `import('pkg')` 以前只留 builtin，第三方套件從 edges 與 externalDependencies 消失；現在列 EXTERNAL_PACKAGE，含 file:line、specifier 與 `package`，與 Python／CJS 一致。外部邊不進閉包；tsconfig 別名與相對路徑行為不變。
- instrument 預設乾淨環境：只留 PATH、HOME、LANG/LC_*、TEMP/TMP 等白名單（可用 environmentAllowlist 加名稱），權杖與 API key 不再傳給目標；`inheritEnvironment:true` 才保留完整環境。plan／manifest 新增只記名稱的 environmentPolicy。passive 啟動器套同一政策。
- instrument 新增 `stdinFile`：把檔案接到根程序 stdin，可直接餵 stdio（MCP）伺服器的 JSON-RPC 請求，不需 driver；manifest 記路徑與 SHA-256。
- 新增 self-test：F2（language-self-test）、F3（instrument-self-test）。

## 1.29.0 (2026-11-01)

- water-source 執行檔白名單新增只靠雜湊的項目：`{sha256, root?}`（root 可用 glob 與 @TEMP/@HOME/@CLONE），隨機暫存目錄裡的 harness 只要位元組 SHA-256 相符就允許；`{manifest, pointer?, sha256 | sha256Pointer, root?}` 在 spawn 當下讀情境產生的 manifest 取路徑。兩者都在 spawn 時由 recorder 核對實際位元組，事件記 `hashAllowlist.allowedBy`。
- derive-map 支援 `repos`：其他 repo 以 `@名稱/路徑` 併入清單，跟著跨出 repo 的相對路徑、宣告的套件名稱與 declaredEdges（可寫 `{repo,file}` 或 `{repo,configFile,pointer,line?,expect?}`）走進去；跨 repo 邊標 `crossRepo`，用 boundary.mjs 的 zone/方向規則（`crossRepoRules`）分類，`crossRepo.diagrams` 輸出分 repo 的 Mermaid 圖，跨 repo 邊為虛線。規則解析移到 boundary-rules.mjs 共用。
- `--tool-dev`（`waterSource(c,{toolDev:true})`）：改工具時解除三次上限；寫 dev-attempt-N.json 與 water-source.tool-dev.json，報告 status 為 NOT_COUNTED、每列 countsTowardVerdict:false，體檢卡顯示警示且不影響 runnability／證據等級，maintenance 拒收。正式 attempt 不受影響、仍是三次。
- expected 新增 `{kind:'line', file, line, repo?, expect?}`：以 V8 區塊覆蓋（最內層範圍 count>0）判斷該行是否執行。recorder 在啟動 node/python 子程序時記下腳本 SHA-256（launch-snapshot），安裝副本被刪後仍可核對；pathMaps 的 `to` 可用 `$<群組名>` 引用 pattern 的具名群組。
- 擴充既有 self-test（G290–G292、G290 multi-repo）；不新增測試檔。

## 1.28.0 (2026-11-01)

- water-source 新增 pathMaps：把安裝副本上的覆蓋對回 repo 檔，預設需 SHA-256 相同才計入，不同列 mapMismatches；installedRoot 支援 @HOME、@CLONE、@TEMP；隨機安裝位置可用 pattern（具名群組 rel）；副本已刪除時以同次寫入紀錄的 SHA-256 核對。
- 新增 repos 清單：其他 repo 的覆蓋分列於 coverage.repos[name]，expected coverage 可加 repo；靜態跨 repo 仍用 boundary.mjs。未設定時不變。
- 附 examples/water-installed-copy.json。擴充既有 self-test（G260）；不新增測試檔。

## 1.27.0 (2026-11-01)

- derive-map 新增 declaredEdges：有錨點（檔案、行、expect、可選 SHA-256）的宣告邊，例如執行時才決定參數的 spawn／fork／execFile，可把目標及其靜態閉包併入該根，標為 DECLARED_* 且 runtimeVerified:false；錨點過期留 gap 不擴張，未設定時不變。
- discover-entries 新增可插拔 mcpToolTables（--mcp-tables）：以具名群組 name 的列樣式、檔案樣式與 requireText 找出資料表宣告的 MCP 工具，保留名稱、說明、檔案與行號；預設不啟用，1.24.0 的字面註冊探索不變。
- 附 examples/mcp-table-rows.json。擴充既有 self-test（G250）；不新增測試檔。

## 1.26.0 (2026-11-01)

- water-source 每次執行保存 stdout、stderr 與結束碼證據（路徑、SHA-256、位元組、尾段），放在 observation.output。
- expected 新增 output（文字包含／正則／absent）、json（stdout、stderr 或檔案的 JSON pointer 值或存在）、exit（指定結束碼）；未列 exit 時仍要求 0，原有判定不變。
- executables 除路徑字串外，可寫 {path,sha256} 或 {configFile,pointer,sha256Pointer}：啟動前從設定檔解析並核對 SHA-256，不符或解析不到即該次 FAIL，不擴大允許清單。
- 擴充既有 self-test（G222）；不新增測試檔。

## 1.25.0 (2026-11-01)

- water-source 報告的 attempts 改為摘要列（次數、狀態、原因、檔案、SHA-256），完整觀察只存 attempt-N.json；修正大型情境 JSON.stringify RangeError 使報告為空。
- 命令參數支援 @HOME，與 expected 檔案路徑使用同一隔離家目錄。
- 新增 pruneRaw（覆蓋專用 pruneRawCoverage）：判定後刪除原始覆蓋與單次執行的原始追蹤檔，保留檔案清單、SHA-256 與位元組數；預設不刪。
- 推斷錨點略過目錄參數（例如 @CLONE/out-dir），不再 EISDIR。
- 擴充既有 self-test（G221）；不新增測試檔。

## 1.24.0 (2026-10-30)

- 入口探索保留字面 MCP registerTool／tool 註冊名稱、檔案與行號；不將註解、字串或計算名稱當作已知工具。
- Audit 支援字串 mapRoots，明列來源預算、髒污、無根與產圖錯誤及補法；成功圖附同輪讀回收據。來源母體 gate 與執行證據判定不變，外部 JSON 收據沿用 recordRoots。
- derive-map 省略 classification 時使用明示的單一預設分類；JSON 解析失敗附行、欄與 Windows 路徑提示。
- 新增輕量 Rust mod／use crate、self、super 靜態掃描；不支援語法、cfg、找不到或歧義皆留 gap。JS spawn／execFile／execa 的字面外部執行檔新增外部程式邊，變數與 binary/source 綁定仍 UNKNOWN。
- 路線段可用同檔對的 import、錨點呼叫及目標 value export 證據確認為靜態實線；錨點不符、疑似遮蔽與缺證據不升級。仍不代表實際執行。
- 案例加入既有 self-test；不新增測試檔，不實作以函式為根的閉包。

## 1.23.1 (2026-10-28)

- Audit 刪除題合併同輪 map 的 import/require 邊，附檔:行，與字串引用分開；無邊或無 map 明列。
- 題目相關根全數優先，其餘入口才套上限，略過清單保留。
- 每個刪除題附繁中數字摘要，JSON 保留全量與原判定。同步英中 audit 參考；不新增測試檔。

## 1.23.0 (2026-10-28)

- Add audit --init/--config orchestration, one evidence card, bounded mixed JSON/JSONL census, isolated existing tests and readback.
- Add observed test failures to report Markdown/HTML/JSON without changing existing static verdicts.
- Default to the two-call audit workflow; retain detailed five-step usage.


## 1.22.0（2026-10-27）

- 新增 `deletion-impact.mjs --config`：在 repo 與宣告只讀留存根搜尋刪除／改名路徑，保留全量 JSON與有上限的分組章節。
- 留存命中一律要處理；缺根、symlink、超限與讀取缺口明列，不推論相容性或故障。
- 接入 report／check-card，既有判定不變；補英中設定說明與合成回歸檢查。

## 1.21.0（2026-10-26）

- 報告按「同判定、同原因、同檔案」合併，每類預設顯示 20 組，先列正式路線，再按件數排序。每組附件數、出現處數與前三個錨點；不確定按呼叫端合約、執行證據、觸發條件等缺口分小類。省略組數明列，完整清單只放 JSON，不改「壞了」計數與原判定。
- 修復修法模板技術詞被移除的空白，所有公開 CLI 支援 --help。
- 設定宣告慣例載入、靜態與歷史目錄排除；追蹤 boundary 同檔呼叫參數與 helper 回傳一層。
- 擴充既有 self-test；真實校準與設定不進公開包。

## 1.20.0（2026-10-26）

- 新增 boundary：跨 repo zone 依賴方向，沿用靜態解析並追蹤動態路徑的局部單次指派與設定 marker。
- 四類判定附方向、行號、片段 hash、marker 與缺口；Python importlib／sys.path 保留未知。
- 附檢查範圍、略過檔案原因與只讀核對，不提供刪除或安全結論。
- 擴充既有 self-test；公開包不含真實校準與合成專案，既有報表與壞了計數不變。

## 1.19.0（2026-10-26）

- derive-map 保持 stdout 純 JSON、進度走 stderr，新增 --out 完整地圖與精簡收據。
- 新增 reach：反查入口、直接 importer、名稱使用與回退提示；舊地圖版本不符降 UNKNOWN，不代為決策。
- TEMP 不一致錯誤附 config.temp、process TEMP、process TMP。
- 擴充既有 self-test；公開包不含真實校準地圖或案例。

## 1.18.0（2026-10-25）

- 宣告對照新增可選阻擋點檢查：JS／TS／Python 終止、拒絕狀態與單跳同檔 wrapper 候選，保存行、symbol、片段 hash、訊息與 reason code。
- 提供政策原文錨點及 reason／關鍵字表，逐位置分底線、要處理、不確定；無宣告只列清單，防呆、混合條件與可能被接住的例外保留缺口。
- 整合維修單、health HTML／JSON 與體檢卡；沿用地圖與綁定水源，保留靜態可達與站點觀測的區別，不增加壞了的判定。
- 新增合成回歸檢查；公開包不含真實校準案例、參考答案或私人輸出。

## 1.17.3（2026-10-25）

- README 改為完整英文在前、完整繁體中文在後；開頭說明不把描述當成功、證據分級、隔離替身試跑與給人看的維修單。
- 補齊差異、Claude Code 與 Codex 安裝、使用方式、產出、邊界、語言限制及 MIT 授權說明。
- 新增合成範例維修單、技能自查體檢卡與合成範例路線圖截圖；公開包只包含截圖，不包含範例專案或原始試跑紀錄。
- 本版僅更新文件與截圖；scripts 與 1.17.2 逐位元組相同，SKILL.md 僅更新版本號。

## 1.17.2（2026-10-24）

- 私人來源啟發的測試改為合成圖書借閱題材，保留語法形狀與斷言意圖，來源標示改為合成案例。
- 新增 MIT 授權與第三方片段說明；整理 README、公開文件用語與歷史標題層級。
- 使用本工具檢查自身的靜態地圖、維修單、測試錄帶與宣告對照；本輪文件修正及未解限制見版本說明。

## 1.17.1（2026-10-24）

- 產品測試與情境失敗獨立列為壞了，依最早位置、具體訊息／錯誤碼或被拒絕 action 合併；環境拒絕另列。
- 經引用位置核對的原始 broken 直接保留故障，列出缺少目標、引用者、入口閉包與驗證方法。
- 完整試跑記錄集中到內容定址 evidence 檔；主報告只保留維修單與穩定參照，避免重複 TAP。
- 重跑指令保留真正引號、repo 相對路徑與明列前置條件；原始執行路徑留在已標示的證據記錄。
- HTML 插入使用函式回傳，避免測試名稱中的字串替換符號重複插入舊報告。規則與限制見 maintenance.md。

## 1.17.0 — 2026-10-24

- 健檢主畫面改為維修單；HTML 與 Markdown 共用原因合併、排序和判定模型，舊資料保留於展開區與 JSON。
- 每件由讀碼者提交白話標記與來源錨點；缺錨點、文字不符、缺意圖／成功試跑佐證時降為不確定。
- 接入 1.16 水源的原始覆蓋、寫入收據與測試結果；只以原因位置所屬檔案判定執行狀態，修法的命令只來自真的涵蓋相關檔案的測試。
- 新增規則參考文件；現有自測加入合併、降級、覆蓋歸屬與主畫面檢查。靜態地圖、流程圖、路線圖與體檢卡介面不變。

## 1.16.1 (2026-10-24)

- 非 Windows 以 process.kill(pid, 0) 核對殘留程序。Linux 比對 TCP/TCP6 監聽 socket inode 與程序檔案描述符；macOS 使用 lsof，缺工具或無法核對時保留 UNKNOWN。
- 情境核對通過、清理未知時，情境與總結果保留 UNKNOWN；確認殘留仍為 FAIL。體檢卡顯示清理核對限制。
- 既有自測依平台核對結果，加入非 Windows 清理的合成測試，不跳過檢查。

## 1.16.0 (2026-10-24)

Replaceable observation sources, bounded agent scenarios, generic boundary cassettes, two-sided declaration checks and generic check cards. Fix prior full-trace findings; see water-sources.md and check-card.md.

## 1.15.3（2026-10-24）

- 站框依文字縮小，長名稱換行；單線保持置中。
- 再點選中路線或「展開全部」回到全部。
- 先淡出再收合，展開時反向播放；連點以最後選擇為準，減少動態時直接切換。

## 1.15.2（2026-10-24）

選中路線時，手機與桌機都依段落順序，將每站第一次出現的位置由上到下排成置中單欄。只畫這條路線的站，圖上方說明站數與回到「全部」的方法。相鄰站以垂直直線連接；重訪站只畫一次，回頭線從側邊繞回，步驟清單仍列出每一段。

切換路線時，同一站用 0.4 秒平滑移到新位置；開啟 prefers-reduced-motion 時不做過渡。「全部」的分層圖與區塊總覽排法保持不變。

## 1.15.1（2026-10-24）

- 路線圖改為依最淺路線深度由上往下排版；手機每排最多三站，超出拆為相鄰排。
- 跨層使用平滑三次曲線，同排直連，回頭線從側邊繞行。
- 箭頭固定大小；區塊總覽依路線段數分三級線寬，無跨區塊連線時照實說明。
- 縮小站框留白；單線模式保留直線排列。路線格式、核對、地圖、健檢、報告與流程圖不變。

## 1.15.0（2026-10-24）

- 新增按需路線動態圖：候選路線、代理白話命名、原文與地圖核對、自動排版、離線深淺色與逐步播放。
- 錯誤位置排除整條路線；未找到地圖邊以虛線標記人工判讀。
- 手機超過十八站改為單線或區塊總覽；既有地圖、健檢、報告與流程圖不變。

## 1.14.3（2026-10-24）

- 健檢模組圖在 640px 以下改為分區兩欄方塊，不畫連線；按檔案數顯示比例色條。
- 手機方塊與桌機圖均可展開用途、使用與被使用的區塊及條數、檔案分布與相關問題卡。
- 測試程式改放獨立灰色區；不改靜態分析、給 agent 的報告與流程圖。

## 1.14.2（2026-10-24）

- 健檢模組圖每個區塊只出現一次：含入口優先，其次為正式路線、只有測試在用，其餘為沒人用。
- 框內列出檔案總數與混合分布；框色依分區，圓點計入涉及來源或目標的問題卡，同卡在同框只計一次。
- 同區採相鄰方塊位置平均值排序；手機採單欄圖，不改流程圖。
- 既有自測加入方塊名稱唯一及圓點卡數檢查；靜態輸出與給代理的報告不變。
- 版本欄與末段目前版本同步為 1.14.2。

## 1.14.1（2026-10-24）

- 只更新給人閱讀的健檢與流程圖，共用白話轉譯表；技術原文、檔名及定位收進可展開細節。
- 健檢依來源、目標區塊及問題種類合併卡片，按嚴重程度排序；打包帶入單獨分類。群組保留完整檔案清單，模組圖依入口、正式路線、只有測試與未用檔案分區。
- 流程圖增加最多十二個主節點及細步驟分組，自行產生向下分層的曲線圖；窄螢幕使用縮排分支，保留原有來源檢查與失敗顯示。
- 靜態分析器、邊、缺口及給程式讀取的報告模型不變。閱讀版的卡片數與原始引用筆數分別保留；發行版本與執行路徑屬輸出中既有的執行資訊。
- 既有自測增加白話文字檢查、卡片合併、分組完整性、主圖格式及來源定位的正反例。

## 1.13.0 (2026-10-24)

- GAS detection: tracked appsscript.json activates project analysis. A neighboring .clasp.json or .clasp.json.example supplies a repo-contained rootDir. Its .gs/.js files share a global scope. Out-of-snapshot absolute deployment paths remain GAS_ROOT_DIR_UNSUPPORTED; the manifest directory is retained for bounded source analysis.
- gasScopes accepts [{"name":"server","files":["src/server/*.gs","src/server/*.mjs"]}] for explicitly concatenated source. Patterns are repo-relative (*, **, ?). Files are never executed or built. Without a manifest or configured scope no GAS analysis is activated.
- GAS_GLOBAL_REFERENCE joins unqualified references to another file's top-level function/const/let/var/class in the same scope. names and sites carry identifiers and source lines. Comments, strings, member properties, same-file names and simple local bindings are excluded. Multiple defining files produce GAS_GLOBAL_AMBIGUOUS without choosing a target.
- gasEntryPoints lists conventional GAS top-level entry names and literal ScriptApp.newTrigger targets, with file and line. roots:"auto-gas" uses unique entry files; explicit roots remain unchanged. Inventory-wide gasAnalysis and frameworkPathLoads list discoveries even outside the chosen root closures.
- GAS_CLIENT_CALL follows multiline google.script.run chains, skips handler configuration, and reports computed or unresolved names as gaps. SOURCE_EXPORT_NOT_DEPLOYMENT marks fallback source-export candidates; it does not prove the function exists in a deployed bundle. GAS_EXPORT_BRIDGE is a unique exported-function-name candidate for a top-level bundle forwarding wrapper.
- FRAMEWORK_PATH_LOAD supports GAS HtmlService file calls and include, Electron preload properties and loadFile. GAS HTML targets use deployment roots, then a same-directory source HTML, then a unique project HTML suffix. Missing or ambiguous paths remain gaps. Same-file const path.join/path.resolve(__dirname, literal) resolves. Helper-valued webPreferences is a separate gap; cross-file return dataflow is not inferred.
- New edges enter file closures, retaining candidate:true and runtimeVerified:false. This is static reference coverage, not execution coverage. New gaps and gaps reachable only through new edges have null historical IDs. Existing gap identities remain unchanged and legacyIds adds 1.12.1.
- Limits: bounded lexical parsing, not a complete JavaScript/TypeScript scope engine. Complex destructuring, type grammar, template interpolation, computed property/dataflow and entity-encoded HTML event attributes are not resolved completely. Normal HTML scripts, GAS scriptlets and literal event attributes are scanned. No general function call graph or runtime verification is added.
## 1.12.1（2026-10-24）

- JS 內容讀取：readFileSync、readFile、fs.promises.readFile、createReadStream 支援 fs 前綴與具名匯入；existsSync、statSync 不產生讀取邊。支援明示的 ESM 匯入別名，仍屬詞法候選。
- 字面相對路徑依序嘗試 repo 根與最近 package.json 目錄，以第一個存在的 inventory 目標為準；實際 cwd 未觀測。path.join／path.resolve 的 __dirname、new URL(lit, import.meta.url) 與 fileURLToPath 包裝按檔案目錄解析。邊附 resolvedFrom。
- 同檔字面陣列的 map、for…of 與唯一 const 陣列可展開；支援真實案例需要的一層同檔函式陣列參數，前提為所有可見呼叫都傳字面陣列。條件式只列可解析分支，不判斷真值。突變、重綁定、巢狀迭代、跨檔及一般運算不推導；依下列讀檔規則判斷缺口或計數。
- DATA_READ 的程式碼目標進入閉包並接續既有 import walker；dataReadFiles 與 closureCounts.dataRead 另計直接讀入的程式碼目標。JSON、圖片等資料只記邊。既有獨立 JSON URL pin 行為為相容保留，並非本輪內容讀取規則。
- 讀檔即交給 vm.runInContext／同類 vm API 或 new Function 的語法標 executes:true；它不證明程式執行。DATA_READ_TARGET_UNKNOWN 只報字面／可展開字面候選全部不存在，或計算式含可見程式碼副檔名（.js .mjs .cjs .ts .tsx .gs .html .css）、src/／lib/／scripts/ 目錄字面前綴（含 ./、../），或 executes:true。僅檢查路徑運算式內的字串片段，不從變數名稱推測。
- 其餘計算式讀檔每個呼叫計入根的 dataReadComputed；dataReadComputedSamples 附走訪順序前 20 筆定位。counts.dataReadComputed 是各根合計，共用呼叫於各根分別計數；頂層樣本附 root，最多 20 筆。未解析的條件分支同樣判定；已解析邊保留。計數不代表 gap、已解析依賴或執行證據。
- legacyIds 補 1.12.0；本輪新缺口與只因新邊走訪才出現的缺口不捏造歷史 id。舊邊與既有 gap 身分由逐 repo 對照驗證。
- TS 的 baseUrl／paths、相對 extends 與副檔名替代維持 1.12.0 能力；不支援 package extends、完整 bundler 語意或完整作用域／資料流分析。HTML／CSS 讀入後保留為閉包檔案，未新增 DOM、CSS 或 GAS 全域函式呼叫分析。

## 1.12.0（2026-10-24）

- G51：execute／executemany／executescript 的字面 SQL 以 INSERT／UPDATE／DELETE／REPLACE／UPSERT／CREATE／DROP／ALTER 開頭，即保留 DB_WRITE_CANDIDATE；未綁定連線為 UNKNOWN。SELECT／COUNT／SHOW 保持 DB_READ。支援多項 with 與 closing 內的連線；其他不明 receiver 不憑名稱升為 DB。
- H1：明示 .js／.jsx／.mjs／.cjs 不存在時依序尋找 .ts／.tsx／.mts／.cts；無副檔名依序尋找 .ts／.tsx／.js／.jsx／.mjs／.cjs／.json 及 index。保留未解析 DATA_READ、DYNAMIC_IMPORT 證據。import type、export type 的已解析邊標 typeOnly。
- G53：gap-reconcile 接受 legacyIds 的舊觀測 id，證據附 matchedVia 與 observedGapId；同值跨版本時標最新匹配版本。多對一歷史 id 若指向多個現行 gap，需已有精確來源位置才能消歧；不猜配。
- M12：補同檔單層 Python 包裝函式的路徑參數候選；保留原 gap、候選標籤與 runtimeVerified:false，巢狀函式不借用外層作用域。可保留 append／extend 前的已知路徑前綴；跨檔、第二層傳遞與未知變換不推導。
- G52：PEP 562 候選依來源／單一目標／種類去重，occurrences 記次數，sites 保留行號與模組名稱；閉包目標聯集不變。

函式層、完整證據分類、執行證據回寫、click 巢狀 group 與資料庫檔名解析仍維持目前手工或既有限制。版本報告的 PASS 僅涵蓋已執行的靜態驗收，不宣稱目標程式已執行。

## 1.11.0（2026-10-24）

- H1：新 TS 解析器未通過既有未解析補充邊回歸，依停損還原。此版不宣稱解決 TS／JSX 問題。
- H2／M6：補 JS 字面 URL／__dirname 路徑與同檔單層方法轉送、宣告式 command/args 及 NODE_OPTIONS 候選。保留 candidate／runtimeVerified:false。
- H3：DB 分類需有 sqlite3／aiosqlite／SQLAlchemy 連線來源或明示連線型別；SELECT／COUNT／SHOW 為 READ。未證實 receiver 降為 CONTAINER，不代表已證實是容器。DB 檔名／表名無法解析時為 UNKNOWN。
- H4：支援 repo 外獨立基準，校準集合與已揭露缺口分開。
- M5：TYPE_CHECKING 與 JS import type 標 typeOnly。files 保留全部候選；runtimeFiles／typeOnlyFiles 與 closureCounts 分開計數。runtimeFiles 仍是靜態候選，包含可選的 lazy 邊，並非觀測執行清單。
- M8：zeroCoverage 每列有 inferredReferences／runtimeObserved。外部 verified 宣告不能使 runtimeObserved 升為 true；本版未新增執行證據回寫快照。
- M10：同次分析快取函式結構與模組解析；完整讀回 hash 仍直接讀磁碟。
- M13：PEP 562 的模組層字面字典、直接索引或 tuple 解包加 import_module 可產生 lazy 候選；保留原計算式 gap。
- G34：同檔單層、多個 return 的字面 list／模組層字串常數逐一列候選；支援字面字串無參數 strip。條件、跨檔、第二層呼叫與一般計算不求值；python -c 仍是直譯器程式碼，不當成 project script。
- M12：新增 Python *args 包裝器解析未通過巢狀作用域回歸，依停損還原。本版不宣稱解決 httpie benchmark 的零覆蓋問題。

本輪為部分交付，H1、M12 FAIL。自測包含 143 項基準與 11 項新增檢查；H1、M12 新檢查只確認還原後的已知限制，不是能力驗收 PASS。
自動引用漏斗、函式查線、click 巢狀 group 擴充、執行證據寫回快照均未實作。完整實測與未驗證 repo 見交付報告。

## 1.10.0（2026-10-23；歷史記錄）

- G50：身分只取 code、相對 POSIX path、line 與去除附註的 data；修正設定提示覆寫身分的問題，影響筆數見本節實測值。
- G49：在附註合併前保留原欄位，分別保存 1.8.0 與 1.9.0 的 data 快照，舊 ID 對上率與逐筆例外見交付報告。
- G39：把 wrapper 首個設定相依呼叫的 CWD_ENV 缺口輸出為獨立 gap，保留原 target 未知證據及設定提示。
- G34：新增同檔一層、單一無條件 return、全字串 literal list 的保守代入；指定真實案例具有兩個 return 與變數元素，依規則維持原 gap，驗收為 FAIL。

G50 measured: 8 existing crewAI IDs corrected; 136/136 retained reference-repository occurrences, 204/204 full current occurrences unchanged. Source: E2-G50.json#/counts.

### 身分與歷史欄位

`scripts/gap-shape.mjs` 的 `GAP_ANNOTATION_FIELDS` 是附註排除清單：`resolution`、`configHint`、`configCandidates`、`inferredEdges`、`inference`、`reconciliation`、`runtimeVerified`、`declaredVerified`、`confidence`、`provenance`、`legacyIds`、`legacyId`、`legacyIdBasis`、`annotationFields`。頂層其他欄位一律不參與身分。

`GAP_CONFIG_ANNOTATION_FIELDS` 列出 `command`、`commands`、`reason`；只有合併提示時新增的欄位會記入 `data.annotationFields` 並排除，原本就是缺口資料的欄位繼續參與身分。其他事後推論／對帳資料應放在上述附註命名空間，不得混入新的身分欄位。

雜湊演算法與欄位順序維持凍結；本版修正的是附註進入身分的錯誤。1.8.0／1.9.0 的舊公式仍以當時資料快照計算。`legacyIds` 是歷史投影，不代表該缺口必定曾出現在舊版閉包；真實存在性與多對一關係必須以逐版實跑對帳為準。新增獨立 CWD_ENV 缺口的舊 ID 為 null，不捏造舊版輸出。

同檔 literal 回傳僅支援唯一、無裝飾器、無重新綁定的模組層函式與無參數呼叫；呼叫參數亦可來自既有規則證明的同函式單次指派。以上單回傳限制為 1.10.0 行為；1.11.0 的多回傳擴充見下節。跨檔、第二層回傳、方法、一般計算及突變仍維持缺口。G40 仍將 `uv run python -c` 分類為直譯器。

本版為部分交付。靜態提示不證明執行；外部推論不擴張閉包；coverage 最多 CO_OCCURRED；VERIFIED 需呼叫邊觀測；REFUTED 需 complete:true；declaredVerified:false 不會升級。

G49 的歷史快照另保留 1.6.0 的結構化 wrapper reason，以及 G40 之前的 TARGET_UNKNOWN code／project-command reason；不使用後版已正規化或重分類的值冒充舊輸出。

移除最後一個附註後的空 data 與未提供 data 視為相同空身分；command／commands／reason 的動態排除僅作用於被標記的頂層欄位，原資料中的巢狀同名欄位保留。

## 1.9.0（2026-10-23）

- G47：literal import() 目標進入閉包；沿既有 walker 邊繼續走訪，候選標籤不升級，計算式 import 保留缺口。
- G39：1.9.0 的 wrapper 修正只保證 occurrence 層；1.10.0 已補頂層獨立 CWD_ENV 缺口。現況以實跑對帳為準。
- G48：雜湊公式雖自 1.8.0 凍結，1.9.0 仍曾把附註帶入身分；1.10.0 修正。legacyIds 是歷史投影，不能代替舊版真實輸出對帳。
- G34：恢復 append/extend 的 uv 前綴提示與同檔單層 uv_path 追蹤；尾端參數及執行期未知仍明列。

本版為部分交付，不是完整驗收通過版。靜態提示不證明執行；外部推論不擴張閉包；coverage 最多 CO_OCCURRED；VERIFIED 需呼叫邊觀測；REFUTED 需 complete:true；declaredVerified:false 不會升級。

歷史自測數更正：1.8.0 為 135 項，1.9.0 為 139 項（135 + 4：G39、G48、G34、G47），1.10.0 為 143 項；不可寫成以 1.8.0 為基準的 137 + 2。

## 1.8.0（2026-10-23）

- G43：gapId 以 code、repo 相對 POSIX path、line 與排序後 data 計算；legacyId 保留舊公式供本版對照；拆分群組時對應原版合併代表，legacyIdBasis 明示可能的多對一對應。
- G44：wrapper 合併依名稱與定義位置區分，不同 wrapper 保留各自的 gapId。
- G38：專案設定提示附於原 gap，推論保留 gapIds 關聯並在每個閉包只掛載一次。
- G34：同函式支配呼叫點的單次指派支援 else／try，關鍵字限定參數可辨識；跨函式、突變與不完整分支保守保留缺口。
- G39：wrapper 的設定提示傳回原 gap、callSites 與 occurrences，保留既有 code、字串 detail 與 data.reason。
- G45：補列字面 import()、JSON DATA_READ 與統一 node: 內建依賴；補邊不改走訪，閉包外目標標 inClosure:false。

以上為實作範圍；完整驗收狀態與限制以本版交付報告為準。保留前版歷史限制記錄。靜態提示不證明執行，外部推論不擴張閉包，coverage 最多 CO_OCCURRED。

## 1.7.0 缺口與匯入邊

- G38：此為 1.7.0 歷史停損記錄；1.8.0 已修正設定 gap 與推論重複。本版狀態以 1.11.0 交付報告為準。
- G39：保留既有 code 與 cwd/env 缺口，detail 改為字串，原結構資料與字串 reason 保存於 data。
- G34：保留 run_crew 的變數名稱提示，新增 plot_flow 完整 if/else 分支代入；任一分支不可代入就維持原 gap。
- G40：uv run python 的程式碼與檔案模式標為直譯器，不查 project.scripts，保留環境未知。
- G41：推論 id 由來源位置、目標與種類計算，匯入及對帳依 id 去重，宣告 false 不會升級為 true。
- G42：可歸屬的拒收或壞行只停用所屬 run 的負向判定；無法歸屬時保守停用負向證明並明報。
- JS：在 preserved loop 只新增已解析 static-import 邊輸出，以來源、行號與目標去重，走訪內容不變。
- toolVersion：derive-map 從 SKILL.md 的版本欄位讀取工具版本，不在程式寫死。
- gap 欄位：共用正規化讓 gap 具有 line，整檔為 null，detail 為字串，結構資料保留在 data。

以上為 1.7.0 歷史限制，G38 已於 1.8.0 修正。外部推論仍不擴張靜態閉包，coverage 最多 CO_OCCURRED。

## 1.6.0 外部目標與觀測

- G35：支援四種外部推論目標與 pythonSourceRoots 模組換算，分種計數且不擴張靜態閉包。
- G34：同函式單次指派的 list / tuple、uv 字面值與 shutil.which("uv") 可用於 uv run / sync / lock 的設定缺口判斷。
- G36：觀測支援外部種類與 value，可用 gapId 或同函式 import 行對應，仍需精確目標才能驗證推論邊。
- G37：gap-reconcile 新增 --out，stdout JSON 的 outputs 列出結果與摘要絕對路徑。

格式、對應限制與保守預設見 [推論與執行對帳](inference-runtime.md) 的 1.6.0 節。

## 1.5.0 推論與逐 gap 對帳

外部推論用 derive-map --inferred-edges，不擴張靜態閉包；逐 gap 執行證據用 gap-reconcile.mjs。使用前讀 [推論層與執行對帳](inference-runtime.md)。coverage 最多 CO_OCCURRED，VERIFIED 只來自精確呼叫邊 observation；REFUTED 需要 complete:true 且保留原推論。
