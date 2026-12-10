export const ALLOWED_EVENTS = [
  'page_view',
  'sample_loaded',
  'csv_uploaded',
  'export_clicked',
  'early_access_opened',
  'waitlist_submitted',
] as const

export type AnalyticsEvent = (typeof ALLOWED_EVENTS)[number]

const ALLOWED_SET = new Set<string>(ALLOWED_EVENTS)

export function isAllowedEvent(value: string): value is AnalyticsEvent {
  return ALLOWED_SET.has(value)
}

export function trackEvent(event: AnalyticsEvent): Promise<boolean> {
  if (!isAllowedEvent(event) || typeof fetch !== 'function') {
    return Promise.resolve(false)
  }
  try {
    return fetch('/api/event', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({event}),
      credentials: 'omit',
      keepalive: true,
      referrerPolicy: 'no-referrer',
    })
      .then(response => response.ok)
      .catch(() => false)
  } catch {
    return Promise.resolve(false)
  }
}
