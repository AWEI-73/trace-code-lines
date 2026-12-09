# 寫死值掃描（scan）

唯讀、不用模型，只報事實（寫死值在哪、幾個、什麼種類），不下通過／失敗的結論；基準與門檻由讀這份 JSON 的工具自己定。不走鏈卡步進器。

```text
node scripts/trace.mjs scan --root <repo> --out <結果.json>
node scripts/scan-literals.mjs --help
```

- `--out` 必須在 `--root` 外；不給 `--out` 則把 JSON 印到標準輸出。成功結束碼 0，參數錯或寫不出為 1。
- 語法樹：沿用 `ast-graph.mjs` 的載入器（`$TCL_AST_DIR`，再找 skill 自己的 `node_modules`）；沒有就退回文字比對，`summary.parser` 與 `limits` 會寫明。不安裝、不下載。
- 檔案清單：git 儲存庫用 `git ls-files --cached --others --exclude-standard`（已追蹤＋未追蹤但沒被忽略的檔），否則走目錄（略過 `node_modules`、`.git`、`dist`、`build`）。不載入、不執行受查程式。

## 輸出（trace-scan/1）

```json
{"schema":"trace-scan/1","tool":{"name":"trace-code-lines","version":"…"},
 "target":{"root":"<絕對路徑>","commit":"<sha|null>","dirty":false},"generatedAt":"<ISO>",
 "sections":{"literals":{"summary":{"filesScanned":0,"items":0,"byKind":{},"tagged":0,
   "skipped":{"test":0,"generated":0,"vendor":0,"unsupported":0},"parser":"tree-sitter|regex|mixed"},
  "items":[{"file":"相對/路徑","line":12,"kind":"number","context":"other","value":"≤80 字","tagged":false,"key":"…"}],
  "limits":["…"]}}}
```

- `key`：`sha1(file NUL kind NUL 正規化值)` 前 16 碼，不含行號；同檔可重複，由使用者自己計次。
- `tagged`：同一行或上一行的註解含 `MVP-FIXED`；已標記的項目仍列在 `items`。
- `byKind` 一律含六種 kind（沒有就是 0）。`dirty` 是 `git status --porcelain` 非空；非 git 時 `commit` 為 null、`dirty` 為 false。

## kind 與 context

| kind | 內容 |
| --- | --- |
| `number` | 數字常值，不含 0、1、-1（負數的值帶負號） |
| `url` | 以 `http://` `https://` `ws://` `wss://` 開頭的字串 |
| `path` | 絕對路徑字串：`C:/`、`C:\`、`/英文字母目錄…`、`~/`；相對的 import 不算 |
| `text` | 含中日韓文字，或有字母的詞 ≥3 個的字串；HTML 的每個可見文字節點與 placeholder/title/alt/aria-label |
| `data-array` | 元素 ≥3 且全是字串或數字常值的陣列／list；元素本身不再單獨列出 |
| `named-constant` | 模組層級、名稱為 UPPER_SNAKE 且值是單一常值（JS `const FOO = 3`、Python `FOO = 3`）；取代內層 kind，`value` 寫成 `NAME = 常值`，含 0、1 與任何非空字串 |

`context`：`log`（`console.*`、`logger.*`、`logging.*`、`print(`）、`error`（`throw`／`raise`／`*Error` 建構）、`ui`（HTML、JSX 文字與 UI 屬性）、其餘 `other`。

不報：註解、docstring、import／require／import() 的路徑、物件／dict 的鍵與字串下標、TypeScript 型別位置、`"use strict"`、空字串、單一字元、標籤樣板（`sql\`…\``）。

## 跳過（只計數）

`test`：路徑含 `test`、`tests`、`__tests__`、`spec`、`fixtures`、`e2e` 目錄，或 `*.test.*`、`*.spec.*`、`test_*.py`。`generated`：`*.min.js`、`dist/`、`build/`、`out/`、`coverage/`，另含超過 2 MB 或像壓縮檔的檔。`vendor`：`node_modules/`、`vendor/`、`third_party/`。`unsupported`：副檔名不是 `.js .mjs .cjs .jsx .ts .tsx .py .html`。

## 已知限制

- HTML 沒有語法樹，用內建標籤切分器；不讀 `<style>` 與外部 script；只含標點的節點和單一字元不報。
- 文字比對退路下，TypeScript 型別位置、JSX 文字、物件內的 log／error 脈絡較不準；一行宣告多個常數只認第一個。
- `text` 是啟發式（≥3 個詞），指令字串、CSS class 串等可能被算進去；報的是「寫死的人話長得像」的事實，不是缺陷。
- 未追蹤檔、被忽略檔、其他語言都不在範圍內（其他副檔名計入 `skipped.unsupported`）。
