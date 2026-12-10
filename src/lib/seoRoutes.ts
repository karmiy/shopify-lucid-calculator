import seoData from '../data/seoRoutes.json'
import type {Language} from '../i18n'

export interface SeoFaqItem {
  q: string
  a: string
}

export interface SeoRouteConfig {
  slug: string
  path: string
  htmlLang: Language
  ogLocale: string
  defaultLanguage: Language
  navLabel: Record<Language, string>
  title: string
  description: string
  keywords: string
  h1: string
  subtitle: string
  appName: string
  faqs: SeoFaqItem[]
}

export const HOME_FAQS = seoData.homeFaqs
export const SITE_ORIGIN = seoData.siteOrigin
export const HOME_NAV_LABEL = seoData.homeNavLabel as Record<Language, string>
export const SEO_ROUTES: readonly SeoRouteConfig[] = seoData.routes as SeoRouteConfig[]

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim()
  if (!trimmed || trimmed === '/') return '/'
  const withoutTrailing = trimmed.replace(/\/+$/, '')
  return withoutTrailing.startsWith('/') ? withoutTrailing : `/${withoutTrailing}`
}

export function resolveSeoRoute(pathname: string): SeoRouteConfig | null {
  const normalized = normalizePathname(pathname)
  return SEO_ROUTES.find(route => route.path === normalized) ?? null
}
