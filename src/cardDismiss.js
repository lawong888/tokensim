// cardDismiss.js
// Should a pointer press outside the info card close it? Only presses on empty
// page area do. Presses on another category swap the card, and presses on
// controls (Ask LLM, sliders, toggles) leave it open so a learner can change
// something and watch the card's live numbers update. Esc and ✕ always close.

const KEEP_OPEN = '[data-cat-key], button, input, select, textarea, label'

export function shouldDismiss(target, cardEl) {
  if (cardEl?.contains(target)) return false
  if (target?.closest?.(KEEP_OPEN)) return false
  return true
}
