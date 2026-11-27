import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CATEGORIES } from '../src/contextModel.js'
import { CATEGORY_INFO, AVG_TURN_TOKENS, turnsRemaining } from '../src/categoryInfo.js'
import { STRINGS, BANNED_ZH } from '../src/strings.js'

const LIVE_ONLY = ['freeSpace', 'autocompactBuffer']

test('every category has teaching content', () => {
  for (const { key } of CATEGORIES) {
    const info = CATEGORY_INFO[key]
    assert.ok(info, `missing ${key}`)
    for (const field of ['definition', 'why', 'caption']) {
      assert.ok(info[field]?.en?.trim(), `${key}.${field}.en`)
      assert.ok(info[field]?.zh?.trim(), `${key}.${field}.zh`)
    }
  }
})

test('examples exist for content categories', () => {
  for (const { key } of CATEGORIES) {
    const ex = CATEGORY_INFO[key].example
    if (LIVE_ONLY.includes(key)) assert.equal(ex, null, key)
    else assert.ok(typeof ex === 'string' && ex.trim(), key)
  }
})

test('zh teaching text uses current terminology', () => {
  const offenders = []
  for (const [key, info] of Object.entries(CATEGORY_INFO)) {
    for (const field of ['definition', 'why', 'caption']) {
      if (BANNED_ZH.some((b) => info[field].zh.includes(b))) offenders.push(`${key}.${field}`)
    }
  }
  assert.deepEqual(offenders, [])
})

test('turnsRemaining', () => {
  assert.equal(AVG_TURN_TOKENS, 2188)
  assert.equal(turnsRemaining(21880), 10)
  assert.equal(turnsRemaining(0), 0)
  assert.equal(turnsRemaining(-5), 0)
})

test('card strings exist in both languages', () => {
  for (const k of ['card.whatIs', 'card.example', 'card.why', 'card.close', 'card.hint', 'card.freeLive', 'card.bufferLive']) {
    assert.ok(STRINGS.en[k] && STRINGS.zh[k], k)
  }
})

const PROSE = ['definition', 'why', 'caption']
const CJK = /[一-鿿]/

test('English prose has no Chinese characters', () => {
  const offenders = []
  for (const [key, info] of Object.entries(CATEGORY_INFO)) {
    for (const f of PROSE) if (CJK.test(info[f].en)) offenders.push(`${key}.${f}`)
  }
  assert.deepEqual(offenders, [])
})

test('summary card treats lost detail as one cause of context rot, not its start', () => {
  const why = CATEGORY_INFO.summary.why
  assert.doesNotMatch(why.en, /starts/)
  assert.match(why.en, /fills up/)
  assert.match(why.zh, /填满/)
})

test('MCP example uses the tool name Claude Code shows in /context', () => {
  assert.match(CATEGORY_INFO.mcpTools.example, /"mcp__github__create_issue"/)
})

test('Chinese prose uses Chinese quotation marks', () => {
  const offenders = []
  for (const [key, info] of Object.entries(CATEGORY_INFO)) {
    for (const f of PROSE) if (info[f].zh.includes('"')) offenders.push(`${key}.${f}`)
  }
  for (const [k, v] of Object.entries(STRINGS.zh)) if (v.includes('"')) offenders.push(k)
  assert.deepEqual(offenders, [])
})
