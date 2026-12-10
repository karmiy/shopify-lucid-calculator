import type {Dictionary, Language} from '../i18n'
import {GlobeIcon, ShieldCheckIcon} from './Icons'

export function Header({
  t,
  language,
  setLanguage,
  homeHref,
  heroTitle,
  heroSubtitle,
}: {
  t: Dictionary
  language: Language
  setLanguage: (language: Language) => void
  homeHref: string
  heroTitle?: string
  heroSubtitle?: string
}) {
  return <>
    <header className="masthead">
      <div className="shell flex items-center justify-between gap-4">
        <a href={homeHref} className="flex items-center gap-2.5 no-underline">
          <span aria-hidden="true" className="brand-mark">K</span>
          <strong className="text-lg font-semibold tracking-tight text-slate-900">Kealm</strong>
        </a>
        <div className="language-wrap">
          <GlobeIcon size={15}/>
          <div className="language" aria-label={language === 'de' ? 'Sprache' : 'Language'}>
            <button lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
            <button lang="de" aria-pressed={language === 'de'} onClick={() => setLanguage('de')}>DE</button>
          </div>
        </div>
      </div>
    </header>
    <div className="hero">
      <div className="shell hero-inner">
        <div>
          <span className="privacy">
            <ShieldCheckIcon size={15}/>
            {t.privacy}
          </span>
          <h1>{heroTitle ?? t.title}</h1>
          <p className="hero-sub">{heroSubtitle ?? t.intro}</p>
        </div>
      </div>
    </div>
  </>
}
