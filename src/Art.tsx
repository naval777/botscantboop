import { useEffect, useId, useRef, type CSSProperties } from 'react'
import type { Style } from './shared'

const ink = '#2b1948'

function Gradient({ id, colors }: { id: string; colors: string[] }) {
  return (
    <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
      {colors.map((color, i) => (
        <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />
      ))}
    </linearGradient>
  )
}

const head =
  'M43 140 Q28 0 69 13 Q95 17 140 59 Q153 54 178 53 Q165 45 168 39 Q169 34 199 47 Q194 33 199 31 Q205 29 223 50 L253 57 Q307 10 333 13 Q370 17 357 141 C428 245 329 302 200 302 C67 302 -27 245 43 140Z'
export function Cat() {
  const id = useId()
  return (
    <svg
      viewBox="0 0 400 320"
      className="cat"
      stroke={ink}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={id + 'mask'}>
          <path d={head} />
        </clipPath>
        <Gradient id={id + 'fur'} colors={['#fffdf2', '#fff9ea', '#ffe1c9']} />
        <Gradient id={id + 'patch'} colors={['#ffce73', '#ffa650', '#ff884c']} />
        <Gradient id={id + 'ear'} colors={['#ec6274', '#ffbbab']} />
        <Gradient id={id + 'pink'} colors={['#ffa6b9', '#ff7996', '#e94975']} />
        <Gradient id={id + 'eye'} colors={['#29173e', '#241437', '#6e4069']} />
      </defs>
      <g clipPath={'url(#' + id + 'mask)'} stroke="none">
        <path d={head} fill={'url(#' + id + 'fur)'} />
        <path
          fill={'url(#' + id + 'patch)'}
          d="M0 172 Q89 184 147 113 Q171 85 159 29 L0 0Z M244 36 Q286 117 389 84 V0H244Z"
        />
        <path d="M100 152 Q158 132 163 63 Q169 124 100 152" fill="#ffeed7" />
        <path
          d="M94 145 Q113 132 123 108 Q120 133 94 145M119 52 Q145 67 156 100 Q141 78 119 81"
          fill="#ee7739"
        />
        <path d="M22 193 C35 302 350 331 378 186 L399 321H0Z" fill="#e29192" opacity=".41" />
        <path
          d="M36 142 Q37 114 61 98 L5 122 M364 141 Q358 111 334 98 L388 125"
          fill="#e78d72"
          opacity=".35"
        />
        <path d={head} fill="none" stroke="#fff" strokeWidth="31" opacity=".35" />
      </g>
      <path strokeWidth="11" fill="none" d={head} />
      {[false, true].map((right) => (
        <g key={String(right)} transform={right ? 'translate(400 0) scale(-1 1)' : ''}>
          <path
            fill={'url(#' + id + 'ear)'}
            stroke="#713255"
            strokeWidth="7"
            d="M67 111 Q55 40 73 44 Q90 48 114 78 Q89 87 67 111Z"
          />
          <path fill="#fff1d9" stroke="none" d="M55 120 Q69 98 84 91 L78 103 L98 97 Q76 108 67 122Z" />
          <ellipse cx="79" cy="215" rx="29" ry="15" stroke="none" fill="#ff9ea5" />
          <path stroke="#f37387" strokeWidth="4" d="M70 210l-4 8m15-8-4 8m15-8-4 8" />
          <g className="eye" stroke="none">
            <ellipse cx="121" cy="175" rx="32" ry="38" fill={'url(#' + id + 'eye)'} />
            <path d="M96 183 Q109 209 144 193 Q115 219 96 183Z" fill="#a36985" />
            <circle cx={right ? 132 : 111} cy="161" r="11" fill="#fff" />
            <circle cx={right ? 109 : 133} cy="181" r="5.6" fill="#fff" />
          </g>
          <path className="happyEye" d="M94 183 Q119 146 146 182" fill="none" strokeWidth="11" />
          <path d="M50 193 Q29 182 7 183 M50 218 Q29 218 10 227" fill="none" strokeWidth="8" />
          <path
            d="M106 119 Q114 112 125 114"
            fill="none"
            stroke="#633443"
            strokeWidth="6"
            opacity=".68"
          />
        </g>
      ))}
      <path fill="#ff849b" strokeWidth="7" d="M182 231 C182 269 219 269 219 231 L200 222Z" />
      <path d="M200 213V222" strokeWidth="7" />
      <path d="M170 223 Q184 239 200 222 Q216 239 230 223" fill="#fff4dc" strokeWidth="8" />
      <g className="nose">
        <path
          fill="#cb6278"
          stroke="none"
          opacity=".36"
          d="M163 196 C163 178 238 181 238 196 C236 215 214 230 200 230 C183 230 163 211 163 196"
        />
        <path
          fill={'url(#' + id + 'pink)'}
          strokeWidth="8"
          d="M200 181 C247 173 239 205 209 219 Q200 224 191 219 C161 205 153 173 200 181Z"
        />
        <path stroke="#fff6ee" fill="none" strokeWidth="6" d="M179 193 Q182 188 190 189" />
      </g>
    </svg>
  )
}

export function Probe({ side, text }: { side: 'left' | 'right'; text: string }) {
  const id = useId()
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const look = (event: PointerEvent) => {
      const el = ref.current!
      const r = el.getBoundingClientRect()
      el.style.setProperty(
        '--dx',
        Math.max(-9, Math.min(9, (event.clientX - r.left - r.width / 2) / 27)) + '%',
      )
      el.style.setProperty(
        '--dy',
        Math.max(-6, Math.min(6, (event.clientY - r.top - r.height / 2) / 24)) + '%',
      )
    }
    window.addEventListener('pointermove', look)
    return () => window.removeEventListener('pointermove', look)
  }, [])
  const accent = side === 'left' ? '#50ffec' : '#ff8fc7'
  return (
    <aside className={'probe ' + side} aria-hidden="true">
      {text && (
        <div className="bubble" key={text}>
          {text}
        </div>
      )}
      <svg ref={ref} viewBox="0 0 130 135" stroke={ink} strokeWidth="5" fill={accent}>
        <defs>
          <Gradient id={id + 'shell'} colors={['#ffffff', '#e7eaff', '#a092db']} />
          <Gradient id={id + 'glass'} colors={['#463864', '#231739', '#170f32']} />
        </defs>
        <g stroke="none" className="jet">
          <path d="M45 102 Q47 119 65 135 Q84 119 85 102" opacity=".6" />
          <path d="M50 102 Q52 118 65 127 Q77 119 80 102" />
          <path d="M56 103 Q58 113 65 118 Q72 113 74 103" fill="#fff" />
        </g>
        <path d="M65 37V16" />
        <circle cx="65" cy="12" r="9" />
        <circle cx="62" cy="9" r="2.6" fill="white" stroke="none" />
        <rect x="41" y="84" width="48" height="23" rx="12" />
        <rect x="3" y="54" width="124" height="33" rx="15" />
        <path
          fill={'url(#' + id + 'shell)'}
          d="M13 69 Q12 30 65 30 Q118 30 117 69 Q117 100 65 100 Q13 100 13 69Z"
        />
        <rect x="26" y="43" width="78" height="45" rx="22" fill={'url(#' + id + 'glass)'} />
        <path
          d="M36 62Q39 51 51 51"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          stroke="#9484ce"
        />
        <g className="pupils" stroke="none" style={{ color: accent }}>
          <rect x="44" y="55" width="11" height="22" rx="6" />
          <rect x="75" y="55" width="11" height="22" rx="6" />
        </g>
      </svg>
    </aside>
  )
}

export function Sprite({ kind }: { kind: Style }) {
  const id = useId()
  if (kind === 'cat') return <Cat />
  const gold = 'url(#' + id + 'gold)'
  const metal = 'url(#' + id + 'metal)'
  const red = 'url(#' + id + 'red)'
  return (
    <svg
      viewBox="0 0 120 110"
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeWidth="4"
      stroke={ink}
      fill="none"
      aria-hidden="true"
      className={kind}
    >
      <defs>
        <linearGradient id={id + 'gold'}>
          <stop stopColor="#e07825" />
          <stop offset=".26" stopColor="#ffcc43" />
          <stop offset=".45" stopColor="#fff599" />
          <stop offset=".76" stopColor="#ffb520" />
          <stop offset="1" stopColor="#c3532a" />
        </linearGradient>
        <Gradient id={id + 'red'} colors={['#ff9396', '#ff354f', '#bf2151']} />
        <Gradient id={id + 'metal'} colors={['#f5f0ff', '#a9a3dc', '#575182']} />
      </defs>
      {kind === 'bell' ? (
        <>
          <circle cx="60" cy="15" r="10" fill={gold} />
          <circle cx="60" cy="86" r="16" fill={gold} />
          <path d="M13 83 C43 69 12 19 60 15 C108 19 77 69 107 83Z" fill={gold} />
          <rect x="9" y="78" width="102" height="13" rx="6" fill={gold} />
          <path stroke="#fffce4" d="M40 45 Q42 32 52 29 M39 53L39 55M21 83H54" />
          <path stroke="#b85920" d="M32 68H88" strokeWidth="2" />
        </>
      ) : kind === 'arcade' ? (
        <>
          <path fill={metal} d="M5 60V79C5 109 115 109 115 79V60" />
          <ellipse cx="60" cy="61" rx="55" ry="23" fill="#d6ceef" />
          <ellipse cx="60" cy="60" rx="47" ry="18" fill={ink} />
          <g className="redCap">
            <path d="M17 34V56C17 81 103 81 103 56V34" fill="#bc1b4c" />
            <ellipse cx="60" cy="35" rx="43" ry="20" fill={red} />
            <path d="M30 34Q36 24 59 24 M69 24H72" stroke="#ffe7dc" strokeWidth="5" />
            <path d="M20 40C30 60 90 60 100 40" stroke="#ff827e" strokeWidth="2" />
          </g>
        </>
      ) : (
        <>
          <path fill={red} d="M43 68C53 49 36 43 36 26C36 0 84 0 84 26C84 43 67 49 77 68Z" />
          <path stroke="#fff3c9" d="M46 25Q48 17 57 17" />
          <rect x="41" y="56" width="38" height="12" rx="6" fill={gold} />
          <rect x="12" y="84" width="96" height="17" rx="5" fill={red} />
          <path fill={gold} d="M11 88Q6 65 29 65H91Q114 65 109 88Z" />
          <path d="M22 75Q25 71 33 71H57" stroke="#fff8ca" />
        </>
      )}
    </svg>
  )
}

export function Icon({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      aria-hidden="true"
    >
      {name === 'sound' || name === 'mute' ? (
        <>
          <path d="M3 9H6L11 5V19L6 15H3Z" fill="currentColor" />
          <path
            d={name === 'sound' ? 'M15 8Q19 12 15 16M18 5Q25 12 18 19' : 'M16 10L21 15 M16 15L21 10'}
          />
        </>
      ) : name === 'bot' ? (
        <>
          <rect x="3" y="7" width="18" height="13" rx="5" />
          <path d="M9 12V15 M15 12V15 M12 3V6 M1 12V15 M23 12V15" />
        </>
      ) : name === 'close' ? (
        <path d="M5 5L19 19M19 5L5 19" />
      ) : name === 'code' ? (
        <path d="M7 7L2 12L7 17 M17 7L22 12L17 17 M14 4L10 20" />
      ) : (
        <path d="M7 8C7 2 17 2 17 8C17 12 12 12 12 15M12 20V19.5" />
      )}
    </svg>
  )
}

export function Burst({ style }: { style: Style }) {
  const sound = { cat: 'Mrrp!', bell: 'Ding!', arcade: 'Boop!', stamp: 'Bam!' }[style]
  return (
    <div className="burst" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} style={{ '--angle': i * 30 + 'deg' } as CSSProperties}>
          {i % 2 ? '✦' : style === 'cat' ? '♥' : '★'}
        </i>
      ))}
      <b>{sound}</b>
    </div>
  )
}
