import { useEffect, useRef, type CSSProperties } from 'react'

// Keep the drawing in CSS pixels. Only the backing buffer changes on a Retina screen.
function landscape(canvas: HTMLCanvasElement) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (!w || !h) return
  const ratio = Math.min(devicePixelRatio, Math.sqrt(16000000 / (w * h)))
  canvas.width = Math.round(w * ratio)
  canvas.height = Math.round(h * ratio)
  const c = canvas.getContext('2d')!
  c.scale(canvas.width / w, canvas.height / h)
  let seed = 2077
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const u = Math.min(h / 800, w / 750)
  function gradient(top: number, bottom: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, top, 0, bottom)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  function dot(x: number, y: number, r: number, fill: string | CanvasGradient) {
    c.fillStyle = fill
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.substring(0, 7) + '00')
    dot(x, y, r, g)
  }
  c.fillStyle = gradient(0, h * 0.81, '#1a164e', '#383282', '#6646ba', '#a367df', '#f593cf', '#ffdaa3')
  c.fillRect(0, 0, w, h)
  glow(0.45 * w, 0.76 * h, 0.61 * h, '#ffc5a976')
  glow(0.21 * w, 0.04 * h, 0.4 * h, '#8c5dfc39')
  glow(0.76 * w, 0.2 * h, 0.47 * h, '#655bff4a')
  for (let i = 0; i < Math.min(1300, (w * h) / 2200); i++) {
    const x = random() * w,
      y = random() * h * 0.71,
      r = (0.35 + random() ** 4 * 1.55) * Math.max(0.72, u)
    if (r > 1.45) glow(x, y, 4.8 * r, '#ffefec4d')
    dot(x, y, r, ['#fff2c9', '#f5dfffbb', '#a2cfff99', '#ffffff75'][i % 4])
  }

  // A little ringed planet and two moonlets in the distance.
  if (w > h * 1.22) {
    const r = u * 37
    c.save()
    c.translate(0.117 * w, 0.29 * h)
    c.rotate(-0.36)
    glow(0, 0, r * 2.5, '#da80fa70')
    dot(0, 0, r, gradient(-r, r, '#ffcfaa', '#ff8eb2', '#b264d8', '#7652c9'))
    c.save()
    c.clip()
    for (const offset of [-0.62, -0.3, 0.25, 0.57]) {
      c.beginPath()
      c.ellipse(0, -r * 1.7 + offset * r, 2.1 * r, 1.8 * r, 0, 0, Math.PI)
      c.strokeStyle = '#ffe7e232'
      c.lineWidth = 0.13 * r
      c.stroke()
    }
    c.restore()
    for (const scale of [1.65, 1.88]) {
      c.beginPath()
      c.ellipse(0, 0, r * scale, r * 0.28 * scale, 0, -0.98, Math.PI + 0.98)
      c.strokeStyle = '#ffdfcee0'
      c.lineWidth = scale === 1.65 ? r * 0.13 : r * 0.042
      c.stroke()
    }
    dot(2.08 * r, -0.7 * r, 4 * u, '#ffb1cb')
    dot(-1.45 * r, 1.22 * r, 2.25 * u, '#ffe4ab')
    c.restore()
  }
  for (const side of [0, 1]) {
    c.save()
    if (side) {
      c.translate(w, 0)
      c.scale(-1, 1)
    }
    for (let layer = 0; layer < 3; layer++) {
      const y0 = h * (0.58 + layer * 0.061)
      const size = Math.min(w * 0.2, h * 0.14) * (1 - layer * 0.18)
      const cloud = new Path2D()
      for (let i = 0; i < 24; i++) {
        const t = i / 24,
          x = t * w * (0.34 + 0.07 * layer)
        const r = size * (1 - t * 0.9) * (0.28 + random() * 0.71)
        const y = y0 + (t * 0.146 + random() * 0.023) * h
        cloud.moveTo(x + r, y)
        cloud.arc(x, y, r, 0, Math.PI * 2)
        cloud.rect(x - r, y, 2 * r, h - y)
      }
      c.fillStyle = gradient(y0 - size, y0 + h * 0.13, '#ffe2c3', '#ffacc8', '#ffacd7')
      c.fill(cloud)
      c.translate(0, u * 5)
      c.fillStyle = gradient(y0 - size, y0 + h * 0.15, '#ffadcc', '#d182dd', '#b16adb')
      c.fill(cloud)
      c.translate(0, -u * 5)
    }
    c.restore()
  }
  const shore = h * 0.808
  function pine(x: number, y: number, s: number, fill: string) {
    c.fillStyle = fill
    c.beginPath()
    c.moveTo(x, y - s)
    for (const sign of [-1, 1]) {
      if (sign === 1) c.moveTo(x, y - s)
      for (let j = 1; j < 13; j++) {
        const t = j / 13
        const width = (0.122 + random() * 0.095) * s * t
        const end = y - s + t * s
        c.quadraticCurveTo(x + sign * width * 0.52, end - s * 0.02, x + sign * width, end)
        c.lineTo(x + sign * width * 0.7, end - s * 0.006)
        c.lineTo(x + sign * width * 0.78, end + s * 0.015)
        c.lineTo(x + sign * width * 0.38, end + s * 0.002)
      }
      c.lineTo(x - sign * s * 0.008, y)
      c.closePath()
    }
    c.fill()
  }
  for (let i = 0; i < 3; i++) {
    const ridge = new Path2D()
    ridge.moveTo(0, shore)
    const ink = ['#b466bd', '#7746ae', '#463583'][i]
    for (let x = 0; x <= w; x++) {
      const t = Math.abs(x / w - 0.5) * 2
      const freq = (x / h) * 27 + 6 * i
      const noise = 0.018 * Math.sin(freq) + 0.007 * Math.sin(freq * 2.24) + 0.003 * Math.sin(freq * 4.6)
      const y = Math.min(shore, h * (0.74 + 0.038 * i - 0.107 * t + noise))
      ridge.lineTo(x, y)
      if (i === 2 && x % 3 === 0 && y < shore) pine(x, y + 3, h * (0.005 + random() * 0.021), ink)
    }
    ridge.lineTo(w, shore)
    c.fillStyle = gradient(h * 0.59, shore, ink, ['#e695c9', '#b37edb', '#8965ce'][i])
    c.fill(ridge)
  }
  c.fillStyle = gradient(shore, h, '#f9a3e2', '#865ec7', '#38297b', '#221950')
  c.fillRect(0, shore, w, h - shore)
  for (let i = 0; i < 450; i++) {
    const x = random() * w
    c.fillStyle = Math.abs(x / w - 0.5) < random() * 0.16 ? '#ffdebe8f' : '#dfa8fc52'
    c.fillRect(x, shore + (h - shore) * random(), random() * w * 0.047 + 1, random() * u * 2 + 0.3)
  }
  for (let layer = 0; layer < 3; layer++) {
    const color = ['#403283', '#2a215e', '#17153e'][layer]
    for (const side of [0, 1]) {
      const end = w * (0.39 - layer * 0.038)
      for (let i = 0; i < end; i += Math.max(u * 3, 1)) {
        const t = i / w,
          x = side ? w - i : i
        const y = h * (0.792 + 0.06 * layer + t * 0.43 + 0.012 * Math.sin(t * 17 + layer + side))
        c.fillStyle = color
        c.fillRect(x - u * 3, y, u * 6 + 2, h)
        if (t < 0.31 - layer * 0.034 && random() < 0.6)
          pine(x, y + 4, h * (0.04 + random() * 0.22) * (1 - t * 3), color)
      }
      if (layer === 2)
        [0.025, 0.082, 0.152, 0.195].forEach((t, i) => {
          pine(
            (side ? 1 - t : t) * w,
            h * 0.967,
            h * ([0.354, 0.264, 0.185, 0.13][i] + random() * 0.04),
            color,
          )
        })
    }
  }
  for (let x = 0; x < w; x += 1) {
    const t = Math.abs(x / w - 0.5) * 2
    const y = h * (1.012 - 0.101 * t * t + 0.01 * Math.sin((x / h) * 16))
    c.fillStyle = '#161333'
    c.fillRect(x, y - random() * 11 * u, 2, h)
    if (t > 0.49 && random() < 0.042) {
      const top = y - u * (10 + random() * 27)
      c.fillStyle = '#584083'
      c.fillRect(x, top, 2, y - top)
      const color = ['#ff9abd', '#9474fe', '#ffc890'][Math.floor(random() * 3)]
      for (let i = 0; i < 5; i++)
        dot(x + Math.cos(i * 1.257) * 3.2 * u, top + Math.sin(i * 1.257) * 3.2 * u, 2.7 * u, color)
      dot(x, top, u * 2.25, '#ffed9d')
    }
    if (t > 0.6 && random() < 0.042) {
      const top = y - h * random() * 0.125
      glow(x, top, 8 * u, '#ffc95c66')
      dot(x, top, 1.8 * u, '#ffdf8d')
    }
  }
}

const FLAKES = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 37 + 11) % 98,
  size: 4 + (i % 4) * 2.2,
  dur: 7 + (i % 6) * 2.1,
  delay: -(i * 0.73),
  drift: (i % 2 ? 1 : -1) * (16 + (i % 5) * 9),
}))

const FIREWORKS = [
  { x: 18, y: 22, delay: '0s', color: '#ffdf56' },
  { x: 82, y: 18, delay: '2.4s', color: '#61ffae' },
  { x: 64, y: 28, delay: '4.8s', color: '#ff8ec7' },
]

export function Sky({ holiday = false, newYear = false }: { holiday?: boolean; newYear?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const resize = () => landscape(ref.current!)
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  return (
    <div className={'sky' + (holiday ? ' winter' : '')} aria-hidden="true">
      <canvas ref={ref} />
      {[
        [7, 32],
        [21, 22],
        [32, 6],
        [49, 32],
        [78, 14],
        [92, 25],
        [82, 60],
        [25, 64],
        [12, 49],
        [67, 42],
        [95, 46],
        [60, 9],
      ].map(([x, y], i) => (
        <i
          key={i}
          className="twinkle"
          style={{ left: x + '%', top: y + '%', animationDelay: -i * 0.63 + 's' }}
        />
      ))}
      <i className="meteor" />
      <i className="meteor second" />
      {holiday && (
        <div className="snow">
          {FLAKES.map((f, i) => (
            <span
              key={i}
              style={
                {
                  left: f.x + '%',
                  width: f.size + 'px',
                  height: f.size + 'px',
                  animationDuration: f.dur + 's',
                  animationDelay: f.delay + 's',
                  '--drift': f.drift + 'px',
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}
      {holiday && newYear && (
        <div className="fireworks">
          {FIREWORKS.map((fw, i) => (
            <span
              key={i}
              style={
                {
                  left: fw.x + '%',
                  top: fw.y + '%',
                  '--fw-delay': fw.delay,
                  '--fw-color': fw.color,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}
