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
