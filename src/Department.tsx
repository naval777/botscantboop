import { type CSSProperties, useState } from 'react'
import { availableEditions, editions, mascot, serial, type Edition } from './editions'
import { certificateLink, home, registry, freshnessCountdown, seconds, ago } from './game'
import { formatProfileUrl, freshness, grades, handleError, type Certificate } from './shared'

export function Inspector({ edition = 'prime' }: { edition?: Edition }) {
  return (
    <svg viewBox="0 0 200 200" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {mascot(edition).map(([d, fill, stroke, strokeWidth], i) => (
        <path key={i} {...{ d, fill, stroke, strokeWidth }} />
      ))}
    </svg>
  )
}

export function DepartmentHeader() {
  return (
    <header className="bureauHead">
      <a className="bureauBrand" href={registry}>
        <Inspector />
        <span>
          Department of
          <br />
          Ambient Meat
        </span>
      </a>
      <nav>
        <a href={registry}>Look up a certificate</a>
        <a href={home}>Bots Can’t Boop ↗</a>
      </nav>
    </header>
  )
}

export function Registry() {
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  return (
    <section className="registry">
      <div className="agencySeal">
        <Inspector />
        <b>★ EST. 2026 ★</b>
      </div>
      <div>
        <div className="typeLabel">Public records / Form AM–01</div>
        <h1>
          Is it made
          <br />
          of <em>meat?</em>
        </h1>
        <p>
          Enter a public handle to inspect a Meat Certificate, check its freshness and find out who
          needs another boop.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const handle = query.trim().toLowerCase().replace(/^@/, '')
            const issue = handleError(handle)
            if (issue) setError(issue)
            else location.assign(certificateLink(handle))
          }}
        >
          <label>
            Public handle
            <input
              required
              autoCapitalize="none"
              maxLength={25}
              placeholder="your-name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button className="primary">Look up →</button>
        </form>
        {error && <p role="alert">{error}</p>}
        <a href={home}>Boop to claim your own certificate ↗</a>
      </div>
    </section>
  )
}

export function License({
  cert,
  now,
  edition,
  change,
  profile,
}: {
  cert: Certificate
  now: number
  edition: Edition
  change: (key: Edition) => void
  profile: string
}) {
  const level = freshness(cert.time, now)
  const theme = editions[edition]
  const keys = availableEditions(cert)
  const month = new Date(cert.time).toLocaleString('en', { month: 'long' })
  return (
    <div className="collection">
      <div className="fileTab">AM–02 / Meat Certificate</div>
      <div
        className={'certificate level' + level + ' ' + edition}
        key={edition}
        style={
          { '--print': theme.ink, '--stock': theme.paper, '--foil': theme.accent } as CSSProperties
        }
      >
        <div className="dept">★ Department of Ambient Meat ★</div>
        <div className="idBody">
          <div className="portrait">
            <Inspector edition={edition} />
            <b>{theme.mark}</b>
          </div>
          <div className="identity">
            <span className="typeLabel">Registered specimen</span>
            <h2>
              <em>{cert.handle}</em> is made of meat.
            </h2>
            <div className="fresh">{grades[level]}</div>
          </div>
        </div>
        <div className="idStrip">
          <div>
            <b>{serial(cert)}</b>
            <span>{theme.name} edition</span>
          </div>
          <div>
            <b>
              {cert.totalBoops ?? 1} {cert.totalBoops && cert.totalBoops > 1 ? 'boops' : 'boop'}
            </b>
            <span>
              {cert.bestReflexMs != null ? 'Best ' + seconds(cert.bestReflexMs) : 'On file'}
            </span>
          </div>
          <i aria-hidden="true" />
        </div>
      </div>
      <div className="editionPicker" role="group" aria-label="Certificate edition">
        {keys.map((key) => (
          <button
            key={key}
            aria-label={editions[key].name}
            aria-pressed={edition === key}
            title={editions[key].name}
            style={{ background: editions[key].paper, color: editions[key].ink }}
            onClick={() => change(key)}
          >
            <Inspector edition={key} />
          </button>
        ))}
      </div>
      <div className="typeLabel" aria-live="polite">
        Edition {keys.indexOf(edition) + 1} / {keys.length} · {theme.name}
      </div>
      <div className="inspection">
        <div
          className="freshMeter"
          role="img"
          aria-label={`Freshness stage ${4 - level} of 4: ${grades[level]}`}
        >
          {[0, 1, 2, 3].map((s) => (
            <span key={s} className={s <= 3 - level ? 'filled' : ''} />
          ))}
        </div>
        <b>
          {
            [
              'Actively metabolizing.',
              'Still probably cellular.',
              'Sniff test advised.',
              'Unrefrigerated since ' + month + '.',
            ][level]
          }
        </b>
        <span>Last check-in {ago(cert.time, now)}</span>
        <span className="countdown">{freshnessCountdown(cert.time, now)}</span>
      </div>
      {profile && (
        <a className="boundProfile" href={profile} rel="me noopener noreferrer" target="_blank">
          Linked to {formatProfileUrl(profile)} ↗
        </a>
      )}
    </div>
  )
}
