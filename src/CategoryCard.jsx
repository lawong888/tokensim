// CategoryCard.jsx
// The "What is it? / Example" card that opens when a category is clicked in
// the grid or the Context Usage list. Owned by App (openCat state); grid and
// breakdown only report clicks. Live numbers come from the current breakdown,
// so the card updates while it stays open.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CATEGORY_BY_KEY, fmtTokens } from './contextModel'
import { CATEGORY_INFO, turnsRemaining } from './categoryInfo.js'
import { placeCard } from './cardPlacement.js'
import { shouldDismiss } from './cardDismiss.js'
import { useT } from './i18n'

export default function CategoryCard({ catKey, anchor, breakdown, onClose }) {
  const { t, lang } = useT()
  const ref = useRef(null)
  const [tab, setTab] = useState('what')
  const [pos, setPos] = useState(null)

  // The chosen tab persists while the card is open (even when it swaps to
  // another category); closing resets it.
  useEffect(() => {
    if (!catKey) { setTab('what'); setPos(null) }
  }, [catKey])

  // Measure, then place next to the anchor without leaving the viewport.
  useLayoutEffect(() => {
    if (!catKey || !anchor || !ref.current) return
    const height = ref.current.offsetHeight
    setPos(placeCard(anchor, { height }, { width: window.innerWidth, height: window.innerHeight }))
  }, [catKey, anchor, tab, lang])

  // Esc closes it; so does a press on empty page area (see cardDismiss.js —
  // presses on categories or controls keep it open).
  useEffect(() => {
    if (!catKey) return
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    const onDown = (e) => { if (shouldDismiss(e.target, ref.current)) onClose() }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [catKey, onClose])

  if (!catKey) return null
  const cat = CATEGORY_BY_KEY[catKey]
  const info = CATEGORY_INFO[catKey]
  const tokens = breakdown.find((c) => c.key === catKey)?.tokens ?? 0

  let live = null
  if (catKey === 'freeSpace') live = t('card.freeLive', { tokens: fmtTokens(tokens), turns: turnsRemaining(tokens) })
  if (catKey === 'autocompactBuffer') live = t('card.bufferLive', { tokens: fmtTokens(tokens) })

  return (
    <div
      ref={ref}
      className="category-card"
      role="dialog"
      aria-label={t('cat.' + catKey)}
      style={pos ? { top: pos.top, left: pos.left } : { top: 0, left: 0, visibility: 'hidden' }}
    >
      <div className="card-head">
        <span className="card-swatch" style={{ background: cat.color }} />
        <span className="card-title">{t('cat.' + catKey)}</span>
        <span className="card-tokens">{fmtTokens(tokens)} {t('unit.tokens')}</span>
        <button type="button" className="card-close" onClick={onClose} aria-label={t('card.close')}>✕</button>
      </div>

      <div className="card-tabs" role="tablist">
        {['what', 'example'].map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`card-tab ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            {t(id === 'what' ? 'card.whatIs' : 'card.example')}
          </button>
        ))}
      </div>

      <div className="card-body" role="tabpanel">
        {tab === 'what' ? (
          <>
            <p className="card-def">{info.definition[lang]}</p>
            <p className="card-why"><strong>{t('card.why')}</strong> {info.why[lang]}</p>
          </>
        ) : (
          <>
            <p className="card-caption">{info.caption[lang]}</p>
            {info.example ? <pre className="card-example">{info.example}</pre> : <p className="card-live">{live}</p>}
          </>
        )}
      </div>
    </div>
  )
}
