# UI teaching pass — category info cards, price emphasis, wording, zh terms

Branch: `ui-experiments` · Date: 2026-11-27 · Size: small change

## Intent
The simulator is used with newcomers right after a foundational lesson on tokens.
They can see *that* "System prompt" or "System tools" takes space, but not *what
those things are or look like*. This pass makes each category explain itself,
makes cost easier to read, and fixes wording/terminology.

## Goals
1. **Category info card (idea #4).** Clicking any category — a grid tile or a
   Context Usage row — opens one card with two tabs:
   - **What is it?** — plain-language definition (1–3 sentences) plus one
     "why it matters" line (e.g. "sent with *every* request, so it costs you
     on every turn").
   - **Example** — a short, realistic sample of what that content looks like.
2. **Price emphasis (idea #3).** Dollar amounts larger, bolder, tabular digits,
   full-contrast text colour; the labels around them muted. **Not red** (red
   is reserved for "danger": fullness ≥90 %, severe rot).
3. **Full wording (idea #5).** `req` → `requests`, `tok` → `tokens`.
4. **zh terminology (idea #6).**
   - 令牌 → **词元** everywhere (全国科技名词委 recommendation, Mar 2026).
   - 自定义代理 → **自定义智能体**.
   - 提示缓存 → **提示词缓存** (matches 系统提示词).
   - Keep 上下文窗口, 上下文腐烂.

5. **RMB pricing switch (added).** A `$ / ¥` toggle in the toolbar.
   - Display-only: model prices stay stored in USD; the toggle converts the
     billing pills and the In/Out price inputs (composes with the existing
     per-1M ↔ per-token conversion; editing a ¥ price converts back to USD).
   - Rate source **A**: Frankfurter (ECB reference rates, no key, CORS `*`)
     `https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY`.
     Cached in localStorage for 24 h. On failure, use the last cached rate,
     else the built-in fallback **6.66** (ECB 2026-11-26: 6.6602).
   - Shown as `1 USD = ¥6.66 · <date>`; the rate is editable (marks it
     "manual", remembered) and a ↻ button refetches the live rate.
   - Independent of language, but the first switch to 中文 selects ¥ if the
     user never chose a currency. Choice is remembered.
   - Google Finance rejected: no API, CORS-blocked, and the site is static
     (no backend). Server-side cron file (B) and fixed manual rate (C) were
     the alternatives considered.
   - Privacy note: each visitor's browser calls api.frankfurter.dev at most
     once per 24 h.
6. **`/tok` price-unit label** → `/token`, translated (`/词元`).

## Non-goals (parked by user for a re-think)
- Icons inside grid tiles / legend (idea #1).
- Context-rot dial (idea #2).
- A separate "detail level" setting — the two tabs replace it.

## Approaches considered (for #4)
- **A. One click → card with "What is it?" / "Example" tabs.** ✅ Chosen.
  Discoverable, works on touch, presenter and self-learner use the same gesture.
- B. Left-click = sample, right-click = definition. Rejected: invisible to
  newcomers, no touch support, hijacks the browser menu.
- C. Hover = definition, click = sample. Rejected: no hover on touch devices.

## Card behaviour
```
 ┌─ ⛁ System prompt ───────────────── ✕ ┐
 │ [ What is it? ]  [ Example ]          │
 │───────────────────────────────────────│
 │ The standing instructions the app     │
 │ gives the model before you type …     │
 │ Why it matters: resent on every       │
 │ request — 3.2k tokens each turn.      │
 └───────────────────────────────────────┘
```
- Opens on "What is it?" by default; remembers the last-used tab while open.
- Header shows the category colour swatch, name, and its **live** token count.
- Closes on ✕, `Esc`, or clicking outside; clicking another category swaps it.
- Tiles and rows get a pointer cursor + focus ring; rows are keyboard-activatable
  (Enter/Space). Replaces the native `title` tooltip on those elements.
- Narrow screens (~400 px): card becomes full-width.

## Content (one entry per category, all 10)
System prompt, System tools, MCP tools, Memory (CLAUDE.md), Custom agents,
Skills, Summary, Messages, Free space, Autocompact buffer.

Example tab guidance (builder drafts, user reviews):
- System prompt — a few lines of a generic agent system prompt.
- System tools / MCP tools — one tool's JSON schema (e.g. a `Read` tool; a
  GitHub `create_issue` tool), showing that *every* tool's schema is sent.
- Memory — a short CLAUDE.md snippet.
- Custom agents — an agent definition's frontmatter.
- Skills — a skill's name + description, noting only that line loads until used.
- Messages — a user turn, an assistant turn, and a tool result.
- Summary — a compacted summary paragraph.
- Free space / Autocompact buffer — a worked explanation using the live numbers
  (e.g. "room for ~N more turns").

Definitions are translated (en + zh). Code/JSON samples stay in English;
surrounding captions are translated.

## Constraints
- No new dependencies. Content lives in a new data module alongside
  `contextModel.js`; strings via existing `i18n.js`.
- Works in light and dark themes.
- Verify with `npm run build` (lint has no config).

## Left to the builder
Exact copy wording, card styling details, positioning mechanics.
