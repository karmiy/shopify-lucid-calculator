import type {Dictionary, Language} from '../i18n'
import type {Order, Weights} from '../lib/types'
import {materials} from '../lib/zsvr'
import {emptyWeights, parseMilligrams, presets} from '../lib/weightCalculator'
import {CheckCircle2Icon} from './Icons'

function WeightVector({t, language, year, label, value, onChange, hint, primary}: {
  t: Dictionary; language: Language; year: number; label: string; value: Weights
  onChange: (value: Weights) => void; hint?: string; primary?: boolean
}) {
  return <details className="vector">
    <summary>
      <strong>{label}</strong>
      {value.confirmed && <span className="vector-confirmed"><CheckCircle2Icon size={15}/></span>}
    </summary>
    <div className="stack mt-4">
      {hint && <p className="muted">{hint}</p>}
      {primary && <div className="actions">
        <button onClick={() => onChange({confirmed: false, grams: presets.sleeve})}>{t.presetSleeve}</button>
        <button onClick={() => onChange({confirmed: false, grams: presets.bag})}>{t.presetBag}</button>
      </div>}
      <div className="mass-inputs">
        {materials(year).map(material => {
          const valueText = value.grams[material.key] ?? ''
          const invalid = parseMilligrams(valueText) === null
          return <label key={material.key}>{material[language]} (g)
            <input inputMode="decimal" aria-invalid={invalid} value={valueText} placeholder="0"
              onChange={event => onChange({confirmed: false, grams: {...value.grams, [material.key]: event.currentTarget.value}})}/>
            {invalid && <small role="alert">{t.invalidWeight}</small>}
          </label>
        })}
      </div>
      <div className="actions">
        <label className="check"><input type="checkbox" checked={value.confirmed}
          onChange={event => onChange({...value, confirmed: event.currentTarget.checked})}/>{t.confirmWeight}</label>
        <button className="subtle" onClick={() => onChange({confirmed: true, grams: {}})}>{t.explicitZero}</button>
      </div>
    </div>
  </details>
}

export function WeightEditorPanel({t, language, year, mappings, primary, editPrimary, bands, editBand, bounds, editBound, orders, overrides, editOverride}: {
  t: Dictionary; language: Language; year: number; mappings: Map<string, Set<string>>
  primary: Map<string, Weights>; editPrimary: (key: string, value: Weights) => void
  bands: readonly Weights[]; editBand: (index: number, value: Weights) => void
  bounds: readonly [number, number]; editBound: (index: number, value: number) => void
  orders: Order[]; overrides: Map<string, Weights>; editOverride: (key: string, value?: Weights) => void
}) {
  const context = {t, language, year}
  return <section className="panel">
    <h2>{t.weights}</h2>
    <h3>{t.primary}</h3>
    <p className="muted">{t.primaryHelp}</p>
    <div className="stack mt-3">
      {[...mappings].map(([key, names]) => <WeightVector key={key} {...context} primary
        label={key.slice(key.indexOf(':') + 1)} value={primary.get(key) ?? emptyWeights}
        hint={[...names, key.startsWith('name:') ? t.fallback : names.size > 1 ? t.different : ''].filter(Boolean).join(' · ')}
        onChange={value => editPrimary(key, value)}/>)}
    </div>
    <h3>{t.parcel}</h3>
    <p className="muted">{t.parcelHelp}</p>
    <div className="grid grid-cols-2 gap-3 my-3">
      {(['smallLimit', 'mediumLimit'] as const).map((key, index) => <label key={key}>{t[key]}
        <input type="number" min="1" value={Number.isNaN(bounds[index]) ? '' : bounds[index]}
          onChange={event => editBound(index, event.currentTarget.valueAsNumber)}/></label>)}
    </div>
    <div className="stack">
      {(['small', 'medium', 'large'] as const).map((key, index) => <WeightVector key={key} {...context} label={t[key]}
        value={bands[index] ?? emptyWeights} onChange={value => editBand(index, value)}/>)}
    </div>
    {orders.length > 0 && <details className="mt-4"><summary>{t.overrides}</summary>
      <div className="stack mt-3 review-list">
        {orders.map(order => {
          const custom = overrides.get(order.name)
          return <div key={order.name}><label className="check"><input type="checkbox" checked={!!custom}
            onChange={event => editOverride(order.name, event.currentTarget.checked ? emptyWeights : undefined)}/>
            {t.useOverride} · {order.name}</label>
            {custom && <WeightVector {...context} label={order.name} value={custom} onChange={value => editOverride(order.name, value)}/>}
          </div>
        })}
      </div>
    </details>}
  </section>
}
