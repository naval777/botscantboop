import { useEffect, useRef, useState, type RefObject } from 'react'
import { prints } from './cardArt'
import { play } from './game'
import { Postage } from './Scenes'
import { stationery, type Duel, type GreetingCard } from './shared'

type Letter = GreetingCard & { name: string; greeting: string }

const images = new Map<string, Promise<HTMLImageElement>>()
function illustration(src: string) {
  if (!images.has(src)) {
    const img = new Image()
    img.src = src
    images.set(
      src,
      img.decode().then(() => img),
    )
  }
  return images.get(src)!
}

function drawLetter(canvas: HTMLCanvasElement, art: HTMLImageElement, letter: Letter) {
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  const print = prints.find((p) => p.design === letter.design)!
  const ink = '#203555',
    scarlet = '#b63243'
  ctx.fillStyle = '#fff7dc'
  ctx.fillRect(0, 0, 800, 1000)
  ctx.drawImage(art, 18, 18, 764, 525)
  ctx.textAlign = 'center'
  ctx.fillStyle = print.titleInk
  ctx.font = '850 64px "Fraunces Variable", Georgia'
  ctx.fillText(print.title, 400, 113, 655)
  ctx.strokeStyle = ink
  ctx.lineWidth = 2
  ctx.strokeRect(17, 17, 766, 966)
  ctx.strokeStyle = '#c79364'
  ctx.setLineDash([5, 8])
  ctx.strokeRect(8, 8, 784, 984)
  ctx.setLineDash([])
  ctx.fillStyle = scarlet
  ctx.font = '700 48px "Caveat Variable", cursive'
  ctx.fillText(letter.to ? 'Dear ' + letter.to + ',' : 'For you,', 400, 601, 670)
  ctx.fillStyle = ink
  // Fit whole words first, then wrap long names, scripts without spaces and emoji by grapheme.
  const chars =
    typeof Intl.Segmenter === 'function'
      ? Array.from(
          new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(letter.greeting),
          (x) => x.segment,
        )
      : Array.from(letter.greeting)
  let lines: string[] = []
  let size = 49
  for (; size >= 18; size--) {
    ctx.font = `650 ${size}px "Caveat Variable", cursive`
    lines = []
    let line = ''
    for (const ch of chars) {
      if (ch === '\n') {
        lines.push(line)
        line = ''
        continue
      }
      if (ctx.measureText(line + ch).width > 669) {
        const split = line.lastIndexOf(' ')
        if (split > 0 && ch !== ' ') {
          lines.push(line.slice(0, split))
          line = line.slice(split + 1)
        } else {
          lines.push(line)
          line = ''
        }
      }
      line += ch
      line = line.trimStart()
    }
    if (line) lines.push(line)
    if (lines.length * size * 1.17 < 234) break
  }
  lines.forEach((line, i) =>
    ctx.fillText(line, 400, 727 + size * 0.28 + (i - (lines.length - 1) / 2) * size * 1.17, 670),
  )
  ctx.font = '700 46px "Caveat Variable", cursive'
  ctx.fillStyle = scarlet
  ctx.fillText('— ' + letter.name, 400, 891, 674)
  ctx.font = '700 18px "Space Mono", monospace'
  ctx.fillStyle = ink
  ctx.fillText('B O T S C A N T B O O P . C O M', 400, 950)
  for (const x of [154, 646]) {
    ctx.fillStyle = scarlet
    ctx.font = '28px Georgia'
    ctx.fillText('♥', x, 951)
    ctx.fillRect(x === 154 ? 60 : 672, 940, 68, 2)
  }
}

type PrintRef = RefObject<HTMLCanvasElement | null>
export function Keepsake({ letter, printRef }: { letter: Letter; printRef?: PrintRef }) {
  const local = useRef<HTMLCanvasElement>(null)
  const ref = printRef || local
  const { name, to, greeting, design } = letter
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    const print = prints.find((p) => p.design === design)!
    const fonts = [
      '850 64px "Fraunces Variable"',
      '650 49px "Caveat Variable"',
      '700 48px "Caveat Variable"',
      '700 18px "Space Mono"',
    ]
    Promise.all([
      illustration(print.src),
      ...fonts.map((font) => document.fonts.load(font).catch(() => [])),
    ])
      .then(([img]) => {
        if (cancelled || !ref.current) return
        drawLetter(ref.current, img, { name, to, greeting, design })
        ref.current.dataset.ready = 'true'
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [ref, design, name, to, greeting])
  const text = `${stationery[design].title} — For ${to || 'you'}. ${greeting} — ${name}`
  if (failed) return <p className="paperFallback">{text}</p>
  return (
    <canvas
      className="keepsake"
      width={1600}
      height={2000}
      role="img"
      aria-label={text}
      ref={ref}
    />
  )
}

export function printBlob(ref: PrintRef) {
  return new Promise<Blob>((resolve, reject) => {
    if (!ref.current?.dataset.ready) return reject(Error('Still drawing'))
    ref.current.toBlob((b) => (b ? resolve(b) : reject(Error('Image unavailable'))), 'image/png')
  })
}

export function letterFrom(duel: Duel): Letter {
  const card = duel.card!
  return { ...card, name: duel.name, greeting: duel.greeting || stationery[card.design].wish }
}

export function Envelope({ duel, open }: { duel: Duel; open: () => void }) {
  return (
    <button
      className="envelope"
      aria-label={`Open your card from ${duel.name}`}
      onClick={() => {
        play('select')
        open()
      }}
    >
      <span className="airmail">
        <span className="fold" />
        <span className="typeLabel">★ Interstellar post</span>
        <Postage kind={duel.sender.style} holiday={duel.card?.design === 'snow'} />
        <span className="wax">♥</span>
        <strong>For {duel.card?.to || 'you'}</strong>
        <span className="signed">From {duel.name}</span>
      </span>
      <span className="primary">Open your card</span>
    </button>
  )
}
