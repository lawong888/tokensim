import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placeCard } from '../src/cardPlacement.js'

const VP = { width: 1400, height: 900 }
const CARD = { height: 200 }

test('opens below the anchor when there is room', () => {
  const p = placeCard({ top: 100, bottom: 120, left: 50 }, CARD, VP)
  assert.deepEqual(p, { top: 128, left: 50, width: 440 })
})

test('flips above the anchor near the bottom edge', () => {
  const p = placeCard({ top: 800, bottom: 820, left: 50 }, CARD, VP)
  assert.equal(p.top, 592)
})

test('clamps inside the right edge', () => {
  const p = placeCard({ top: 100, bottom: 120, left: 1300 }, CARD, VP)
  assert.equal(p.left, 1400 - 440 - 12)
})

test('goes full width with 16px gutters on narrow screens', () => {
  const p = placeCard({ top: 100, bottom: 120, left: 300 }, CARD, { width: 400, height: 800 })
  assert.equal(p.left, 16)
  assert.equal(p.width, 368)
})

test('pins to the top margin when it fits neither below nor above', () => {
  const p = placeCard({ top: 400, bottom: 420, left: 50 }, { height: 880 }, VP)
  assert.equal(p.top, 12)
})
