// i18n.js
// Tiny translation layer: a flat string table per language, a makeT(lang)
// helper with {var} interpolation, and a React context so any component can
// call t() without prop drilling. Add a language by adding a block to STRINGS.

import { createContext, useContext } from 'react'
import { STRINGS } from './strings.js'

export { STRINGS }

export function makeT(lang) {
  const table = STRINGS[lang] || STRINGS.en
  return function t(key, vars) {
    let s = table[key]
    if (s === undefined) s = STRINGS.en[key]
    if (s === undefined) return key
    if (vars) {
      for (const k in vars) s = s.split(`{${k}}`).join(String(vars[k]))
    }
    return s
  }
}

export const LangContext = createContext({ lang: 'en', setLang: () => {}, t: makeT('en') })

export function useT() {
  return useContext(LangContext)
}
