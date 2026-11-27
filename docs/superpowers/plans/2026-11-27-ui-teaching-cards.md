# UI Teaching Pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clicking any context category opens a "What is it? / Example" card; prices read more clearly and can be shown in RMB at a live rate; billing labels use full words; Chinese strings use current terminology.

**Architecture:** Pure data (UI strings, per-category teaching content) moves into React-free modules so Node's built-in test runner can check it without new dependencies. A single `CategoryCard` component is owned by `App.jsx` (`openCat` state); `ContextGrid` and `ContextBreakdown` only report clicks via an `onSelect` callback.

**Tech Stack:** React 18 + Vite 6, plain CSS with theme tokens (`src/App.css`), `node --test` (Node 26, built in).

**Spec:** `docs/superpowers/specs/2026-11-27-ui-teaching-cards-design.md`

## Global Constraints

- No new npm dependencies.
- Prices are **not red**; red stays reserved for danger states.
- zh terminology: token → **词元** (never 令牌); agent → **智能体** (never 代理); prompt caching → **提示词缓存** (never 提示缓存); keep 上下文窗口, 上下文腐烂, 系统提示词.
- Code/JSON samples stay English; definitions, "why it matters" lines and captions exist in both en and zh.
- Must work in light and dark themes and at ~400 px width.
- Verify with `npm run build` (ESLint has no config — do not use `npm run lint`) plus `npm test`.
- Modules imported by tests (`strings.js`, `categoryInfo.js`, `contextModel.js`, `currency.js`) must not import React and must use explicit `.js` extensions on relative imports (Node ESM requires them; Vite accepts them too).
- Branch: `ui-experiments`. Out of scope: grid-tile icons, rot dial, detail-level setting.

## Review Focus

1. **Dark theme pills** — `.pill.*` backgrounds are hard-coded light colours; the emphasised price must stay dark-on-light in dark mode (do not use `var(--text-strong)` for the value). Checked in Task 2 Step 3.
2. **Clicking a second category while a card is open** — expected: card swaps, not close-then-nothing. Outside-click handler must ignore elements carrying `data-cat-key`. Checked in Task 5 Step 5.
3. **Card near viewport edges / 400 px width** — expected: fully on-screen, full-width on narrow screens. Checked in Task 5 Step 5.
4. **Live numbers going stale** — header token count and Free space "turns left" must update while the card is open and the user clicks Ask LLM. Checked in Task 5 Step 5.
5. **Language switch while a card is open** — card text switches language immediately. Checked in Task 5 Step 5.
6. **Offline / FX service down, and ¥ price edits** — app must still work on the fallback rate, and editing a price in ¥ must round-trip to the same USD. Checked in Task 3 Steps 1 and 5.

---

### Task 1: Test harness, wording (#5) and zh terminology (#6)

**Files:**
- Create: `src/strings.js` (move the `STRINGS` object out of `src/i18n.js`, unchanged apart from the edits below)
- Modify: `src/i18n.js` (import `STRINGS` from `./strings`, re-export it; keep `makeT`, `LangContext`, `useT`)
- Modify: `package.json` (add `"test": "node --test tests/"`)
- Test: `tests/strings.test.js`

**Interfaces:**
- Produces: `STRINGS` (named export from `src/strings.js`, same shape as today); `BANNED_ZH = ['令牌', '代理', '提示缓存']` exported from `src/strings.js` for reuse in Task 4's test.

- [ ] **Step 1: Write failing tests** in `tests/strings.test.js` (import from `../src/strings.js`):
  - `every en key has a zh value` — `Object.keys(STRINGS.en)` all present and non-empty in `STRINGS.zh`.
  - `zh uses current terminology` — no zh value contains any `BANNED_ZH` term.
  - `billing uses full words` — `STRINGS.en['bill.req'] === 'requests'`, `STRINGS.en['bill.tok'] === 'tokens'`, `STRINGS.zh['bill.tok'] === '词元'`, `STRINGS.zh['unit.tokens'] === '个词元'`, `STRINGS.zh['cat.customAgents'] === '自定义智能体'`.

- [ ] **Step 2:** Run `npm test` — expected FAIL (module `src/strings.js` missing).

- [ ] **Step 3: Create `src/strings.js`, rewire `src/i18n.js`, apply edits.** zh values to change (all others stay):
  - `app.subtitleB`: `' 风格展示智能体上下文窗口中的内容'`
  - `cat.customAgents`: `'自定义智能体'`
  - `unit.tokens`: `'个词元'`; `bill.tok`: `'词元'`
  - `bill.savedTip`: `'本次会话中提示词缓存节省的输入成本（首次写入缓存时为负）'`
  - `bill.tokensTip`: `'已生成的词元总数'`
  - `ctl.priceUnitTip`: `'切换价格单位：每百万词元 ↔ 每词元'`
  - `ctl.cacheTip`: `'提示词缓存：缓存稳定的开销前缀（写入 1.25×，之后读取 0.1×）'`
  - en: `bill.req` → `'requests'`, `bill.tok` → `'tokens'`.

- [ ] **Step 4:** Run `npm test` — expected PASS. Run `npm run build` — expected success.

- [ ] **Step 5: Commit** — `git add src/strings.js src/i18n.js package.json tests/strings.test.js && git commit -m "feat(i18n): full billing words, current zh terms (词元, 智能体), node test harness"`

---

### Task 2: Price emphasis (#3)

**Files:**
- Modify: `src/App.jsx:342-357` (billing pills)
- Modify: `src/App.css` (pill rules near line 284)

**Interfaces:** none new.

- [ ] **Step 1: Split each pill into label + value.** Markup per pill: `<span className="pill-label">{label}</span> <span className="pill-value">${amount}</span>`. Session pill: value `$X`, then `<span className="pill-label">· {requestCount} {t('bill.req')}</span>`. Tokens pill: value is the number, label is `t('bill.tok')` after it. Keep `toFixed(6)` precision and the existing `title` tooltips.

- [ ] **Step 2: CSS.** `.pill-value`: `font-size: 0.95rem; font-weight: 800; color: inherit; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: -0.01em`. `.pill-label`: `font-weight: 500; opacity: 0.75`. `.pill`: `display: inline-flex; align-items: baseline; gap: 5px`. No red anywhere.

- [ ] **Step 3: Verify.** `npm run build` succeeds. Run `npm run dev`, open in Playwright, click Ask LLM twice, screenshot the pill row in light theme and after toggling dark theme. Expected: values clearly larger/bolder than labels, dark text on light pills in **both** themes (Review Focus 1), pills wrap cleanly at 400 px width.

- [ ] **Step 4: Commit** — `git commit -am "feat(ui): emphasise prices in billing pills"`

---

### Task 3: RMB pricing switch

**Files:**
- Create: `src/currency.js` (React-free)
- Modify: `src/App.jsx` (currency + rate state, fetch on mount, toolbar toggle, price conversion, pills use `formatMoney`)
- Modify: `src/strings.js`, `src/App.css`
- Test: `tests/currency.test.js`

**Interfaces:**
- Produces (from `src/currency.js`):
  - `FALLBACK_USD_CNY = 6.66`; `FX_URL = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY'`; `FX_TTL_MS = 86_400_000`.
  - `parseFxResponse(json: unknown): { rate: number, date: string }` — throws unless `json.rates.CNY` is a finite number > 0 and `json.date` is a string.
  - `isFxStale(fx: { fetchedAt: number } | null, now: number): boolean` — true when null or `now - fetchedAt >= FX_TTL_MS`.
  - `fetchUsdCny(fetchImpl = fetch): Promise<{ rate, date, source: 'ecb', fetchedAt }>` — rejects on non-OK HTTP or bad shape.
  - `loadFx() / saveFx(fx)` — localStorage key `tokensim.fx.v1`, shape `{ rate, date, source: 'ecb' | 'manual' | 'fallback', fetchedAt }`; try/catch like `models.js`.
  - `loadCurrency() / saveCurrency(c)` — key `tokensim.currency.v1`; `loadCurrency()` returns `null` if never chosen.
  - `CURRENCY_SYMBOL = { USD: '$', CNY: '¥' }`.
  - `convertUsd(usd: number, currency: 'USD'|'CNY', rate: number): number`.
  - `formatMoney(usd, currency, rate, digits = 6): string` — e.g. `formatMoney(0.01, 'USD', 6.66) === '$0.010000'`, `formatMoney(0.01, 'CNY', 6.66) === '¥0.066600'`. Negative values keep the sign before the symbol: `'-$0.001000'`.
- New string keys: `ctl.currencyTip`, `fx.label` (`'1 USD = ¥{rate}'`), `fx.asOf` (`'as of {date}'` / `'{date} 汇率'`), `fx.manual` (`'manual'` / `'手动'`), `fx.fallback` (`'offline default'` / `'离线默认'`), `fx.refreshTip`, `unit.per1m` (`'/1M'` / `'/百万词元'`), `unit.perToken` (`'/token'` / `'/词元'`). `ctl.inPrice` / `ctl.outPrice` become `'In {sym}'` / `'Out {sym}'` and `'输入 {sym}'` / `'输出 {sym}'`.

- [ ] **Step 1: Write failing tests** in `tests/currency.test.js`: `parseFxResponse` accepts `{"amount":1,"base":"USD","date":"2026-11-26","rates":{"CNY":6.6602}}` → `{ rate: 6.6602, date: '2026-11-26' }`; throws for missing `rates`, `CNY: 0`, `CNY: "6.6"`. `isFxStale(null, 0) === true`; `isFxStale({fetchedAt: 0}, 86_399_999) === false`; `isFxStale({fetchedAt: 0}, 86_400_000) === true`. `formatMoney` cases from Interfaces. `fetchUsdCny` with a stub `fetchImpl` returning `{ ok: false }` rejects; returning the sample JSON resolves with `source: 'ecb'`.

- [ ] **Step 2:** `npm test` — expected FAIL (module missing).

- [ ] **Step 3: Implement `src/currency.js`.** `npm test` — expected PASS.

- [ ] **Step 4: Wire into App.**
  - State: `currency` (init `loadCurrency() ?? 'USD'`), `fx` (init `loadFx() ?? { rate: FALLBACK_USD_CNY, date: null, source: 'fallback', fetchedAt: 0 }`).
  - On mount: if `fx.source !== 'manual'` and `isFxStale(fx, Date.now())`, call `fetchUsdCny()`; on success set + `saveFx`; on failure keep current (cached or fallback). The ↻ button forces a fetch regardless of source.
  - Language: when `setLang('zh')` happens and `loadCurrency()` is `null`, set `currency` to `'CNY'` (do not persist — only an explicit toggle persists).
  - Conversion: `rate = currency === 'CNY' ? fx.rate : 1`. `toDisplayPrice(perToken) = perToken * (priceUnit === 'per1m' ? 1e6 : 1) * rate` (keep the existing 4-dp rounding for per-1M); `fromDisplayPrice` is its exact inverse. Stored prices and the model registry stay USD.
  - Pills: every `$${x.toFixed(6)}` → `formatMoney(x, currency, fx.rate)`.
  - Toolbar: a `$ / ¥` toggle button next to the unit button (`title={t('ctl.currencyTip')}`, explicit click persists via `saveCurrency`). When `CNY`: show `t('fx.label', {rate})` with an editable number input for the rate (step 0.0001; editing sets `source: 'manual'`, `date: null`, saves), followed by `t('fx.asOf', {date})` or `t('fx.manual')` / `t('fx.fallback')`, and a ↻ button (`title={t('fx.refreshTip')}`).
  - Price-unit button label: `t(priceUnit === 'per1m' ? 'unit.per1m' : 'unit.perToken')`; In/Out labels: `t('ctl.inPrice', { sym: CURRENCY_SYMBOL[currency] })`.
  - Reset does not change currency or rate.

- [ ] **Step 5: Verify** (`npm run dev` + Playwright): toggle to ¥ → pills and In/Out values multiply by the shown rate (Sonnet In `3` → `≈19.98` at 6.66); edit In in ¥ mode, toggle back to $ → USD value equals ¥ value ÷ rate; reload → choice + rate remembered; with the network request blocked (`browser_run_code_unsafe` route abort on `api.frankfurter.dev`) and storage cleared → fallback 6.66 + "offline default"; switch to 中文 on fresh storage → ¥ selected. `npm test`, `npm run build` pass.

- [ ] **Step 6: Commit** — `git add src/currency.js src/App.jsx src/strings.js src/App.css tests/currency.test.js && git commit -m "feat: RMB pricing switch with live ECB USD→CNY rate"`

---

### Task 4: Category teaching content

**Files:**
- Create: `src/categoryInfo.js` (React-free)
- Modify: `src/strings.js` (card chrome strings, en + zh)
- Test: `tests/categoryInfo.test.js`

**Interfaces:**
- Consumes: `CATEGORIES`, `MSG_TOKENS` from `src/contextModel.js`; `BANNED_ZH` from `src/strings.js`.
- Produces:
  - `CATEGORY_INFO: Record<categoryKey, { definition: {en, zh}, why: {en, zh}, example: string | null, caption: {en, zh} }>` — one entry for each of the 10 `CATEGORIES` keys. `example` is `null` for `freeSpace` and `autocompactBuffer` (they use live text instead).
  - `AVG_TURN_TOKENS: number` = `Math.round(2.5 * (MSG_TOKENS.min + MSG_TOKENS.max) / 2)` (a turn = user + assistant + tool result half the time; see `App.jsx:197-206`).
  - `turnsRemaining(freeTokens: number): number` = `Math.max(0, Math.floor(freeTokens / AVG_TURN_TOKENS))`.
  - New string keys: `card.whatIs`, `card.example`, `card.why`, `card.close`, `card.hint`, `card.freeLive` (`{tokens}`, `{turns}`), `card.bufferLive` (`{tokens}`).

- [ ] **Step 1: Write failing tests** in `tests/categoryInfo.test.js`:
  - `every category has teaching content` — for each `CATEGORIES` key: `definition.en/zh`, `why.en/zh`, `caption.en/zh` non-empty.
  - `examples exist for content categories` — `example` is a non-empty string for all keys except `freeSpace`, `autocompactBuffer` (which are `null`).
  - `zh teaching text uses current terminology` — no zh field contains a `BANNED_ZH` term.
  - `turnsRemaining` — `AVG_TURN_TOKENS === 2188`; `turnsRemaining(21880) === 10`; `turnsRemaining(0) === 0`; `turnsRemaining(-5) === 0`.
  - `card strings exist in both languages` — the seven `card.*` keys present in en and zh.

- [ ] **Step 2:** `npm test` — expected FAIL (module missing).

- [ ] **Step 3: Write the content.** Audience: newcomers who just learned what a token is. Definitions 1–3 plain sentences, no jargon left unexplained. `why` ties the category to cost or space (e.g. "Sent again with every request, so you pay for it on every turn."). Examples are short (≤ 15 lines), realistic, generic — no real product's verbatim prompt:
  - systemPrompt: a few lines of a generic coding-agent system prompt.
  - systemTools: one built-in tool JSON schema (`Read` with `file_path`, `offset`, `limit`).
  - mcpTools: one MCP tool schema (`github.create_issue` with `owner`, `repo`, `title`, `body`).
  - memory: a short CLAUDE.md (project conventions, build command).
  - customAgents: agent frontmatter (`name`, `description`, `tools`) + one body line.
  - skills: skill `name` + `description`; caption notes only this line loads until the skill is used.
  - summary: one compacted-summary paragraph.
  - messages: a user turn, an assistant turn with a tool call, a tool result.
  - Card chrome zh: `card.whatIs` '这是什么？', `card.example` '示例', `card.why` '为什么重要', `card.close` '关闭', `card.hint` '点击任意类别了解它是什么'. `card.freeLive` en `'{tokens} tokens free — room for about {turns} more turns before auto-compact.'`, zh `'剩余 {tokens} 个词元 —— 在自动压缩前大约还能进行 {turns} 轮对话。'`; `card.bufferLive` en `'{tokens} tokens held back so there is room to summarize when the window fills.'`, zh `'预留 {tokens} 个词元，以便窗口填满时有空间进行摘要。'`
  - All zh: Simplified Chinese, current terms (Global Constraints). If unsure of a term, check it before using it.

- [ ] **Step 4:** `npm test` — expected PASS.

- [ ] **Step 5: Commit** — `git add src/categoryInfo.js src/strings.js tests/categoryInfo.test.js && git commit -m "feat: bilingual teaching content for each context category"`

- [ ] **Step 6: Hand the content to the user for review** (definitions, why-lines, examples) before Task 5 is reviewed; apply their edits.

---

### Task 5: CategoryCard UI and click wiring

**Files:**
- Create: `src/CategoryCard.jsx`
- Modify: `src/ContextGrid.jsx`, `src/ContextBreakdown.jsx`, `src/App.jsx`, `src/App.css`

**Interfaces:**
- Consumes: `CATEGORY_INFO`, `turnsRemaining` (Task 4); `CATEGORY_BY_KEY`, `fmtTokens` from `contextModel.js`; `useT`.
- Produces:
  - `ContextGrid` and `ContextBreakdown` gain prop `onSelect(key: string, anchor: DOMRect)`.
  - `CategoryCard({ catKey, anchor, breakdown, onClose })` — renders nothing when `catKey` is null.
  - `App.jsx` state: `const [openCat, setOpenCat] = useState(null)` holding `{ key, anchor } | null`.

- [ ] **Step 1: ContextGrid.** Add `data-cat-key={key}` to each tile; one delegated `onClick` on the grid container reads `e.target.dataset.catKey` and calls `onSelect(key, e.target.getBoundingClientRect())`. Remove the tiles' native `title`. Tiles get `cursor: pointer` and a hover brightness lift. (Tiles stay out of tab order — the rows are the keyboard path.)

- [ ] **Step 2: ContextBreakdown.** Each row becomes a `<button type="button" className="breakdown-row" data-cat-key={c.key}>` (preserve current grid layout/appearance; reset button styles) calling `onSelect(c.key, e.currentTarget.getBoundingClientRect())`. Add `t('card.hint')` as a small muted line under the header. Visible focus ring.

- [ ] **Step 3: CategoryCard.** Header: colour swatch, `t('cat.'+key)`, live `fmtTokens(tokens)` from `breakdown`. Two tabs (`role="tablist"`), default "What is it?", tab choice persists while the card stays open. "What is it?" shows `definition` + a `card.why`-labelled `why` line. "Example" shows `caption` then `example` in a `<pre>` (scrollable, `var(--code-bg)`); for `freeSpace` / `autocompactBuffer` show `card.freeLive` / `card.bufferLive` filled from live `breakdown` and `turnsRemaining`. Close on ✕ (`aria-label={t('card.close')}`), `Esc`, and `mousedown` outside the card **unless** the target is inside a `[data-cat-key]` element (Review Focus 2). Position: `position: fixed`, below the anchor if it fits else above, clamped 12 px inside the viewport; `max-width: 440px`; at `max-width: 480px` viewport it spans full width with 16 px gutters. Uses theme tokens (`--panel`, `--text`, `--muted`, `--border`) so it works in both themes.

- [ ] **Step 4: Wire into App.** Pass `onSelect={(key, anchor) => setOpenCat({ key, anchor })}` to both components; render `<CategoryCard catKey={openCat?.key} anchor={openCat?.anchor} breakdown={breakdown} onClose={() => setOpenCat(null)} />` next to `ContextRotToast`. Reset clears `openCat`.

- [ ] **Step 5: Verify in the running app** (`npm run dev` + Playwright):
  - Click a grid tile and a breakdown row for System prompt → card opens with the definition; Example tab shows the sample.
  - With the card open, click a different category → card swaps (Review Focus 2).
  - Esc, ✕ and outside click each close it; Tab to a row + Enter opens it.
  - Open Free space, click Ask LLM several times → header count and "turns" text update (Review Focus 4).
  - Switch to 中文 with the card open → text switches; scan for 令牌/代理 (Review Focus 5).
  - Dark theme screenshot; resize to 400 px and open a card near the right edge → fully visible (Review Focus 3).
  - `npm test` and `npm run build` pass.

- [ ] **Step 6: Commit** — `git add src/CategoryCard.jsx src/ContextGrid.jsx src/ContextBreakdown.jsx src/App.jsx src/App.css && git commit -m "feat(ui): click a category to see what it is and an example"`

---

### Task 6: Docs

**Files:** Modify `README.md` (one bullet on category cards); `git add docs/superpowers` (spec + this plan).

- [ ] **Step 1:** Add README bullet; commit — `git add README.md docs/superpowers && git commit -m "docs: teaching cards spec, plan, README"`
