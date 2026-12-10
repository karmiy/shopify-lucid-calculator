import type {Language} from '../i18n'
import {localDecimal} from '../i18n'
import type {Source} from './types'
import type {MaterialRow} from './weightCalculator'

type Dates = {from: string; to: string}
const csvField = (value: string) => /[",\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value
export function makeCsv(rows: MaterialRow[], dates: Dates, source: Source) {
  return ['reporting_period_from,reporting_period_to,material_code,material_en,material_de,total_kg,source',
    ...rows.map(row => [dates.from, dates.to, row.code, row.en, row.de, row.total_kg, source].map(csvField).join(','))].join('\r\n') + '\r\n'
}
export function makeSummary(rows: MaterialRow[], dates: Dates, source: Source, language: Language) {
  const de = language === 'de'
  return [
    source === 'sample' ? (de ? 'Beispieldaten · Schätzung' : 'Sample data · Estimate') : (de ? 'Shopify-Bestellungen · Schätzung' : 'Shopify orders · Estimate'),
    dates.from + ' – ' + dates.to,
    de ? 'Annahme: ein Paket je Bestellung, sofern keine Ausnahme erfasst wurde.' : 'Assumption: one parcel per order unless overridden.',
    ...rows.map(row => row[language] + ': ' + localDecimal(row.total_kg, language) + ' kg'),
  ].join('\n')
}

export const reportTypes = ['HPM1', 'HMM1', 'HJM1'] as const
export function makeXml(rows: MaterialRow[], dates: Dates, operator: string, reportType: string) {
  if (!/^[A-Z]{2}\d{13}$/.test(operator) || !reportTypes.some(type => type === reportType) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dates.from) || !/^\d{4}-\d{2}-\d{2}$/.test(dates.to) ||
      dates.from.slice(0, 4) !== dates.to.slice(0, 4) || dates.from > dates.to ||
      rows.length !== 8 || !rows.every(row => /^\d{5}$/.test(row.code) && /^\d{1,15}\.\d{3}$/.test(row.total_kg))) return null
  const entries = rows.map(row => '        <Material><MaterialCode>' + row.code + '</MaterialCode><Mass>' +
    row.total_kg.replace('.', ',') + '</Mass></Material>').join('\n')
  return [
    '\uFEFF<?xml version="1.0" encoding="UTF-8"?>', '<Root>',
    '  <VersionNoInterface>1.0</VersionNoInterface>', '  <PackagingTypeCode>V</PackagingTypeCode>',
    '  <TypeOfReportCode>' + reportType + '</TypeOfReportCode>',
    '  <ReportingPeriodFrom>' + dates.from + '</ReportingPeriodFrom>',
    '  <ReportingPeriodTo>' + dates.to + '</ReportingPeriodTo>', '  <ListOfSystemOperators>', '    <SystemOperator>',
    '      <SystemOperatorID>' + operator + '</SystemOperatorID>', '      <ListOfMaterials>', entries,
    '      </ListOfMaterials>', '    </SystemOperator>', '  </ListOfSystemOperators>', '</Root>',
  ].join('\n')
}
