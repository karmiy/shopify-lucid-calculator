import {useRef, useState} from 'react'
import type {Dictionary} from '../i18n'
import type {ImportResponse} from '../lib/csvWorker'
import type {Source} from '../lib/types'
import {AlertTriangleIcon, CheckCircle2Icon, FileSpreadsheetIcon, RotateCcwIcon, SparklesIcon, UploadCloudIcon} from './Icons'

type ImportError = Extract<ImportResponse, {issue: string}>
export function ImportPanel({t, load, sample, cancel, reset, progress, error, source}: {
  t: Dictionary; load: (file: File) => void; sample: () => void; cancel: () => void; reset: () => void
  progress: number | null; error: ImportError | null; source?: Source
}) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  return <section className="panel">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2>{t.importTitle}</h2>
        <p className="muted mt-1">{t.importHelp}</p>
      </div>
      {source && <div className="flex items-center gap-2">
        <span className="tag">
          <CheckCircle2Icon size={14}/>
          {source === 'sample' ? t.sampleBadge : t.imported}
        </span>
        <button className="subtle" onClick={reset}>
          <RotateCcwIcon size={14}/>
          {t.reset}
        </button>
      </div>}
    </div>
    <div className={'drop-zone' + (dragging ? ' dragging' : '')}
      onDragOver={event => { event.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => {
        event.preventDefault()
        setDragging(false)
        const file = event.dataTransfer.files[0]
        if (file) load(file)
      }}>
      <span className="upload-icon" aria-hidden="true">
        <UploadCloudIcon size={24}/>
      </span>
      <p className="drop-title">{t.dropTitle}</p>
      <p className="drop-subtext">{t.dropSubtext}</p>
      <div className="drop-actions">
        <button className="primary" onClick={() => input.current?.click()}>
          <FileSpreadsheetIcon size={16}/>
          {t.choose}
        </button>
        <button onClick={sample}>
          <SparklesIcon size={15}/>
          {t.sample}
        </button>
      </div>
      <input ref={input} type="file" aria-label={t.choose} accept=".csv,text/csv" hidden onChange={event => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (file) load(file)
      }}/>
    </div>
    <div className="feedback" aria-live="polite">
      {progress !== null && <div className="actions"><progress aria-label={t.importTitle} value={progress} max={100}/><button onClick={cancel}>{t.cancel}</button></div>}
      {error && <p role="alert" className="notice notice-row">
        <AlertTriangleIcon size={16} className="notice-icon"/>
        <span>{t[error.issue]} {error.record > 0 && t.record + ' ' + error.record} {error.field}</span>
      </p>}
    </div>
  </section>
}
