import type {Dictionary, Language} from '../i18n'
import {buckets, type filterOrders, type Filters, type fulfillmentCoverage} from '../lib/filterOrders'
import type {Order, Period} from '../lib/types'
import {AlertTriangleIcon} from './Icons'

type Props = {
  t: Dictionary; language: Language; orders: Order[]; filters: Filters; changeFilters: (filters: Filters) => void
  selection: ReturnType<typeof filterOrders>; excluded: ReadonlySet<string>; exclude: (name: string, checked: boolean) => void
  period: Period; changePeriod: (period: Period) => void; periodConfirmed: boolean; confirmPeriod: (value: boolean) => void
  coverage: ReturnType<typeof fulfillmentCoverage>; coverageConfirmed: boolean; confirmCoverage: (value: boolean) => void
  quarantineConfirmed: boolean; confirmQuarantine: (value: boolean) => void; cartonPending: boolean; confirmCarton: () => void
}
const switches = [['cancelled', 'includeCancelled'], ['refunded', 'includeRefunded'], ['unfulfilled', 'includeUnfulfilled']] as const
export function FilterAndPeriodPanel(p: Props) {
  const {t, selection, orders, period, coverage} = p
  const includedSet = new Set(selection.included)
  const reviewable = orders.filter(order => includedSet.has(order) || p.excluded.has(order.name))
  const duplicates = orders.filter(order => order.duplicate).length
  const months = Array.from({length: 12}, (_, index) => index + 1)
  const monthFormat = new Intl.DateTimeFormat(p.language, {month: 'short', timeZone: 'UTC'})

  return <section className="panel">
    <h2>{t.review}</h2>
    <fieldset className="stack mt-4">
      <legend>{t.filters}</legend>
      {switches.map(([key, label]) => <label className="check" key={key}><input type="checkbox" checked={p.filters[key]}
        onChange={event => p.changeFilters({...p.filters, [key]: event.currentTarget.checked})}/>{t[label]}</label>)}
      <p className="muted">{t.filterNote}</p>
    </fieldset>
    <dl className="breakdown">
      {buckets.filter(key => selection.counts[key] > 0).map(key => <div key={key}><dt>{t[key]}</dt><dd>{selection.counts[key]}</dd></div>)}
    </dl>
    {selection.counts.quarantine > 0 && <div className="notice">
      <div className="notice-row">
        <AlertTriangleIcon size={16} className="notice-icon"/>
        <div className="stack">
          <ul>{orders.flatMap(order => order.issues.map((issue, index) =>
            <li key={order.name + index}>{t.record} {issue.record} · {issue.field}</li>))}</ul>
          <label className="check"><input type="checkbox" checked={p.quarantineConfirmed}
            onChange={event => p.confirmQuarantine(event.currentTarget.checked)}/>{t.ack}</label>
        </div>
      </div>
    </div>}
    <div className="stack text-sm text-slate-600">
      {selection.partialRefunds.length > 0 && <p>{t.partial}: {selection.partialRefunds.map(order => order.name).join(', ')}</p>}
      {selection.assumedPhysical > 0 && <p>{t.assumed}: {selection.assumedPhysical}</p>}
      {duplicates > 0 && <p>{t.duplicates}: {duplicates}</p>}
    </div>
    {reviewable.length > 0 && <details className="mt-4"><summary>{t.orderList}</summary>
      <div className="stack mt-3 review-list">
        {reviewable.map(order => <div key={order.name}>
          <label className="check"><input type="checkbox" checked={p.excluded.has(order.name)}
            onChange={event => p.exclude(order.name, event.currentTarget.checked)}/>{t.excludeOrder} {order.name}</label>
          {order.lines.some(line => line.fulfillment) && <p className="muted">{t.lineStatus}: {order.lines.map(line => line.fulfillment).filter(Boolean).join(', ')}</p>}
        </div>)}
      </div>
    </details>}
    <fieldset className="stack section-rule">
      <legend>{t.period}</legend>
      <div className="grid grid-cols-3 gap-3">
        <label>{t.year}<input aria-label={t.year} type="number" min="2019" max="9999" value={Number.isNaN(period.year) ? '' : period.year}
          onChange={event => p.changePeriod({...period, year: event.currentTarget.valueAsNumber})}/></label>
        {(['start', 'end'] as const).map(key => <label key={key}>{t[key]}<select value={period[key]} onChange={event =>
          p.changePeriod({...period, [key]: Number(event.currentTarget.value)})}>{months.map(month =>
          <option key={month} value={month}>{monthFormat.format(new Date(Date.UTC(2026, month - 1, 1)))}</option>)}</select></label>)}
      </div>
      <label className="check"><input type="checkbox" checked={p.periodConfirmed}
        onChange={event => p.confirmPeriod(event.currentTarget.checked)}/>{t.confirmPeriod}</label>
      {coverage.missing + coverage.outside > 0 && <div className="notice">
        <div className="notice-row">
          <AlertTriangleIcon size={16} className="notice-icon"/>
          <div className="stack">
            <p>{t.missingDates}: {coverage.missing} · {t.outside}: {coverage.outside}</p>
            <label className="check"><input type="checkbox" checked={p.coverageConfirmed}
              onChange={event => p.confirmCoverage(event.currentTarget.checked)}/>{t.confirmCoverage}</label>
          </div>
        </div>
      </div>}
      {p.cartonPending && <div className="notice">
        <div className="notice-row">
          <AlertTriangleIcon size={16} className="notice-icon"/>
          <div className="stack">
            <p>{t.cartonReview}</p>
            <button onClick={p.confirmCarton}>{t.confirmCarton}</button>
          </div>
        </div>
      </div>}
    </fieldset>
  </section>
}
