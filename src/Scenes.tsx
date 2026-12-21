import { Probe, Sprite } from './Art'
import { boopTime, toys, type Duel, type Style } from './shared'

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

export function Signal({
  duel,
  holiday,
  expired = false,
}: {
  duel: Duel
  holiday: boolean
  expired?: boolean
}) {
  const opponent = duel.target || 'Challenger'
  return (
    <div className={'challengeShowcase' + (expired ? ' expired' : '')}>
      <div className="signalProbes" aria-hidden="true">
        <Probe side="left" text={expired ? 'Too slow…' : 'Beat that!'} />
        <Probe side="right" text={expired ? 'Expired!' : 'Anyone?'} />
      </div>
      <div className="challengeCard" aria-label="Challenge preview">
        <div className="challengeSide mine">
          <span className="sideTag">Target to beat</span>
          <Sprite kind={duel.sender.style} holiday={holiday} />
          <strong>{duel.name}</strong>
          <span className="targetScore">{boopTime(duel.sender.ms)}</span>
          <span className="toyTag">{toys[duel.sender.style].name}</span>
        </div>
        <div className="vsCore" aria-hidden="true">
          <span>VS</span>
        </div>
        <div className="challengeSide rival">
          <span className="sideTag">{expired ? 'Time’s up' : 'Open slot'}</span>
          <div className="mysterySlot" aria-hidden="true">
            {expired ? '✕' : '?'}
          </div>
          <strong>{opponent}</strong>
          <span className="rivalStatus">{expired ? 'No reply' : 'Waiting to boop…'}</span>
        </div>
      </div>
      {duel.greeting && <div className="challengeQuote">“{duel.greeting}”</div>}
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
