import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { LangContext, makeT } from './i18n'
import { loadModels, saveModels, newModelId, cloneDefaults } from './models'
import {
  CURRENCY_SYMBOL,
  FALLBACK_USD_CNY,
  commitRate,
  fetchUsdCny,
  formatMoney,
  isFxStale,
  loadCurrency,
  loadFx,
  saveCurrency,
  saveFx,
} from './currency.js'
import TokenPlate from './TokenPlate'
import ContextGrid from './ContextGrid'
import ContextBreakdown from './ContextBreakdown'
import ContextConfigPanel from './ContextConfigPanel'
import { ContextRotBadge, ContextRotToast } from './ContextRot'
import CategoryCard from './CategoryCard'
import {
  computeBreakdown,
  computeRequestCost,
  compactMessages,
  compactSummarize,
  SUMMARY_LOSS_FRACTION,
  messageBudget,
  makeMessage,
  realisticProfile,
  rotSeverity,
  sumTokens,
} from './contextModel'
import './App.css'

const CONTEXT_SIZES = [
  { value: 8192, label: '8K' },
  { value: 32768, label: '32K' },
  { value: 128000, label: '128K' },
  { value: 200000, label: '200K' },
  { value: 400000, label: '400K' },
  { value: 500000, label: '500K' },
  { value: 1000000, label: '1M' },
]
const EMPTY_ROT = { events: 0, messagesLost: 0, tokensLost: 0, severity: 'none' }
const INITIAL_MODEL_ID = 'claude-sonnet'
const INITIAL_CONTEXT_SIZE = 200000
const INITIAL_INPUT_PRICE = 0.000003   // $3 / 1M
const INITIAL_OUTPUT_PRICE = 0.000015  // $15 / 1M

function App() {
  const [contextSize, setContextSize] = useState(200000)
  const [config, setConfig] = useState(realisticProfile)
  const [messages, setMessages] = useState([])
  const [inputTokenPrice, setInputTokenPrice] = useState(INITIAL_INPUT_PRICE)
  const [outputTokenPrice, setOutputTokenPrice] = useState(INITIAL_OUTPUT_PRICE)
  const [selectedModelId, setSelectedModelId] = useState(INITIAL_MODEL_ID)
  const [priceUnit, setPriceUnit] = useState('per1m') // 'per1m' | 'token'
  const [models, setModels] = useState(loadModels)
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('tokensim.theme') || 'light' } catch { return 'light' }
  })
  const [sessionTotalCost, setSessionTotalCost] = useState(0)
  const [lastRequestCost, setLastRequestCost] = useState(0)
  const [sessionCacheSaved, setSessionCacheSaved] = useState(0)
  const [cachingEnabled, setCachingEnabled] = useState(false)
  const [autoCompact, setAutoCompact] = useState(true)
  const [totalTokensGenerated, setTotalTokensGenerated] = useState(0)
  const [requestCount, setRequestCount] = useState(0)
  const [autoAsk, setAutoAsk] = useState(false)
  const [isSendingRequest, setIsSendingRequest] = useState(false)
  const [rot, setRot] = useState(EMPTY_ROT)
  const [toast, setToast] = useState(null)
  const [muted, setMuted] = useState(false)
  const [lang, setLang] = useState('en')
  const t = useMemo(() => makeT(lang), [lang])
  // Which category's info card is open: { key, anchor: DOMRect } | null.
  const [openCat, setOpenCat] = useState(null)
  const selectCategory = useCallback((key, anchor) => setOpenCat({ key, anchor }), [])
  const closeCategory = useCallback(() => setOpenCat(null), [])
  // Display currency. Prices stay stored in USD; ¥ is a display conversion.
  const [currency, setCurrency] = useState(() => loadCurrency() ?? 'USD')
  const [fx, setFx] = useState(
    () => loadFx() ?? { rate: FALLBACK_USD_CNY, date: null, source: 'fallback', fetchedAt: 0 },
  )

  // Refs let the async ask/auto flow read the latest values without
  // recreating the (stable) askLLM callback and resetting the interval.
  const messagesRef = useRef(messages)
  const configRef = useRef(config)
  const contextSizeRef = useRef(contextSize)
  const inputPriceRef = useRef(inputTokenPrice)
  const outputPriceRef = useRef(outputTokenPrice)
  const mutedRef = useRef(muted)
  const toastIdRef = useRef(0)
  const beepCtxRef = useRef(null)
  const cachingRef = useRef(cachingEnabled)
  const cacheWarmRef = useRef(false)
  const autoCompactRef = useRef(autoCompact)

  useEffect(() => { configRef.current = config }, [config])
  useEffect(() => { contextSizeRef.current = contextSize }, [contextSize])
  useEffect(() => { inputPriceRef.current = inputTokenPrice }, [inputTokenPrice])
  useEffect(() => { outputPriceRef.current = outputTokenPrice }, [outputTokenPrice])
  useEffect(() => { mutedRef.current = muted }, [muted])
  useEffect(() => { cachingRef.current = cachingEnabled }, [cachingEnabled])
  useEffect(() => { autoCompactRef.current = autoCompact }, [autoCompact])
  // Changing the overhead (or toggling caching) invalidates the cached prefix,
  // so the next billed request pays a fresh cache write.
  useEffect(() => { cacheWarmRef.current = false }, [config, cachingEnabled])

  // Short warning tone via Web Audio — no asset file needed. The AudioContext
  // is created lazily on first use (which follows a user click, satisfying
  // browser autoplay policies).
  const playBeep = useCallback(() => {
    if (mutedRef.current) return
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return
      const ctx = beepCtxRef.current || (beepCtxRef.current = new Ctx())
      if (ctx.state === 'suspended') ctx.resume()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'square'
      osc.frequency.value = 660
      const t = ctx.currentTime
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.2, t + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
      osc.start(t)
      osc.stop(t + 0.2)
    } catch {
      /* audio is a nice-to-have; ignore failures */
    }
  }, [])

  const commitMessages = useCallback((next) => {
    messagesRef.current = next
    setMessages(next)
  }, [])

  // Compact the message list to fit `budget`. Auto-Compact ON summarizes the
  // oldest turns into a small summary (mild, discounted rot); OFF hard-drops
  // them (full rot). Returns { kept, loss } where loss describes what to warn.
  const compactFor = useCallback((combined, budget) => {
    if (autoCompactRef.current) {
      const { kept, lostTokens, summarizedCount } = compactSummarize(combined, budget)
      if (summarizedCount > 0) {
        return {
          kept,
          loss: {
            mode: 'summary',
            count: summarizedCount,
            rotTokens: Math.round(lostTokens * SUMMARY_LOSS_FRACTION),
            freedTokens: lostTokens,
          },
        }
      }
      return { kept, loss: null }
    }
    const { kept, dropped } = compactMessages(combined, budget)
    if (dropped.length) {
      const tokens = sumTokens(dropped)
      return { kept, loss: { mode: 'drop', count: dropped.length, rotTokens: tokens, freedTokens: tokens } }
    }
    return { kept, loss: null }
  }, [])

  // Record a context-loss/compaction event: accrue rot, flash a toast, beep.
  const handleLoss = useCallback((loss) => {
    setRot((prev) => {
      const merged = {
        events: prev.events + 1,
        messagesLost: prev.messagesLost + loss.count,
        tokensLost: prev.tokensLost + loss.rotTokens,
      }
      return { ...merged, severity: rotSeverity(merged) }
    })
    const id = ++toastIdRef.current
    setToast({ id, mode: loss.mode, count: loss.count, tokens: loss.freedTokens })
    setTimeout(() => setToast((t) => (t && t.id === id ? null : t)), 3500)
    playBeep()
  }, [playBeep])

  // Append messages, run autocompact against the message budget, and
  // optionally bill the completed request.
  const addTurn = useCallback((newMsgs, bill) => {
    setTotalTokensGenerated((p) => p + sumTokens(newMsgs))
    const combined = [...messagesRef.current, ...newMsgs]
    const budget = messageBudget(configRef.current, contextSizeRef.current)
    const { kept, loss } = compactFor(combined, budget)
    commitMessages(kept)
    if (loss) handleLoss(loss)
    if (bill) {
      const newOutputTokens = sumTokens(newMsgs.filter((m) => m.role === 'assistant'))
      const { cost, cacheSaved } = computeRequestCost({
        config: configRef.current,
        messages: kept,
        newOutputTokens,
        inputPrice: inputPriceRef.current,
        outputPrice: outputPriceRef.current,
        caching: cachingRef.current,
        cacheWarm: cacheWarmRef.current,
      })
      if (cachingRef.current) cacheWarmRef.current = true // prefix now cached → reads
      setLastRequestCost(cost)
      setSessionTotalCost((p) => p + cost)
      setSessionCacheSaved((p) => p + cacheSaved)
      setRequestCount((p) => p + 1)
    }
  }, [commitMessages, compactFor, handleLoss])

  const askLLM = useCallback(() => {
    setIsSendingRequest(true)
    setTimeout(() => setIsSendingRequest(false), 500)

    // User turn now...
    addTurn([makeMessage('user')], false)

    // ...assistant (sometimes with a bulky tool result) shortly after.
    setTimeout(() => {
      const resp = []
      if (Math.random() < 0.5) resp.push(makeMessage('tool'))
      resp.push(makeMessage('assistant'))
      addTurn(resp, true)
    }, 500)
  }, [addTurn])

  // Restore the full initial start configuration — overhead profile, window
  // size, prices, an empty conversation, and all counters/rot state.
  const resetSimulation = () => {
    setAutoAsk(false)
    setOpenCat(null)
    setConfig(realisticProfile())
    setContextSize(INITIAL_CONTEXT_SIZE)
    setInputTokenPrice(INITIAL_INPUT_PRICE)
    setOutputTokenPrice(INITIAL_OUTPUT_PRICE)
    setSelectedModelId(INITIAL_MODEL_ID)
    setPriceUnit('per1m')
    setCachingEnabled(false)
    setAutoCompact(true)
    commitMessages([]) // clear the conversation completely
    setRot(EMPTY_ROT)
    setToast(null)
    setSessionTotalCost(0)
    setLastRequestCost(0)
    setSessionCacheSaved(0)
    setRequestCount(0)
    setTotalTokensGenerated(0)
  }

  // Growing overhead (more MCP/tools/memory) or a smaller window shrinks the
  // message budget — which can evict conversation even without a new turn.
  useEffect(() => {
    const budget = messageBudget(config, contextSize)
    if (sumTokens(messagesRef.current) > budget) {
      const { kept, loss } = compactFor(messagesRef.current, budget)
      commitMessages(kept)
      if (loss) handleLoss(loss)
    }
  }, [config, contextSize, commitMessages, compactFor, handleLoss])

  // Auto Ask LLM.
  useEffect(() => {
    if (!autoAsk) return
    const interval = setInterval(askLLM, 1000)
    return () => clearInterval(interval)
  }, [autoAsk, askLLM])

  // Apply theme to <html> and persist it.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('tokensim.theme', theme) } catch { /* ignore */ }
  }, [theme])
  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))

  // ── Currency + exchange rate ──────────────────────────────────────────
  const refreshFx = useCallback(() => {
    fetchUsdCny()
      .then((next) => { setFx(next); saveFx(next) })
      .catch(() => { /* keep the cached or fallback rate */ })
  }, [])
  // Fetch at most once per 24h; a manual rate is never overwritten automatically.
  useEffect(() => {
    if (fx.source !== 'manual' && isFxStale(fx, Date.now())) refreshFx()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const toggleCurrency = () => {
    const next = currency === 'USD' ? 'CNY' : 'USD'
    setCurrency(next)
    saveCurrency(next) // only an explicit toggle is remembered
  }
  // The rate box holds a draft; only a committed, changed, positive value
  // becomes a manual rate (so typing doesn't stop the daily refresh).
  const [rateDraft, setRateDraft] = useState(() => String(fx.rate))
  useEffect(() => { setRateDraft(String(fx.rate)) }, [fx.rate])
  const commitRateDraft = () => {
    const r = commitRate(rateDraft, fx.rate)
    if (r === null) setRateDraft(String(fx.rate))
    else setManualRate(r)
  }
  const setManualRate = (rate) => {
    const next = { rate, date: null, source: 'manual', fetchedAt: Date.now() }
    setFx(next)
    saveFx(next)
  }
  // Until the user picks a currency, it follows the language (中文 → ¥).
  const toggleLang = () => {
    const nextLang = lang === 'en' ? 'zh' : 'en'
    setLang(nextLang)
    if (loadCurrency() === null) setCurrency(nextLang === 'zh' ? 'CNY' : 'USD')
  }
  const money = (usd) => formatMoney(usd, currency, fx.rate)

  // Selecting a model sets its price + context window; overhead config stays.
  const applyModel = (id) => {
    const m = models.find((x) => x.id === id)
    if (!m) return
    setSelectedModelId(id)
    setInputTokenPrice(m.inPer1M / 1e6)
    setOutputTokenPrice(m.outPer1M / 1e6)
    setContextSize(m.window)
  }

  // ── Editable, persisted model registry ────────────────────────────────
  const persistModels = (next) => {
    setModels(next)
    saveModels(next)
  }
  const applyModelObj = (m) => {
    setSelectedModelId(m.id)
    setInputTokenPrice(m.inPer1M / 1e6)
    setOutputTokenPrice(m.outPer1M / 1e6)
    setContextSize(m.window)
  }
  const addModel = () => {
    const name = window.prompt(t('model.namePrompt'), t('model.newName'))
    if (!name) return
    const m = {
      id: newModelId(),
      name,
      window: contextSize,
      inPer1M: inputTokenPrice * 1e6,
      outPer1M: outputTokenPrice * 1e6,
    }
    persistModels([...models, m])
    setSelectedModelId(m.id)
  }
  const saveModel = () => {
    persistModels(
      models.map((m) =>
        m.id === selectedModelId
          ? { ...m, window: contextSize, inPer1M: inputTokenPrice * 1e6, outPer1M: outputTokenPrice * 1e6 }
          : m,
      ),
    )
  }
  const deleteModel = () => {
    if (models.length <= 1) return
    const next = models.filter((m) => m.id !== selectedModelId)
    persistModels(next)
    applyModelObj(next[0])
  }
  const resetModels = () => {
    const next = cloneDefaults()
    persistModels(next)
    applyModelObj(next.find((x) => x.id === INITIAL_MODEL_ID) || next[0])
  }

  // Prices are stored per-token in USD but shown per-1M by default (how
  // they're quoted), optionally converted to ¥. fromDisplayPrice is the exact
  // inverse, so editing a ¥ price stores the equivalent USD.
  const displayRate = currency === 'CNY' ? fx.rate : 1
  const toDisplayPrice = (perToken) =>
    priceUnit === 'per1m' ? +(perToken * 1e6 * displayRate).toFixed(4) : perToken * displayRate
  const fromDisplayPrice = (shown) => (priceUnit === 'per1m' ? shown / 1e6 : shown) / displayRate
  const priceStep = priceUnit === 'per1m' ? 0.01 : 0.000001
  const priceUnitLabel = t(priceUnit === 'per1m' ? 'unit.per1m' : 'unit.perToken')
  const sym = CURRENCY_SYMBOL[currency]
  const fxNote =
    fx.source === 'manual' ? t('fx.manual')
    : fx.source === 'fallback' ? t('fx.fallback')
    : t('fx.asOf', { date: fx.date })

  const breakdown = computeBreakdown(config, messages, contextSize)

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      <div className="app">
        <header className="app-header">
          <div className="app-title">
            <h1>{t('app.title')}</h1>
            <span className="subtitle">{t('app.subtitleA')} <code>/context</code>{t('app.subtitleB')}</span>
          </div>
          <ContextRotBadge rot={rot} />
        </header>

        <div className="dashboard">
          {/* LEFT: interactive configuration (scrolls if tall) */}
          <ContextConfigPanel config={config} setConfig={setConfig} />

          {/* RIGHT: the /context view */}
          <div className="context-view">
            <div className="context-top">
              <ContextGrid
                breakdown={breakdown}
                total={contextSize}
                isSendingRequest={isSendingRequest}
                onSelect={selectCategory}
              />
              <ContextBreakdown breakdown={breakdown} total={contextSize} onSelect={selectCategory} />
            </div>

            {/* Cost impact sits between the window and the conversation so it's
                visible on every Ask LLM. */}
            <div className="billing-pills mid">
              <span className="pill current" title={t('bill.currentTip')}>
                <span className="pill-label">{t('bill.current')}</span>
                <span className="pill-value">{money(lastRequestCost)}</span>
              </span>
              <span className="pill session" title={t('bill.sessionTip')}>
                <span className="pill-label">{t('bill.session')}</span>
                <span className="pill-value">{money(sessionTotalCost)}</span>
                <span className="pill-label">· {requestCount} {t(requestCount === 1 ? 'bill.reqOne' : 'bill.req')}</span>
              </span>
              {cachingEnabled && (
                <span className="pill saved" title={t('bill.savedTip')}>
                  <span className="pill-label">{t('bill.saved')}</span>
                  <span className="pill-value">{money(sessionCacheSaved)}</span>
                </span>
              )}
              <span className="pill tokens" title={t('bill.tokensTip')}>
                <span className="pill-value">{totalTokensGenerated.toLocaleString()}</span>
                <span className="pill-label">{t('bill.tok')}</span>
              </span>
            </div>

            <TokenPlate messages={messages} isSendingRequest={isSendingRequest} />
          </div>
        </div>

        {/* Bottom strip: toolbar + language toggle */}
        <div className="bottom-strip">
          <div className="toolbar">
            <label className="ctl">
              {t('ctl.model')}
              <select value={selectedModelId} onChange={(e) => applyModel(e.target.value)}>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
            <button className="icon-btn" onClick={addModel} title={t('model.add')}>＋</button>
            <button className="icon-btn" onClick={saveModel} title={t('model.save')}>💾</button>
            <button className="icon-btn" onClick={deleteModel} disabled={models.length <= 1} title={t('model.delete')}>🗑</button>
            <button className="icon-btn" onClick={resetModels} title={t('model.reset')}>↺</button>
            <label className="ctl">
              {t('ctl.window')}
              <select value={contextSize} onChange={(e) => setContextSize(Number(e.target.value))}>
                {CONTEXT_SIZES.map((size) => (
                  <option key={size.value} value={size.value}>{size.label}</option>
                ))}
              </select>
            </label>
            <label className="ctl">
              {t('ctl.inPrice', { sym })}
              <input
                type="number"
                step={priceStep}
                min="0"
                value={toDisplayPrice(inputTokenPrice)}
                onChange={(e) => setInputTokenPrice(fromDisplayPrice(Number(e.target.value)))}
                className="price-input"
              />
            </label>
            <label className="ctl">
              {t('ctl.outPrice', { sym })}
              <input
                type="number"
                step={priceStep}
                min="0"
                value={toDisplayPrice(outputTokenPrice)}
                onChange={(e) => setOutputTokenPrice(fromDisplayPrice(Number(e.target.value)))}
                className="price-input"
              />
            </label>
            <button
              className="unit-btn"
              onClick={() => setPriceUnit((u) => (u === 'per1m' ? 'token' : 'per1m'))}
              title={t('ctl.priceUnitTip')}
            >
              {priceUnitLabel}
            </button>
            <button className="currency-btn" onClick={toggleCurrency} title={t('ctl.currencyTip')}>
              {currency === 'USD' ? '$ → ¥' : '¥ → $'}
            </button>
            {currency === 'CNY' && (
              <span className="ctl fx-ctl">
                {t('fx.label')}
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  value={rateDraft}
                  onChange={(e) => setRateDraft(e.target.value)}
                  onBlur={commitRateDraft}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                  className="price-input fx-input"
                  title={t('fx.rateTip')}
                />
                <span className="fx-note">{fxNote}</span>
                <button className="icon-btn" onClick={refreshFx} title={t('fx.refreshTip')}>↻</button>
              </span>
            )}
            <button className="btn-ask" onClick={askLLM} disabled={autoAsk}>{t('ctl.ask')}</button>
            <label className="ctl auto-toggle">
              <input type="checkbox" checked={autoAsk} onChange={(e) => setAutoAsk(e.target.checked)} />
              {t('ctl.auto')}
            </label>
            <label className="ctl auto-toggle" title={t('ctl.autocompactTip')}>
              <input type="checkbox" checked={autoCompact} onChange={(e) => setAutoCompact(e.target.checked)} />
              {t('ctl.autocompact')}
            </label>
            <label className="ctl auto-toggle" title={t('ctl.cacheTip')}>
              <input type="checkbox" checked={cachingEnabled} onChange={(e) => setCachingEnabled(e.target.checked)} />
              {t('ctl.cache')}
            </label>
            <button className="btn-reset" onClick={resetSimulation}>{t('ctl.reset')}</button>
            <button
              className={`mute-btn ${muted ? 'muted' : ''}`}
              onClick={() => setMuted((m) => !m)}
              title={t('ctl.muteTip')}
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
          <div className="app-actions">
            <button className="theme-btn" onClick={toggleTheme} title={t('ctl.themeTip')}>
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
            <button
              className="lang-btn"
              onClick={toggleLang}
              title="Language / 语言"
            >
              🌐 {t('lang.switch')}
            </button>
          </div>
        </div>

        <ContextRotToast toast={toast} />
        <CategoryCard
          catKey={openCat?.key ?? null}
          anchor={openCat?.anchor}
          breakdown={breakdown}
          onClose={closeCategory}
        />
      </div>
    </LangContext.Provider>
  )
}

export default App
