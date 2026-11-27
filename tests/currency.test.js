import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  parseFxResponse,
  isFxStale,
  formatMoney,
  convertUsd,
  fetchUsdCny,
  FALLBACK_USD_CNY,
  FX_TTL_MS,
} from '../src/currency.js'

const SAMPLE = { amount: 1, base: 'USD', date: '2026-11-26', rates: { CNY: 6.6602 } }

test('parseFxResponse accepts a Frankfurter payload', () => {
  assert.deepEqual(parseFxResponse(SAMPLE), { rate: 6.6602, date: '2026-11-26' })
})

test('parseFxResponse rejects bad shapes', () => {
  assert.throws(() => parseFxResponse({ date: '2026-11-26' }))
  assert.throws(() => parseFxResponse({ date: '2026-11-26', rates: { CNY: 0 } }))
  assert.throws(() => parseFxResponse({ date: '2026-11-26', rates: { CNY: '6.6' } }))
  assert.throws(() => parseFxResponse(null))
})

test('isFxStale uses a 24h window', () => {
  assert.equal(FX_TTL_MS, 86_400_000)
  assert.equal(isFxStale(null, 0), true)
  assert.equal(isFxStale({ fetchedAt: 0 }, 86_399_999), false)
  assert.equal(isFxStale({ fetchedAt: 0 }, 86_400_000), true)
})

test('formatMoney renders USD and CNY', () => {
  assert.equal(formatMoney(0.01, 'USD', 6.66), '$0.010000')
  assert.equal(formatMoney(0.01, 'CNY', 6.66), '¥0.066600')
  assert.equal(formatMoney(-0.001, 'USD', 6.66), '-$0.001000')
})

test('convertUsd round-trips through the rate', () => {
  assert.equal(convertUsd(3, 'USD', 6.66), 3)
  assert.ok(Math.abs(convertUsd(3, 'CNY', 6.66) - 19.98) < 1e-9)
})

test('fallback rate is the ECB 2026-11-26 rounding', () => {
  assert.equal(FALLBACK_USD_CNY, 6.66)
})

test('fetchUsdCny rejects on HTTP error', async () => {
  await assert.rejects(fetchUsdCny(async () => ({ ok: false, status: 503 })))
})

test('fetchUsdCny resolves with an ecb-sourced rate', async () => {
  const fx = await fetchUsdCny(async () => ({ ok: true, json: async () => SAMPLE }))
  assert.equal(fx.rate, 6.6602)
  assert.equal(fx.date, '2026-11-26')
  assert.equal(fx.source, 'ecb')
  assert.equal(typeof fx.fetchedAt, 'number')
})

test('commitRate only accepts a positive, changed rate', async () => {
  const { commitRate } = await import('../src/currency.js')
  assert.equal(commitRate('7.1', 6.6602), 7.1)
  assert.equal(commitRate(' 7.2 ', 6.6602), 7.2)
  assert.equal(commitRate('6.6602', 6.6602), null)
  assert.equal(commitRate('', 6.6602), null)
  assert.equal(commitRate('0', 6.6602), null)
  assert.equal(commitRate('abc', 6.6602), null)
})
