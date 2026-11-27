// cardPlacement.js
// Where to put the category info card relative to what was clicked: below the
// anchor if it fits, else above, always clamped inside the viewport. On narrow
// screens it spans the width with 16px gutters. Pure so it can be unit-tested.

const MARGIN = 12
const GAP = 8
const MAX_WIDTH = 440
const NARROW = 480
const GUTTER = 16

export function placeCard(anchor, card, viewport) {
  const narrow = viewport.width <= NARROW
  const width = narrow ? viewport.width - 2 * GUTTER : Math.min(MAX_WIDTH, viewport.width - 2 * MARGIN)
  const left = narrow
    ? GUTTER
    : Math.min(Math.max(anchor.left, MARGIN), viewport.width - width - MARGIN)

  const below = anchor.bottom + GAP
  const above = anchor.top - GAP - card.height
  let top
  if (below + card.height <= viewport.height - MARGIN) top = below
  else if (above >= MARGIN) top = above
  else top = MARGIN

  return { top, left, width }
}
