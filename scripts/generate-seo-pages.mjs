import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = path.resolve(__dirname, '..')
const geo = JSON.parse(readFileSync(path.join(PROJECT_ROOT, 'src', 'data', 'geo.json'), 'utf8'))
const jsonLdTag = /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function replaceOrThrow(html, pattern, replacement, label) {
  if (!pattern.test(html)) {
    throw new Error(`SEO generator could not locate ${label} in template HTML`)
  }
  return html.replace(pattern, () => replacement)
}

function discoveryProperties(language, siteOrigin) {
  return {
    featureList: geo[language].features,
    isAccessibleForFree: true,
    softwareHelp: {
      '@type': 'DigitalDocument',
      name: 'Kealm product and rules reference',
      encodingFormat: 'text/plain',
      url: new URL('/llms.txt', siteOrigin).href,
    },
  }
}

function withDiscovery(html, page, config) {
  const {title, facts, headers, rows} = geo[page.htmlLang]
  const rules = facts.map(({text, url}) => {
    const source = url ? ` <a href="${escapeHtml(url)}">${escapeHtml(new URL(url).hostname)}</a>` : ''
    return `<li>${escapeHtml(text)}${source}</li>`
  }).join('')
  const columns = headers.map(value => `<th scope="col">${escapeHtml(value)}</th>`).join('')
  const body = rows.map(([option, workflow, price]) => (
    `<tr><th scope="row">${escapeHtml(option)}</th><td>${escapeHtml(workflow)}</td><td>${escapeHtml(price)}</td></tr>`
  )).join('')
  const faqs = page.faqs.map(({q, a}) => `<dt>${escapeHtml(q)}</dt><dd>${escapeHtml(a)}</dd>`).join('')
  const guides = [{path: '/', navLabel: config.homeNavLabel}, ...config.routes].map(route => (
    `<li><a href="${escapeHtml(route.path)}">${escapeHtml(route.navLabel[page.htmlLang])}</a></li>`
  )).join('')
  const fallback = `<!-- seo-fallback -->
    <noscript>
      <main class="mx-auto max-w-4xl space-y-4 p-6">
        <h1>${escapeHtml(page.h1)}</h1>
        <p>${escapeHtml(page.subtitle)}</p>
        <section aria-labelledby="reporting-rules">
          <h2 id="reporting-rules">${escapeHtml(title)}</h2>
          <ul>${rules}</ul>
          <div class="overflow-x-auto">
            <table aria-labelledby="reporting-rules"><thead><tr>${columns}</tr></thead><tbody>${body}</tbody></table>
          </div>
        </section>
        <dl>${faqs}</dl>
        <nav><ul>${guides}</ul></nav>
      </main>
    </noscript>`
  return replaceOrThrow(html, /<!-- seo-fallback -->(?:\s*<noscript>[\s\S]*?<\/noscript>)?/, fallback, 'noscript marker')
}

export function buildJsonLd(route, siteOrigin) {
  const canonicalUrl = `${siteOrigin.replace(/\/+$/, '')}${route.path}`
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: route.appName,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web Browser',
        url: canonicalUrl,
        inLanguage: ['en', 'de'],
        description: route.description,
        ...discoveryProperties(route.htmlLang, siteOrigin),
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'EUR',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: route.faqs.map(faq => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.a,
          },
        })),
      },
    ],
  }
  return JSON.stringify(graph, null, 2).replace(/</g, '\\u003c')
}

export function renderSeoHtml(templateHtml, route, siteOrigin) {
  const canonicalUrl = `${siteOrigin.replace(/\/+$/, '')}${route.path}`
  const safeTitle = escapeHtml(route.title)
  const safeDesc = escapeHtml(route.description)
  const safeKeywords = escapeHtml(route.keywords)
  const safeCanonical = escapeHtml(canonicalUrl)
  const safeLang = escapeHtml(route.htmlLang)
  const safeOgLocale = escapeHtml(route.ogLocale)
  const jsonLd = buildJsonLd(route, siteOrigin)

  let html = templateHtml
  html = replaceOrThrow(html, /<html\s+lang="[^"]*"/i, `<html lang="${safeLang}"`, 'html[lang]')
  html = replaceOrThrow(html, /<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`, 'title')
  html = replaceOrThrow(
    html,
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${safeDesc}" />`,
    'meta[name="description"]',
  )
  html = replaceOrThrow(
    html,
    /<meta\s+name="keywords"[\s\S]*?\/>/i,
    `<meta name="keywords" content="${safeKeywords}" />`,
    'meta[name="keywords"]',
  )
  html = replaceOrThrow(
    html,
    /<link\s+rel="canonical"[\s\S]*?\/>/i,
    `<link rel="canonical" href="${safeCanonical}" />`,
    'link[rel="canonical"]',
  )
  html = replaceOrThrow(
    html,
    /<meta\s+property="og:url"[\s\S]*?\/>/i,
    `<meta property="og:url" content="${safeCanonical}" />`,
    'meta[property="og:url"]',
  )
  html = replaceOrThrow(
    html,
    /<meta\s+property="og:locale"[\s\S]*?\/>/i,
    `<meta property="og:locale" content="${safeOgLocale}" />`,
    'meta[property="og:locale"]',
  )
  html = replaceOrThrow(
    html,
    /<meta\s+property="og:title"[\s\S]*?\/>/i,
    `<meta property="og:title" content="${safeTitle}" />`,
    'meta[property="og:title"]',
  )
  html = replaceOrThrow(
    html,
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta property="og:description" content="${safeDesc}" />`,
    'meta[property="og:description"]',
  )
  html = replaceOrThrow(
    html,
    /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    'meta[name="twitter:title"]',
  )
  html = replaceOrThrow(
    html,
    /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    'meta[name="twitter:description"]',
  )
  html = replaceOrThrow(
    html,
    jsonLdTag,
    `<script type="application/ld+json">\n${jsonLd}\n    </script>`,
    'script[type="application/ld+json"]',
  )

  return html.replace(/<meta property="og:locale:alternate" content="([^"]+)" \/>/g, (_, locale) => {
    const alternate = locale === route.ogLocale ? 'en_US' : locale
    return '<meta property="og:locale:alternate" content="' + alternate + '" />'
  })
}

export function generateSeoPages(options = {}) {
  const distDir = options.distDir ?? path.join(PROJECT_ROOT, 'dist')
  const configPath = options.configPath ?? path.join(PROJECT_ROOT, 'src', 'data', 'seoRoutes.json')
  const templatePath = path.join(distDir, 'index.html')

  const templateHtml = readFileSync(templatePath, 'utf8')
  const config = JSON.parse(readFileSync(configPath, 'utf8'))
  const generatedFiles = []
  const rootGraph = JSON.parse(templateHtml.match(jsonLdTag)?.[1] ?? 'null')
  const app = rootGraph?.['@graph'].find(item => item['@type'] === 'SoftwareApplication')
  const faq = rootGraph?.['@graph'].find(item => item['@type'] === 'FAQPage')
  if (!app || !faq) throw new Error('SEO generator requires home SoftwareApplication and FAQPage data')
  Object.assign(app, discoveryProperties('en', config.siteOrigin))
  const rootLd = JSON.stringify(rootGraph, null, 2).replace(/</g, '\\u003c')
  const root = replaceOrThrow(templateHtml, jsonLdTag,
    `<script type="application/ld+json">\n${rootLd}\n    </script>`, 'home JSON-LD')
  writeFileSync(templatePath, withDiscovery(root, {
    htmlLang: 'en',
    h1: app.name,
    subtitle: app.description,
    faqs: faq.mainEntity.map(item => ({q: item.name, a: item.acceptedAnswer.text})),
  }, config), 'utf8')

  for (const route of config.routes) {
    const outDir = path.join(distDir, route.slug)
    const outFile = path.join(outDir, 'index.html')
    const rendered = withDiscovery(renderSeoHtml(templateHtml, route, config.siteOrigin), route, config)
    mkdirSync(outDir, {recursive: true})
    writeFileSync(outFile, rendered, 'utf8')
    generatedFiles.push(outFile)
  }

  return generatedFiles
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isDirectExecution) {
  const files = generateSeoPages()
  for (const file of files) {
    console.log(`[seo] generated ${path.relative(PROJECT_ROOT, file)}`)
  }
}
