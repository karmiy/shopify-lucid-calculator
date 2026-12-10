import {expect, test, vi} from 'vitest'
import {dictionaries, localDecimal, readLanguage} from '../src/i18n'

test('both dictionaries contain every key and no empty values', () => {
  expect(Object.keys(dictionaries.de).sort()).toEqual(Object.keys(dictionaries.en).sort())
  for (const dictionary of Object.values(dictionaries)) expect(Object.values(dictionary).every(Boolean)).toBe(true)
})
test('formats decimal separators without converting exact quantities to floats', () => {
  expect(localDecimal('0.120', 'en')).toBe('0.120')
  expect(localDecimal('0.120', 'de')).toBe('0,120')
})
test('defaults to English when storage throws', () => {
  const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw Error() })
  try { expect(readLanguage()).toBe('en') } finally { spy.mockRestore() }
})
