import type {Language} from '../i18n'

export const ORDERS_BANDS = ['under_100', '100_500', '500_2000', '2000_plus'] as const
export type OrdersBand = '' | (typeof ORDERS_BANDS)[number]

export type LeadInput = {
  email: string
  store: string
  ordersBand: OrdersBand
  pain: string
  interest: boolean
}

export type Lead = {
  version: 2
  email: string
  store: string
  ordersBand: OrdersBand
  pain: string
  priceAccepted: boolean
  language: Language
  savedAt: string
}

export const DEFAULT_WAITLIST_ENDPOINT = '/api/waitlist'
const storageKey = 'kealm-early-access-v1'
const emailPattern = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
const ordersBandSet = new Set<string>(['', ...ORDERS_BANDS])

function httpsUrl(value: string) {
  if (!/^https:\/\/[^/]/i.test(value)) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url : null
  } catch {
    return null
  }
}

export function validateLead(input: LeadInput, language: Language) {
  const errors: Partial<Record<'email' | 'store' | 'pain', 'invalidEmail' | 'invalidStore' | 'invalidPain'>> = {}
  const email = input.email.trim()
  const rawStore = input.store.trim()
  const pain = input.pain.trim()
  const ordersBand: OrdersBand = ordersBandSet.has(input.ordersBand) ? input.ordersBand : ''

  if (!email || email.length > 254 || !emailPattern.test(email)) {
    errors.email = 'invalidEmail'
  }

  let normalizedStore = ''
  if (rawStore) {
    const parsed = httpsUrl(rawStore)
    if (!parsed) {
      errors.store = 'invalidStore'
    } else {
      parsed.search = ''
      parsed.hash = ''
      normalizedStore = parsed.href
    }
  }

  if (pain.length > 500) {
    errors.pain = 'invalidPain'
  }

  if (Object.keys(errors).length) return {errors, lead: null}

  const lead: Lead = {
    version: 2,
    email,
    store: normalizedStore,
    ordersBand,
    pain,
    priceAccepted: Boolean(input.interest),
    language,
    savedAt: new Date().toISOString(),
  }
  return {errors, lead}
}

export function readLead(): Lead | null {
  try {
    const draft = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (!draft || typeof draft !== 'object') return null
    if ((draft.version !== 1 && draft.version !== 2) || typeof draft.email !== 'string' ||
        (draft.language !== 'en' && draft.language !== 'de') || typeof draft.savedAt !== 'string') {
      return null
    }
    const {lead} = validateLead({
      email: draft.email,
      store: typeof draft.store === 'string' ? draft.store : '',
      ordersBand: typeof draft.ordersBand === 'string' && ordersBandSet.has(draft.ordersBand) ? draft.ordersBand as OrdersBand : '',
      pain: typeof draft.pain === 'string' ? draft.pain : '',
      interest: Boolean(draft.priceAccepted),
    }, draft.language)
    return lead ? {...lead, savedAt: draft.savedAt} : null
  } catch {
    return null
  }
}

export function saveLead(lead: Lead) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(lead))
    return 'saved' as const
  } catch {
    return 'session' as const
  }
}

export function deleteLead() {
  try {
    localStorage.removeItem(storageKey)
    return true
  } catch {
    return false
  }
}

const bandLabels: Record<Language, Record<Exclude<OrdersBand, ''>, string>> = {
  en: {
    under_100: 'Under 100 / month',
    '100_500': '100–500 / month',
    '500_2000': '500–2,000 / month',
    '2000_plus': '2,000+ / month',
  },
  de: {
    under_100: 'Unter 100 / Monat',
    '100_500': '100–500 / Monat',
    '500_2000': '500–2.000 / Monat',
    '2000_plus': '2.000+ / Monat',
  },
}

export function leadSummary(lead: Lead, language: Language) {
  const lines: string[] = []
  if (language === 'de') {
    lines.push('E-Mail: ' + lead.email)
    if (lead.store) lines.push('Shop: ' + lead.store)
    if (lead.ordersBand) lines.push('DE-Bestellungen/Monat: ' + bandLabels.de[lead.ordersBand])
    if (lead.pain) lines.push('Herausforderung: ' + lead.pain)
    lines.push('Interesse bei 149 US-Dollar/Jahr: ' + (lead.priceAccepted ? 'Ja' : 'Offen'))
  } else {
    lines.push('Email: ' + lead.email)
    if (lead.store) lines.push('Store: ' + lead.store)
    if (lead.ordersBand) lines.push('DE orders/month: ' + bandLabels.en[lead.ordersBand])
    if (lead.pain) lines.push('Notes: ' + lead.pain)
    lines.push('Interest at $149/year: ' + (lead.priceAccepted ? 'Yes' : 'Not yet confirmed'))
  }
  return lines.join('\n')
}

export function mailDraft(founder: string | undefined, lead: Lead | null, language: Language) {
  const recipient = founder?.trim()
  if (!recipient || !emailPattern.test(recipient)) return null
  const subject = language === 'de' ? 'Kealm Frühzugang' : 'Kealm early access'
  const base = 'mailto:' + encodeURIComponent(recipient).replace('%40', '@') + '?subject=' + encodeURIComponent(subject)
  if (!lead) return base
  return base + '&body=' + encodeURIComponent(leadSummary(lead, language).replaceAll('\n', '\r\n'))
}

export function waitlistEndpoint(url?: string) {
  const trimmed = url?.trim() ?? ''
  if (!trimmed) return DEFAULT_WAITLIST_ENDPOINT
  if (trimmed.startsWith('/api/')) return trimmed
  return httpsUrl(trimmed)?.href ?? null
}

export async function submitLead(lead: Lead, endpoint: string = DEFAULT_WAITLIST_ENDPOINT): Promise<'sent' | 'sendFailed'> {
  const url = waitlistEndpoint(endpoint)
  if (!url) return 'sendFailed'
  try {
    const payload = {
      email: lead.email,
      ...(lead.store ? {store: lead.store} : {}),
      ...(lead.pain ? {notes: lead.pain} : {}),
      ...(lead.ordersBand ? {ordersBand: lead.ordersBand} : {}),
      locale: lead.language,
      priceAccepted: lead.priceAccepted,
    }
    const response = await fetch(url, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify(payload),
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(10000),
    })
    return response.ok ? 'sent' : 'sendFailed'
  } catch {
    return 'sendFailed'
  }
}
