import {en} from './en'
import {de} from './de'

export type Language = 'en' | 'de'
export type Dictionary = typeof en
export const dictionaries = {en, de}

export function readLanguage(): Language {
  try { return localStorage.getItem('kealm-language') === 'de' ? 'de' : 'en' }
  catch { return 'en' }
}
export function saveLanguage(language: Language) {
  try { localStorage.setItem('kealm-language', language) }
  catch { /* The current session still switches language. */ }
}
export function localDecimal(value: string, language: Language) {
  return language === 'de' ? value.replace('.', ',') : value
}
