import {GeoMatrix} from './components/GeoMatrix'
import {useEffect, useMemo, useRef, useState} from 'react'
import {dictionaries, readLanguage, saveLanguage, type Language} from './i18n'
import {trackEvent} from './lib/analytics'
import {HOME_FAQS, HOME_NAV_LABEL, SEO_ROUTES, normalizePathname, resolveSeoRoute} from './lib/seoRoutes'
import {Header} from './components/Header'
import {EarlyAccessModal} from './components/EarlyAccessModal'
import {ImportPanel} from './components/ImportPanel'
import {FilterAndPeriodPanel} from './components/FilterAndPeriodPanel'
import {WeightEditorPanel} from './components/WeightEditorPanel'
import {ResultsAndExportPanel} from './components/ResultsAndExportPanel'
import {defaultFilters, filterOrders, fulfillmentCoverage, periodDates} from './lib/filterOrders'
import {calculateWeights, emptyWeights, exportBlockers, parseMilligrams} from './lib/weightCalculator'
import {sampleBands, sampleCsv, samplePrimary} from './lib/sampleData'
import {regime} from './lib/zsvr'
import CsvWorker from './lib/csvWorker?worker&inline'
import type {ImportRequest, ImportResponse} from './lib/csvWorker'
import type {Order, Period, Source, Weights} from './lib/types'

type Import = {orders: Order[]; source: Source; id: number}

function readCurrentPathname(): string {
  if (typeof window === 'undefined') return '/'
  return normalizePathname(window.location.pathname)
}

export function App() {
  const [pathname] = useState(readCurrentPathname)
  const seoRoute = resolveSeoRoute(pathname)
  const [selectedLanguage, setSelectedLanguage] = useState<Language | undefined>(() => {
    const requested = new URLSearchParams(window.location.search).get('lang')
    return requested === 'en' || requested === 'de' ? requested : undefined
  })
  const [language, setLanguage] = useState<Language>(() => selectedLanguage ?? seoRoute?.defaultLanguage ?? readLanguage())
  const [data, setData] = useState<Import>()
  const [leadOpen, setLeadOpen] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<Extract<ImportResponse, {issue: string}> | null>(null)
  const worker = useRef<Worker>(null)
  const nextId = useRef(0)
  const pageViewSent = useRef(false)
  const t = dictionaries[language]
  const useRouteCopy = seoRoute !== null && language === seoRoute.defaultLanguage
  const faqs = useRouteCopy ? seoRoute.faqs : language === 'en' && pathname === '/' ? HOME_FAQS : []
  const guidesHeading = language === 'de' ? 'Leitfäden & Tools' : 'Guides & Tools'

  useEffect(() => () => worker.current?.terminate(), [])
  useEffect(() => {
    document.documentElement.lang = language
    document.title = useRouteCopy ? seoRoute.title : seoRoute ? seoRoute.navLabel[language] + ' | Kealm' : t.metaTitle
    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) metaDesc.setAttribute('content', useRouteCopy ? seoRoute.description : t.metaDescription)
  }, [language, seoRoute, t, useRouteCopy])
  useEffect(() => {
    if (pageViewSent.current) return
    pageViewSent.current = true
    void trackEvent('page_view')
  }, [])

  function stop() {
    worker.current?.terminate()
    worker.current = null
    setProgress(null)
  }

  function load(source: Source, file?: File) {
    stop()
    setError(null)
    const requestId = ++nextId.current
    setProgress(0)
    let current: Worker
    try { current = new CsvWorker() }
    catch {
      setProgress(null)
      setError({requestId, issue: 'read', record: 0, field: ''})
      return
    }
    worker.current = current
    current.onmessage = (event: MessageEvent<ImportResponse>) => {
      const result = event.data
      if (result.requestId !== requestId || worker.current !== current) return
      if ('progress' in result) { setProgress(result.progress); return }
      stop()
      if ('orders' in result) {
        setData({orders: result.orders, source, id: requestId})
        void trackEvent(source === 'sample' ? 'sample_loaded' : 'csv_uploaded')
      } else setError(result)
    }
    current.onerror = event => {
      event.preventDefault()
      if (worker.current !== current) return
      stop()
      setError({requestId, issue: 'read', record: 0, field: ''})
    }
    const request: ImportRequest = {requestId, file, text: source === 'sample' ? sampleCsv : undefined}
    current.postMessage(request)
  }

  function changeLanguage(value: Language) {
    setLanguage(value)
    saveLanguage(value)
    setSelectedLanguage(value)
    const url = new URL(window.location.href)
    url.searchParams.set('lang', value)
    window.history.replaceState(window.history.state, '', url)
  }

  const languageQuery = selectedLanguage ? '?lang=' + selectedLanguage : ''

  return <>
    <Header
      t={t}
      language={language}
      setLanguage={changeLanguage}
      homeHref={'/' + languageQuery}
      heroTitle={useRouteCopy ? seoRoute.h1 : undefined}
      heroSubtitle={useRouteCopy ? seoRoute.subtitle : undefined}
    />
    <main className="shell workspace">
      <ImportPanel t={t} source={data?.source} progress={progress} error={error}
        load={file => load('shopify_orders', file)} sample={() => load('sample')} cancel={stop}
        reset={() => { stop(); setError(null); setData(undefined) }}/>
      {data && <Calculation key={data.id} data={data} language={language} openLead={() => {
        void trackEvent('early_access_opened')
        setLeadOpen(true)
      }}/>}
      <EarlyAccessModal t={t} language={language} open={leadOpen} close={() => setLeadOpen(false)}/>
      <GeoMatrix language={language} />
      {faqs.length > 0 && (
        <section className="mt-10 border-t border-slate-200 pt-8">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            {language === 'de' ? 'Häufige Fragen' : 'Frequently Asked Questions'}
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {faqs.map(item => (
              <div key={item.q} className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <h3 className="text-sm font-semibold text-slate-900">{item.q}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}
      <footer className="mt-10 border-t border-slate-200 pt-5">
        <nav aria-label={guidesHeading} className="mb-4">
          <div className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
            {guidesHeading}
          </div>
          <ul className="mt-2 flex flex-wrap list-none gap-x-5 gap-y-2 p-0 text-xs">
            <li>
              <a
                href={'/' + languageQuery}
                aria-current={pathname === '/' ? 'page' : undefined}
                className={
                  pathname === '/'
                    ? 'font-semibold text-emerald-800'
                    : 'text-slate-600 transition hover:text-slate-950 hover:underline'
                }
              >
                {HOME_NAV_LABEL[language]}
              </a>
            </li>
            {SEO_ROUTES.map(route => {
              const isCurrent = pathname === route.path
              return (
                <li key={route.slug}>
                  <a
                    href={route.path + languageQuery}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={
                      isCurrent
                        ? 'font-semibold text-emerald-800'
                        : 'text-slate-600 transition hover:text-slate-950 hover:underline'
                    }
                  >
                    {route.navLabel[language]}
                  </a>
                </li>
              )
            })}
          </ul>
        </nav>
        <div>{t.disclaimer}</div>
      </footer>
    </main>
  </>
}

function Calculation({data, language, openLead}: {data: Import; language: Language; openLead: () => void}) {
  const sample = data.source === 'sample'
  const t = dictionaries[language]
  const [period, setPeriod] = useState<Period>({year: sample ? 2026 : new Date().getFullYear(), start: sample ? 2 : 1, end: sample ? 2 : 12})
  const [filters, setFilters] = useState(defaultFilters)
  const [excluded, setExcluded] = useState(new Set<string>())
  const [primary, setPrimary] = useState<Map<string, Weights>>(() => new Map(sample ? Object.entries(samplePrimary) : []))
  const [bands, setBands] = useState<readonly Weights[]>(sample ? sampleBands : [emptyWeights, emptyWeights, emptyWeights])
  const [bounds, setBounds] = useState<readonly [number, number]>([2, 5])
  const [overrides, setOverrides] = useState(new Map<string, Weights>())
  const [periodConfirmed, confirmPeriod] = useState(false)
  const [coverageConfirmed, confirmCoverage] = useState(false)
  const [quarantineConfirmed, confirmQuarantine] = useState(false)
  const [cartonRegime, setCartonRegime] = useState(regime(period.year))

  const selection = useMemo(() => filterOrders(data.orders, filters, excluded), [data.orders, filters, excluded])
  const coverage = fulfillmentCoverage(selection.included, period)
  const dates = periodDates(period)
  const weights = calculateWeights(selection.included, primary, bands, bounds, overrides, period.year)
  const existingCarton = [...primary.values(), ...bands, ...overrides.values()]
    .some(weight => parseMilligrams(weight.grams.carton ?? '') !== 0n)
  const cartonPending = existingCarton && cartonRegime !== regime(period.year)
  const blockers = exportBlockers({...weights, quarantine: quarantineConfirmed || !selection.counts.quarantine,
    period: !!dates && periodConfirmed, coverage: coverageConfirmed || coverage.missing + coverage.outside === 0,
    carton: !cartonPending})

  function reviewAgain() { confirmPeriod(false); confirmCoverage(false) }
  const context = {t, language}
  return <div className="calculation">
    <div className="stack">
      <FilterAndPeriodPanel {...context} orders={data.orders} selection={selection} filters={filters} excluded={excluded}
        changeFilters={value => { setFilters(value); reviewAgain() }} exclude={(name, checked) => {
          const next = new Set(excluded)
          if (checked) next.add(name)
          else next.delete(name)
          setExcluded(next)
          reviewAgain()
        }}
        period={period} changePeriod={value => {
          if (!existingCarton) setCartonRegime(regime(value.year))
          setPeriod(value)
          reviewAgain()
        }}
        {...{periodConfirmed, confirmPeriod, coverage, coverageConfirmed, confirmCoverage, quarantineConfirmed, confirmQuarantine, cartonPending}}
        confirmCarton={() => setCartonRegime(regime(period.year))}/>
      <WeightEditorPanel {...context} year={period.year} mappings={weights.mappings} orders={selection.included}
        primary={primary} editPrimary={(key, value) => setPrimary(new Map(primary).set(key, value))}
        bands={bands} editBand={(index, value) => setBands(bands.map((band, position) => index === position ? value : band))}
        bounds={bounds} editBound={(index, value) => setBounds(index === 0 ? [value, bounds[1]] : [bounds[0], value])}
        overrides={overrides} editOverride={(key, value) => {
          const next = new Map(overrides)
          if (value) next.set(key, value)
          else next.delete(key)
          setOverrides(next)
        }}/>
    </div>
    <ResultsAndExportPanel {...context} rows={weights.rows} orders={selection.included.length} units={weights.units}
      source={data.source} dates={dates} blockers={blockers} openLead={openLead}/>
  </div>
}
