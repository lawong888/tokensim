// currency.js
// USD ↔ CNY display conversion. Prices are always STORED in USD; this module
// only converts for display. The live rate comes from Frankfurter (ECB daily
// reference rates — no key, CORS-enabled), cached 24h in localStorage, with a
// built-in fallback so the app works offline. React-free so it's unit-testable.

export const FALLBACK_USD_CNY = 6.66 // ECB 2026-11-26: 6.6602
export const FX_URL = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY'
export const FX_TTL_MS = 86_400_000 // ECB publishes once per working day

export const CURRENCY_SYMBOL = { USD: '$', CNY: '¥' }

const FX_KEY = 'tokensim.fx.v1'
const CURRENCY_KEY = 'tokensim.currency.v1'

export function parseFxResponse(json) {
  const rate = json?.rates?.CNY
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
    throw new Error('FX response has no valid CNY rate')
  }
  if (typeof json.date !== 'string') throw new Error('FX response has no date')
  return { rate, date: json.date }
}

export function isFxStale(fx, now) {
  return !fx || now - fx.fetchedAt >= FX_TTL_MS
}

export async function fetchUsdCny(fetchImpl = fetch) {
  const res = await fetchImpl(FX_URL)
  if (!res.ok) throw new Error(`FX request failed (${res.status})`)
  const { rate, date } = parseFxResponse(await res.json())
  return { rate, date, source: 'ecb', fetchedAt: Date.now() }
}

// The rate box is edited as a draft string and committed on blur/Enter, so a
// half-typed value never becomes the rate. Returns the new rate, or null to
// keep the current one (empty, non-numeric, ≤ 0, or unchanged).
export function commitRate(draft, current) {
  const text = String(draft).trim()
  const n = Number(text)
  if (text === '' || !Number.isFinite(n) || n <= 0 || n === current) return null
  return n
}

export function convertUsd(usd, currency, rate) {
  return currency === 'CNY' ? usd * rate : usd
}

export function formatMoney(usd, currency, rate, digits = 6) {
  const v = convertUsd(usd, currency, rate)
  const sign = v < 0 ? '-' : ''
  return `${sign}${CURRENCY_SYMBOL[currency]}${Math.abs(v).toFixed(digits)}`
}

// ── Persistence (storage may be unavailable — degrade gracefully) ───────
export function loadFx() {
  try {
    const fx = JSON.parse(localStorage.getItem(FX_KEY))
    if (fx && typeof fx.rate === 'number' && fx.rate > 0) return fx
  } catch {
    /* ignore */
  }
  return null
}

export function saveFx(fx) {
  try {
    localStorage.setItem(FX_KEY, JSON.stringify(fx))
  } catch {
    /* ignore */
  }
}

export function loadCurrency() {
  try {
    const c = localStorage.getItem(CURRENCY_KEY)
    return c === 'USD' || c === 'CNY' ? c : null
  } catch {
    return null
  }
}

export function saveCurrency(c) {
  try {
    localStorage.setItem(CURRENCY_KEY, c)
  } catch {
    /* ignore */
  }
}
