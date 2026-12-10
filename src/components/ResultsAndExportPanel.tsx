import {useState} from 'react'
import {localDecimal, type Dictionary, type Language} from '../i18n'
import {trackEvent} from '../lib/analytics'
import {makeCsv, makeSummary, makeXml, reportTypes} from '../lib/exporters'
import {formatThousandths, type MaterialRow, type exportBlockers} from '../lib/weightCalculator'
import type {Source} from '../lib/types'
import {CopyText} from './CopyText'
import {AlertTriangleIcon, CheckCircle2Icon, DownloadIcon, FileCodeIcon, SparklesIcon} from './Icons'

function download(text: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], {type}))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ResultsAndExportPanel({t, language, rows, dates, source, blockers, orders, units, openLead}: {
  t: Dictionary; language: Language; rows: MaterialRow[]; dates: {from: string; to: string} | null; source: Source
  blockers: ReturnType<typeof exportBlockers>; orders: number; units: bigint; openLead: () => void
}) {
  const [operator, setOperator] = useState('')
  const [reportType, setReportType] = useState('')
  const [verified, setVerified] = useState('')
  const disabled = blockers.length > 0 || !dates
  const xml = dates ? makeXml(rows, dates, operator.trim().toUpperCase(), reportType) : null
  const summary = dates ? makeSummary(rows, dates, source, language) : ''
  const local = (value: string) => localDecimal(value, language)
  const filename = source === 'sample' ? 'kealm-sample' : 'kealm-packaging'
  return <section className="panel results">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2>{t.results}</h2>
      <span className={'tag' + (source === 'sample' ? '' : ' tag-neutral')}>
        <CheckCircle2Icon size={14}/>
        {source === 'sample' ? t.sampleBadge : t.estimate}
      </span>
    </div>
    <div className="stats" aria-live="polite">
      <div><strong>{orders}</strong><span>{t.included}</span></div>
      <div><strong>{String(units)}</strong><span>{t.units}</span></div>
    </div>
    {dates && <p className="muted tabular-nums">{dates.from} – {dates.to}</p>}
    <div className="table-wrap"><table>
      <thead><tr><th scope="col">{t.material}</th><th scope="col">{t.primaryG}</th><th scope="col">{t.parcelG}</th><th scope="col">{t.totalKg}</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.key}><th scope="row">{row[language]}</th>
        <td>{local(formatThousandths(row.primaryMass_mg))}</td><td>{local(formatThousandths(row.tareMass_mg))}</td><td>{local(row.total_kg)} kg</td>
      </tr>)}</tbody>
    </table></div>
    {rows.some(row => row.roundsToZero) && <p className="notice notice-row"><AlertTriangleIcon size={16} className="notice-icon"/><span>{t.tiny}</span></p>}
    {blockers.length > 0 && <div aria-live="polite" className="notice">
      <div className="notice-row">
        <AlertTriangleIcon size={16} className="notice-icon"/>
        <ul className="m-0 list-none p-0 space-y-1">{blockers.map(key => <li key={key}>{t[key]}</li>)}</ul>
      </div>
    </div>}
    <div className="actions mt-4">
      <button className="primary" disabled={disabled} onClick={() => {
        if (!dates) return
        void trackEvent('export_clicked')
        download(makeCsv(rows, dates, source), 'text/csv;charset=utf-8', filename + '.csv')
      }}>
        <DownloadIcon size={16}/>
        {t.download}
      </button>
      <CopyText t={t} text={summary} disabled={disabled} onCopy={() => void trackEvent('export_clicked')}/>
    </div>
    <p className="muted mt-4">{t.handoff}</p>
    <details className="mt-4">
      <summary className="inline-flex items-center gap-1.5"><FileCodeIcon size={15}/>{t.xml}</summary>
      <div className="stack mt-3">
        <p className="muted">{t.xmlHelp}</p>
        <label>{t.xmlPreview}<textarea readOnly rows={4} value={rows.map(row => row[language] + ': ' + row.total_kg.replace('.', ',') + ' kg').join('\n')}/></label>
        <label>{t.operator}<input value={operator} maxLength={15} onChange={event => setOperator(event.currentTarget.value)} placeholder="DE1234567890123"/></label>
        <label>{t.reportType}<select value={reportType} onChange={event => setReportType(event.currentTarget.value)}>
          <option value="">{t.reportPick}</option>{reportTypes.map(type => <option key={type} value={type}>{t[type]}</option>)}
        </select></label>
        <label className="check"><input type="checkbox" checked={!!xml && verified === xml} disabled={disabled || !xml || source === 'sample'}
          onChange={event => setVerified(event.currentTarget.checked ? xml ?? '' : '')}/>{t.verifyXml}</label>
        <button disabled={disabled || !xml || verified !== xml || source === 'sample'}
          onClick={() => {
            if (!xml) return
            void trackEvent('export_clicked')
            download(xml, 'application/xml;charset=utf-8', filename + '-draft.xml')
          }}>
          <DownloadIcon size={15}/>
          {t.downloadXml}
        </button>
      </div>
    </details>
    <div className="early-access">
      <p className="muted mb-3 flex items-center gap-1.5 text-emerald-900 font-medium">
        <SparklesIcon size={15} className="text-emerald-600"/>
        {t.planned}
      </p>
      <button onClick={openLead}>
        <SparklesIcon size={15}/>
        {t.cta}
      </button>
    </div>
  </section>
}
