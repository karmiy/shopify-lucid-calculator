import {useState} from 'react'
import type {Dictionary} from '../i18n'
import {CheckIcon, CopyIcon} from './Icons'

export function CopyText({t, text, disabled, onCopy}: {t: Dictionary; text: string; disabled?: boolean; onCopy?: () => void}) {
  const [feedback, setFeedback] = useState<{text: string; copied: boolean}>()
  const current = feedback?.text === text ? feedback : null
  async function copy() {
    onCopy?.()
    try {
      await navigator.clipboard.writeText(text)
      setFeedback({text, copied: true})
    } catch {
      setFeedback({text, copied: false})
    }
  }
  return <>
    <button type="button" disabled={disabled} onClick={() => void copy()}>
      {!disabled && current?.copied ? <CheckIcon size={15}/> : <CopyIcon size={15}/>}
      {t.copy}
    </button>
    {!disabled && current?.copied && <span role="status" className="text-xs font-medium text-emerald-700">{t.copied}</span>}
    {!disabled && current && !current.copied && <label className="basis-full">{t.fallbackCopy}
      <textarea rows={5} readOnly value={text} onFocus={event => event.currentTarget.select()}/>
    </label>}
  </>
}
