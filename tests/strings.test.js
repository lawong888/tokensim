import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STRINGS, BANNED_ZH } from '../src/strings.js'

test('every en key has a zh value', () => {
  const missing = Object.keys(STRINGS.en).filter((k) => !STRINGS.zh[k])
  assert.deepEqual(missing, [])
})

test('zh uses current terminology', () => {
  const offenders = Object.entries(STRINGS.zh).filter(([, v]) => BANNED_ZH.some((b) => v.includes(b)))
  assert.deepEqual(offenders, [])
})

test('billing uses full words', () => {
  assert.equal(STRINGS.en['bill.req'], 'requests')
  assert.equal(STRINGS.en['bill.tok'], 'tokens')
  assert.equal(STRINGS.zh['bill.tok'], '词元')
  assert.equal(STRINGS.zh['unit.tokens'], '个词元')
  assert.equal(STRINGS.zh['cat.customAgents'], '自定义智能体')
})

test('price controls are currency-aware and unabbreviated', () => {
  assert.equal(STRINGS.en['ctl.inPrice'], 'In {sym}')
  assert.equal(STRINGS.zh['ctl.outPrice'], '输出 {sym}')
  assert.equal(STRINGS.en['unit.perToken'], '/token')
  assert.equal(STRINGS.zh['unit.perToken'], '/词元')
  assert.equal(STRINGS.zh['unit.per1m'], '/百万词元')
  for (const k of ['ctl.currencyTip', 'fx.label', 'fx.asOf', 'fx.manual', 'fx.fallback', 'fx.refreshTip']) {
    assert.ok(STRINGS.en[k] && STRINGS.zh[k], k)
  }
})

test('a single request is singular', () => {
  assert.equal(STRINGS.en['bill.reqOne'], 'request')
  assert.equal(STRINGS.zh['bill.reqOne'], '次请求')
})

test('card label punctuation follows each language', () => {
  assert.equal(STRINGS.en['card.why'], 'Why it matters:')
  assert.equal(STRINGS.zh['card.why'], '为什么重要：')
})
