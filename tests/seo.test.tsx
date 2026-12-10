import '@testing-library/jest-dom/vitest'
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {cleanup, fireEvent, render, screen} from '@testing-library/react'
import {afterEach, describe, expect, it, vi} from 'vitest'
import {App} from '../src/App'
import geo from '../src/data/geo.json'
import {SEO_ROUTES, SITE_ORIGIN, normalizePathname, resolveSeoRoute} from '../src/lib/seoRoutes'
// @ts-expect-error ESM build script tested directly
import {escapeHtml, generateSeoPages, renderSeoHtml} from '../scripts/generate-seo-pages.mjs'

afterEach(() => {
  cleanup()
  localStorage.clear()
  window.history.replaceState({}, '', '/')
  vi.unstubAllGlobals()
})

describe('Kealm LUCID SEO routes and static HTML generator', () => {
  it('resolves both long-tail paths with or without trailing slashes', () => {
    expect(normalizePathname('/')).toBe('/')
    expect(normalizePathname('/verpackg-mengenmeldung-2027/')).toBe('/verpackg-mengenmeldung-2027')
    expect(resolveSeoRoute('/')).toBeNull()
    expect(resolveSeoRoute('/unknown')).toBeNull()

    expect(SEO_ROUTES.map(r => r.path)).toEqual([
      '/shopify-lucid-calculator',
      '/verpackg-mengenmeldung-2027',
    ])

    for (const route of SEO_ROUTES) {
      expect(resolveSeoRoute(route.path)?.slug).toBe(route.slug)
      expect(resolveSeoRoute(`${route.path}/`)?.slug).toBe(route.slug)
    }
  })

  it('generates per-route static HTML with exact meta tags, JSON-LD, and absolute /assets/ references', () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'kealm-lucid-seo-'))
    try {
      const rootTemplate = readFileSync(path.resolve(__dirname, '../index.html'), 'utf8').replace(
        '<script type="module" src="/src/main.tsx"></script>',
        '<script type="module" crossorigin src="/assets/index-lucid123.js"></script>\n    <link rel="stylesheet" crossorigin href="/assets/index-lucid123.css" />',
      )
      writeFileSync(path.join(tmpDir, 'index.html'), rootTemplate, 'utf8')

      const generated = generateSeoPages({distDir: tmpDir})
      expect(generated).toHaveLength(2)

      const pages = [['/', 'en', path.join(tmpDir, 'index.html')], ...SEO_ROUTES.map(route => [route.path, route.htmlLang, path.join(tmpDir, route.slug, 'index.html')])] as const
      for (const [route, language, file] of pages) {
        const doc = new DOMParser().parseFromString(readFileSync(file, 'utf8'), 'text/html')
        expect(doc.querySelector('link[rel="alternate"][type="text/plain"][title="LLMs.txt"]')?.getAttribute('href')).toBe('/llms.txt')
        const data = geo[language as keyof typeof geo]
        expect(doc.querySelector('noscript h2')?.textContent).toBe(data.title)
        expect(doc.querySelectorAll('noscript tbody tr')).toHaveLength(data.rows.length)
        expect(doc.querySelector('noscript')?.textContent).toContain(data.facts[0]!.text)
        const app = JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!)['@graph'][0]
        expect(app).toMatchObject({url: SITE_ORIGIN + route, isAccessibleForFree: true, featureList: data.features, softwareHelp: {url: SITE_ORIGIN + '/llms.txt'}})
      }

      for (const route of SEO_ROUTES) {
        const html = readFileSync(path.join(tmpDir, route.slug, 'index.html'), 'utf8')
        const canonical = `${SITE_ORIGIN}${route.path}`
        const escapedTitle = escapeHtml(route.title)

        expect(html).toContain(`<html lang="${route.htmlLang}">`)
        expect(html).toContain(`<title>${escapedTitle}</title>`)
        expect(html).toContain(`<meta name="description" content="${escapeHtml(route.description)}" />`)
        expect(html).toContain(`<link rel="canonical" href="${canonical}" />`)
        expect(html).toContain(`<meta property="og:url" content="${canonical}" />`)
        expect(html).toContain(`<meta property="og:locale" content="${route.ogLocale}" />`)
        expect(html).toContain(`<meta property="og:title" content="${escapedTitle}" />`)
        expect(html).toContain(`<meta name="twitter:title" content="${escapedTitle}" />`)
        expect(html).toContain('/assets/index-lucid123.js')
        expect(html).toContain('/assets/index-lucid123.css')

        const ldMatch = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i.exec(html)
        expect(ldMatch?.[1]).toBeTruthy()
        const ld = JSON.parse(ldMatch![1]!) as {'@graph': Array<Record<string, unknown>>}
        const appNode = ld['@graph'].find(node => node['@type'] === 'SoftwareApplication')
        const faqNode = ld['@graph'].find(node => node['@type'] === 'FAQPage')
        expect(appNode?.url).toBe(canonical)
        expect(Array.isArray(faqNode?.mainEntity)).toBe(true)
        expect((faqNode?.mainEntity as unknown[]).length).toBe(route.faqs.length)
      }
    } finally {
      rmSync(tmpDir, {recursive: true, force: true})
    }
  })

  it('throws if template HTML is missing required SEO tags', () => {
    const route = SEO_ROUTES[0]!
    expect(() => renderSeoHtml('<html><head></head><body></body></html>', route, SITE_ORIGIN)).toThrow()
  })

  it('adapts UI for /shopify-lucid-calculator in English with dedicated H1, FAQs, and internal links', () => {
    const fetcher = vi.fn().mockResolvedValue({ok: true})
    vi.stubGlobal('fetch', fetcher)
    window.history.replaceState({}, '', '/shopify-lucid-calculator')

    render(<App />)

    expect(document.documentElement.lang).toBe('en')
    expect(screen.getByRole('heading', {level: 1}).textContent).toBe(
      'Free Shopify German LUCID Packaging Weight Calculator (Browser-Local CSV)',
    )
    expect(screen.getByText(/How do I calculate German LUCID packaging weights from a Shopify Orders CSV\?/i)).toBeTruthy()
    expect(screen.getByRole('link', {name: /VerpackG & VerpackDG 2027/i}).getAttribute('href')).toBe(
      '/verpackg-mengenmeldung-2027',
    )

    for (const [url, options] of fetcher.mock.calls as Array<[string, RequestInit]>) {
      expect(url).toBe('/api/event')
      expect(JSON.parse(String(options.body))).toEqual({event: 'page_view'})
    }
  })

  it('adapts UI for /verpackg-mengenmeldung-2027 by defaulting to German (DE) interface', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: true}))
    localStorage.setItem('kealm-language', 'en')
    window.history.replaceState({}, '', '/verpackg-mengenmeldung-2027')

    render(<App />)

    expect(document.documentElement.lang).toBe('de')
    expect(screen.getByRole('button', {name: 'DE'}).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('heading', {level: 1}).textContent).toBe(
      'VerpackG & VerpackDG 2027 LUCID Mengenmeldung Rechner (100% Lokal)',
    )
    expect(screen.getByText(/Häufige Fragen/i)).toBeTruthy()
    expect(screen.getByRole('link', {name: /Shopify LUCID CSV-Rechner/i}).getAttribute('href')).toBe(
      '/shopify-lucid-calculator',
    )
  })
  it('publishes discovery files covering all canonical pages and requested crawlers', () => {
    const llms = readFileSync('public/llms.txt', 'utf8')
    const robots = readFileSync('public/robots.txt', 'utf8').replace(/\r\n/g, '\n')
    const sitemap = readFileSync('public/sitemap.xml', 'utf8')
    expect(llms).toMatch(/^# .+\r?\n\r?\n> /)
    const pages = llms.split('## Pages')[1]
    for (const route of ['/', ...SEO_ROUTES.map(item => item.path)]) {
      expect(pages).toContain('](' + SITE_ORIGIN + route + '):')
      expect(sitemap).toContain('<loc>' + SITE_ORIGIN + route + '</loc>')
    }
    for (const bot of ['*', 'OAI-SearchBot', 'GPTBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'anthropic-ai', 'Google-Extended', 'Applebot-Extended']) {
      expect(robots).toContain('User-agent: ' + bot + '\nAllow: /')
    }
    expect(robots).toContain('Sitemap: ' + SITE_ORIGIN + '/sitemap.xml')
    expect(llms).toContain('100%')
    expect(llms).toContain("Canceled at")
    expect(llms).toContain("0,001 kg")
  })

  it('renders localized rules and keeps the chosen language in internal links', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response()))
    const view = render(<App />)
    expect(screen.getByRole('table', {name: geo.en.title})).toBeInTheDocument()
    expect(screen.getByText(geo.en.facts[2]!.text)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', {name: /^de$/i}))
    expect(screen.getByRole('table', {name: geo.de.title})).toBeInTheDocument()
    expect(screen.getByText(geo.de.facts[2]!.text)).toBeInTheDocument()
    const href = screen.getByRole('link', {name: SEO_ROUTES[0]!.navLabel.de}).getAttribute('href')
    expect(href).toBe(SEO_ROUTES[0]!.path + '?lang=de')
    view.unmount()
    window.history.pushState({}, '', href)
    render(<App />)
    expect(screen.getByRole('table', {name: geo.de.title})).toBeInTheDocument()
  })

})
