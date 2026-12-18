import { Probe, Sprite } from './Art'
import { type Style } from './shared'

export function Postage({ kind, holiday }: { kind: Style; holiday: boolean }) {
  return (
    <div className="postage" aria-hidden="true">
      <Sprite kind={kind} holiday={holiday} />
      <b>1 BOOP</b>
      <svg viewBox="0 0 100 56" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="71" cy="28" r="25" />
        <circle cx="71" cy="28" r="20" />
        <path d="M1 16Q15 7 28 16T54 16 M1 26Q15 17 28 26T54 26 M1 36Q15 27 28 36T54 36 M60 25Q62 15 71 22Q80 15 82 25L71 36Z" />
      </svg>
    </div>
  )
}

export function Signal({ kind, holiday }: { kind: Style; holiday: boolean }) {
  return (
    <div className="signal" aria-hidden="true">
      <Probe side="left" text="Hello?" />
      <Probe side="right" text="Anyone?" />
      <div>
        <Sprite kind={kind} holiday={holiday} />
      </div>
    </div>
  )
}

export function Scope({ lab = false }: { lab?: boolean }) {
  return (
    <div className={'scope' + (lab ? ' specimen' : '')} aria-hidden="true">
      <i />
      {lab && <Sprite kind="cat" />}
      <b />
      <b />
      <b />
      <b />
    </div>
  )
}
