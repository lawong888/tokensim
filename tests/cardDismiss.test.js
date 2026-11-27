import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shouldDismiss } from '../src/cardDismiss.js'

// Minimal DOM stand-ins: closest(selector) returns a truthy element when the
// target sits inside something matching the selector.
const el = (matches = []) => ({
  closest: (sel) => (sel.split(',').some((s) => matches.includes(s.trim())) ? {} : null),
})
const card = (inside) => ({ contains: (t) => inside.includes(t) })

test('a press inside the card keeps it open', () => {
  const t = el()
  assert.equal(shouldDismiss(t, card([t])), false)
})

test('a press on another category keeps it open (the click swaps it)', () => {
  assert.equal(shouldDismiss(el(['[data-cat-key]']), card([])), false)
})

test('a press on a control (e.g. Ask LLM, a slider) keeps it open', () => {
  assert.equal(shouldDismiss(el(['button']), card([])), false)
  assert.equal(shouldDismiss(el(['input']), card([])), false)
  assert.equal(shouldDismiss(el(['select']), card([])), false)
})

test('a press on empty page area closes it', () => {
  assert.equal(shouldDismiss(el(), card([])), true)
})
