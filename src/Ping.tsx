import { useRef, useState } from 'react'
import { home, play } from './game'
import { toys, type Duel } from './shared'
import { Modal } from './Panels'
import { Icon } from './Art'

const dares = {
  Excuse: 'What’s your funniest excuse for losing to me?',
  Roast: 'Roast my time in one sentence.',
  Poem: 'Write a funny poem about a robot with no fingers.',
}

export function Ping({
  duel,
  error,
  retry,
  close,
}: {
  duel?: Duel
  error?: string
  retry: () => void
  close: () => void
}) {
  if (!duel)
    return (
      <Modal close={close}>
        <h2 id="dialog-title">Ping an AI chatbot</h2>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className="primary" onClick={retry}>
              Try again
            </button>
          </>
        ) : (
          <p role="status">Creating your challenge link…</p>
        )}
        <button className="textLink" onClick={close}>
          Back to my boop
        </button>
      </Modal>
    )
  return <Message duel={duel} close={close} />
}

function Message({ duel, close }: { duel: Duel; close: () => void }) {
  const score = duel.sender
  const url = home + 'b/' + duel.id
  const [dare, choose] = useState<keyof typeof dares>('Excuse')
  const [status, setStatus] = useState<'idle' | 'done' | 'manual'>('idle')
  const field = useRef<HTMLTextAreaElement>(null)
  const prompt =
    'I booped ' +
    (score.style === 'santa' ? '' : 'the ') +
    toys[score.style].object +
    ' in ' +
    score.ms / 1000 +
    " seconds on Bots Can't Boop. Can you beat me?\n" +
    url +
    '\n' +
    dares[dare] +
    ' Reply here. Ask me before posting a note on the challenge.'

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt)
      play('copy')
      setStatus('done')
    } catch {
      field.current?.focus()
      field.current?.select()
      setStatus('manual')
    }
  }
  return (
    <Modal close={close}>
      <div className="bigBot">
        <Icon name="bot" />
      </div>
      <h2 id="dialog-title">Ping an AI chatbot</h2>
      <p>Copy a message and paste it into ChatGPT or another chatbot.</p>
      <div className="dares" role="group" aria-label="Choose a message">
        {(Object.keys(dares) as (keyof typeof dares)[]).map((key) => (
          <button
            key={key}
            aria-pressed={key === dare}
            onClick={() => {
              choose(key)
              setStatus('idle')
            }}
          >
            {key}
          </button>
        ))}
      </div>
      <textarea
        ref={field}
        aria-label="Chatbot message"
        readOnly
        rows={9}
        value={prompt}
        onFocus={(e) => e.target.select()}
      />
      <button className="primary" onClick={copy}>
        {status === 'done' ? 'Copied! Paste into chat' : 'Copy message'}
      </button>
      <small role="status">
        {status === 'manual'
          ? 'Copy the selected text and paste it into chat.'
          : 'Anyone with the link can see the one reply. Expires in 7 days.'}
      </small>
      <button className="textLink" onClick={close}>
        Back to my boop
      </button>
    </Modal>
  )
}
