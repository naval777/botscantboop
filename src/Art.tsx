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
export function Cat({ holiday = false }: { holiday?: boolean }) {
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
      {holiday && (
        <g transform="translate(115 -42) rotate(-7 85 55)">
          <path
            d="M36 96 Q78 8 156 54 Q118 68 124 96 Z"
            fill="#ef3d56"
            strokeWidth="9"
          />
          <circle cx="156" cy="54" r="18" fill="#fffdf6" strokeWidth="8" />
          <rect x="26" y="84" width="112" height="24" rx="12" fill="#fffdf6" strokeWidth="8" />
        </g>
      )}
    </svg>
  )
}

export function Santa() {
  const id = useId()
  return (
    <svg
      viewBox="0 0 400 320"
      className="santa"
      stroke={ink}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <Gradient id={id + 'hat'} colors={['#ff6b7a', '#eb314c', '#b91b3b']} />
        <Gradient id={id + 'skin'} colors={['#ffe6cf', '#ffd2b2', '#f7b692']} />
        <Gradient id={id + 'beard'} colors={['#ffffff', '#fff8ee', '#e9dff4']} />
        <Gradient id={id + 'nose'} colors={['#ff99ab', '#f24362', '#c82047']} />
        <Gradient id={id + 'eye'} colors={['#29173e', '#241437', '#6e4069']} />
      </defs>
      {/* Pom-pom and red Santa hat */}
      <path
        d="M84 122 C110 24 252 10 318 82 C336 101 344 128 334 148 C306 130 282 116 266 112 L94 126 Z"
        fill={'url(#' + id + 'hat)'}
        strokeWidth="10"
      />
      <path d="M134 74 Q194 42 260 66" fill="none" stroke="#ff9aa6" strokeWidth="7" opacity=".7" />
      <circle cx="336" cy="144" r="26" fill="#fffdf8" strokeWidth="9" />
      {/* Fluffy beard behind chin */}
      <path
        d="M72 178 C54 246 106 306 200 308 C294 306 346 246 328 178 C312 166 286 168 200 168 C114 168 88 166 72 178 Z"
        fill={'url(#' + id + 'beard)'}
        strokeWidth="10"
      />
      {/* Face */}
      <ellipse cx="200" cy="164" rx="108" ry="82" fill={'url(#' + id + 'skin)'} strokeWidth="10" />
      {/* White fluffy hat brim */}
      <path
        d="M72 116 C92 92 308 92 328 116 C338 134 324 150 302 146 C244 134 156 134 98 146 C76 150 62 134 72 116 Z"
        fill="#fffdf8"
        strokeWidth="10"
      />
      {/* Rosy cheeks, eyebrows & eyes */}
      {[false, true].map((right) => (
        <g key={String(right)} transform={right ? 'translate(400 0) scale(-1 1)' : ''}>
          <ellipse cx="122" cy="192" rx="24" ry="13" stroke="none" fill="#ff8f9c" opacity=".68" />
          <path d="M126 146 Q146 134 168 144" fill="none" stroke="#fffdf8" strokeWidth="12" />
          <path d="M126 146 Q146 134 168 144" fill="none" strokeWidth="4" opacity=".45" />
          <g className="eye" stroke="none">
            <ellipse cx="148" cy="172" rx="18" ry="22" fill={'url(#' + id + 'eye)'} />
            <circle cx={right ? 154 : 142} cy="164" r="6.5" fill="#fff" />
            <circle cx={right ? 142 : 155} cy="176" r="3.4" fill="#fff" />
          </g>
          <path className="happyEye" d="M128 176 Q148 152 168 176" fill="none" strokeWidth="9" />
        </g>
      ))}
      {/* Jolly smile & fluffy moustache */}
      <path d="M174 226 Q200 256 226 226 Z" fill="#e65a73" strokeWidth="7" />
      <path
        d="M200 202 C172 186 122 194 108 222 C132 238 172 234 200 218 C228 234 268 238 292 222 C278 194 228 186 200 202 Z"
        fill="#fffdf8"
        strokeWidth="9"
      />
      {/* Shiny boopable Santa nose */}
      <g className="nose">
        <ellipse cx="200" cy="198" rx="30" ry="23" fill={'url(#' + id + 'nose)'} strokeWidth="8" />
        <path stroke="#fff5f7" fill="none" strokeWidth="6" d="M184 191 Q190 185 200 186" />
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

export function Sprite({ kind, holiday = false }: { kind: Style; holiday?: boolean }) {
  const id = useId()
  if (kind === 'cat') return <Cat holiday={holiday} />
  if (kind === 'santa') return <Santa />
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
          {holiday && (
            <g>
              <path d="M60 15 Q74 4 86 16 Q72 22 60 15 Z" fill="#2cb67d" strokeWidth="3" />
              <path d="M60 15 Q46 4 34 16 Q48 22 60 15 Z" fill="#2cb67d" strokeWidth="3" />
              <circle cx="60" cy="17" r="5" fill="#ef3d56" strokeWidth="2.5" />
            </g>
          )}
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
      ) : name === 'snow' ? (
        <path d="M12 2V22 M2 12H22 M4.9 4.9L19.1 19.1 M19.1 4.9L4.9 19.1" />
      ) : name === 'users' ? (
        <>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 19C2.5 15.5 5.3 13.5 9 13.5C12.7 13.5 15.5 15.5 15.5 19" />
          <circle cx="16.8" cy="9" r="2.6" />
          <path d="M16.5 13.8C19.2 14.1 21.5 15.8 21.5 19" />
        </>
      ) : (
        <path d="M7 8C7 2 17 2 17 8C17 12 12 12 12 15M12 20V19.5" />
      )}
    </svg>
  )
}

export function Burst({ style }: { style: Style }) {
  const sound = {
    cat: 'Mrrp!',
    bell: 'Ding!',
    arcade: 'Boop!',
    stamp: 'Bam!',
    santa: 'Ho-ho!',
  }[style]
  return (
    <div className="burst" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} style={{ '--angle': i * 30 + 'deg' } as CSSProperties}>
          {i % 2 ? '✦' : style === 'cat' ? '♥' : style === 'santa' ? '❄' : '★'}
        </i>
      ))}
      <b>{sound}</b>
    </div>
  )
}

export function Confetti({ kind = 'win' }: { kind?: 'win' | 'pair' }) {
  const glyphs = kind === 'pair' ? ['♥', '✦', '★', '●'] : ['✦', '★', '●', '◆']
  return (
    <div className={'confetti ' + kind} aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) => {
        const angle = (i * 20 - 170) + (i % 3) * 6
        const dist = 120 + (i % 4) * 38
        return (
          <i
            key={i}
            style={
              {
                '--a': angle + 'deg',
                '--d': dist + 'px',
                '--t': (i % 5) * 45 + 'ms',
              } as CSSProperties
            }
          >
            {glyphs[i % glyphs.length]}
          </i>
        )
      })}
    </div>
  )
}
