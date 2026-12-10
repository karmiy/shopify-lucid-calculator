import {useEffect, useId, useRef, useState, type FormEvent} from 'react'
import type {Dictionary, Language} from '../i18n'
import {trackEvent} from '../lib/analytics'
import {
  DEFAULT_WAITLIST_ENDPOINT,
  ORDERS_BANDS,
  deleteLead,
  leadSummary,
  mailDraft,
  readLead,
  saveLead,
  submitLead,
  validateLead,
  waitlistEndpoint,
  type Lead,
  type LeadInput,
  type OrdersBand,
} from '../lib/earlyAccess'
import {CopyText} from './CopyText'
import {AlertTriangleIcon, CheckCircle2Icon, SparklesIcon, XIcon} from './Icons'

const endpoint = waitlistEndpoint(import.meta.env.VITE_WAITLIST_WEBHOOK_URL) ?? DEFAULT_WAITLIST_ENDPOINT
const founder = import.meta.env.VITE_FOUNDER_EMAIL || 'karmiy.hong@gmail.com'
const blank: LeadInput = {email: '', store: '', ordersBand: '', pain: '', interest: false}

export function EarlyAccessModal({t, language, open, close}: {t: Dictionary; language: Language; open: boolean; close: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const [draft, setDraft] = useState<Lead | null>(readLead)
  const [form, setForm] = useState<LeadInput>(() =>
    draft
      ? {email: draft.email, store: draft.store, ordersBand: draft.ordersBand, pain: draft.pain, interest: draft.priceAccepted}
      : blank,
  )
  const [errors, setErrors] = useState<ReturnType<typeof validateLead>['errors']>({})
  const [status, setStatus] = useState<keyof Dictionary | null>(null)
  const [delivery, setDelivery] = useState<'sending' | 'sent' | 'sendFailed' | null>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element || !open) return
    const trigger = document.activeElement
    if (typeof element.showModal === 'function') element.showModal()
    else element.setAttribute('open', '')
    return () => {
      if (typeof element.close === 'function') element.close()
      else element.removeAttribute('open')
      if (trigger instanceof HTMLElement) trigger.focus()
    }
  }, [open])

  const emailLink = mailDraft(founder, draft, language)
  const locked = delivery === 'sending'

  function change<K extends keyof LeadInput>(key: K, value: LeadInput[K]) {
    setForm(current => ({...current, [key]: value}))
    setErrors(current => ({...current, [key]: undefined}))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked) return
    const result = validateLead(form, language)
    setErrors(result.errors)
    if (!result.lead) return
    setDraft(result.lead)
    setStatus(saveLead(result.lead))
    setDelivery('sending')
    const outcome = await submitLead(result.lead, endpoint)
    setDelivery(outcome)
    if (outcome === 'sent') {
      void trackEvent('waitlist_submitted')
    }
  }

  return <dialog ref={dialog} aria-labelledby={heading} onCancel={event => { event.preventDefault(); close() }}>
    <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
      <div>
        <span className="tag mb-2"><SparklesIcon size={13}/>{t.planned}</span>
        <h2 id={heading}>{t.leadTitle}</h2>
      </div>
      <button type="button" className="icon-btn" aria-label={t.close} onClick={close}>
        <XIcon size={18}/>
      </button>
    </div>
    <p className="muted my-3">{t.leadHelp}</p>
    <p className="text-xs text-slate-500 mb-3">{t.leadPrivacy}</p>
    <form noValidate onSubmit={event => void submit(event)} className="stack">
      <label>{t.email}
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="name@shop.de"
          value={form.email}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? heading + 'email' : undefined}
          onChange={event => change('email', event.currentTarget.value)}
        />
        {errors.email && <small id={heading + 'email'} role="alert">{t[errors.email]}</small>}
      </label>

      <label>{t.store}
        <input
          type="url"
          placeholder="https://your-store.de"
          value={form.store}
          aria-invalid={!!errors.store}
          aria-describedby={errors.store ? heading + 'store' : undefined}
          onChange={event => change('store', event.currentTarget.value)}
        />
        {errors.store && <small id={heading + 'store'} role="alert">{t[errors.store]}</small>}
      </label>

      <label>{t.ordersBand}
        <select
          value={form.ordersBand}
          onChange={event => change('ordersBand', event.currentTarget.value as OrdersBand)}
        >
          <option value="">{t.ordersBandPick}</option>
          {ORDERS_BANDS.map(band => (
            <option key={band} value={band}>{t[`band_${band}`]}</option>
          ))}
        </select>
      </label>

      <label>{t.pain}
        <textarea
          rows={3}
          maxLength={500}
          value={form.pain}
          aria-invalid={!!errors.pain}
          aria-describedby={errors.pain ? heading + 'pain' : undefined}
          onChange={event => change('pain', event.currentTarget.value)}
        />
        {errors.pain && <small id={heading + 'pain'} role="alert">{t[errors.pain]}</small>}
      </label>

      <label className="check">
        <input
          type="checkbox"
          checked={form.interest}
          onChange={event => change('interest', event.currentTarget.checked)}
        />
        {t.interest}
      </label>

      <button className="primary mt-1" type="submit" disabled={locked}>
        {locked ? t.sending : t.save}
      </button>
    </form>

    <div className="feedback stack" aria-live="polite">
      {delivery === 'sending' && <p className="text-sm text-slate-600">{t.sending}</p>}
      {delivery === 'sent' && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          <CheckCircle2Icon size={16} className="mt-0.5 flex-none text-emerald-600"/>
          <span>{t.sent}</span>
        </div>
      )}
      {delivery === 'sendFailed' && (
        <div role="alert" className="notice notice-row my-0">
          <AlertTriangleIcon size={16} className="notice-icon"/>
          <span>{t.sendFailed}</span>
        </div>
      )}
      {status && delivery !== 'sent' && <p className="text-xs text-slate-500">{t[status]}</p>}
    </div>

    <div className="mt-4 pt-3 border-t border-slate-100">
      <p className="text-xs font-medium text-slate-500 mb-2">{t.fallbackOptions}</p>
      <div className="actions">
        {draft && <CopyText t={t} text={leadSummary(draft, language)}/>}
        {emailLink && <a className="button-link" href={emailLink}>{t.openEmail}</a>}
        {draft && <button type="button" className="subtle" disabled={locked} onClick={() => {
          const removed = deleteLead()
          setStatus(removed ? 'deleted' : 'deleteFailed')
          if (removed) {
            setDraft(null)
            setForm(blank)
            setErrors({})
            setDelivery(null)
          }
        }}>{t.deleteDraft}</button>}
      </div>
    </div>
  </dialog>
}
