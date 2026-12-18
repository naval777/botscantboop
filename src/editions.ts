import { type Certificate } from './shared.ts'

// The web certificate and its printable/social counterpart share the same inks and artwork.
export const editions = {
  prime: {
    name: 'Prime Cut',
    ink: '#104b3e',
    paper: '#fff7d8',
    accent: '#fbc858',
    mark: 'RESERVE',
  },
  thinker: {
    name: 'Deep Thinker',
    ink: '#302254',
    paper: '#f4e6ff',
    accent: '#c9a1ff',
    mark: 'ORBITAL',
  },
  lightning: {
    name: 'Lightning Reflexes',
    ink: '#103ca2',
    paper: '#e3faff',
    accent: '#59e3ff',
    mark: 'HIGH VOLTAGE',
  },
  classified: {
    name: 'Suspiciously Human',
    ink: '#2b3036',
    paper: '#eae3cf',
    accent: '#ff8466',
    mark: 'CLASSIFIED',
  },
  potato: {
    name: 'Certified Couch Potato',
    ink: '#8e2c20',
    paper: '#fff2c9',
    accent: '#ffb933',
    mark: 'FAMILY SIZE',
  },
  holiday: {
    name: 'Holiday',
    ink: '#84203b',
    paper: '#fff5df',
    accent: '#84dfc0',
    mark: 'LIMITED RUN',
  },
}
export type Edition = keyof typeof editions

export function availableEditions(cert: Certificate) {
  // Use the same UTC window in browsers and Workers, including at the season boundaries.
  const seasonal = [cert.createdAt, cert.time].some((time) => {
    if (time == null) return false
    const date = new Date(time)
    const m = date.getUTCMonth(),
      d = date.getUTCDate()
    return (m === 11 && d >= 19) || (m === 0 && d <= 5)
  })
  return (Object.keys(editions) as Edition[]).filter((key) => key !== 'holiday' || seasonal)
}

export function selectEdition(cert: Certificate, requested?: string | null): Edition {
  return availableEditions(cert).find((k) => k === requested) ?? 'prime'
}

export function serial(cert: Certificate) {
  let id = 0
  for (const c of cert.handle) id = (Math.imul(id, 31) + c.charCodeAt(0)) >>> 0
  return 'AM-' + id.toString(16).toUpperCase().padStart(8, '0')
}

type Layer = [path: string, fill: string, stroke?: string, width?: number]
const dark = '#241e31',
  white = '#fff5de',
  gold = '#ffc038',
  red = '#e94350'
const star = 'M31 22 Q33 36 44 37 Q33 39 31 52 Q29 39 18 37 Q29 35 31 22Z'
const face: Layer[] = [
  [
    'M50 137 Q63 164 60 178 M140 138 Q136 161 145 174 M41 110 Q14 114 18 90 M161 110 Q180 117 183 93',
    'none',
    dark,
    6,
  ],
  [
    'M61 171 Q44 157 34 175 Q28 189 62 182 Z M142 171 Q159 156 168 174 Q176 187 143 183 Z',
    dark,
    dark,
    4,
  ],
  [
    'M21 91 Q5 94 6 82 Q6 76 11 76 Q9 63 18 66 Q23 66 23 76 Q33 71 29 82Z M181 94 Q196 95 195 83 Q196 76 190 77 Q192 66 185 66 Q180 65 179 77 Q169 70 171 83Z',
    white,
    dark,
    4,
  ],
  [
    'M31 94 C28 71 46 49 77 54 C112 61 110 26 149 49 C171 62 180 115 157 138 C138 158 86 165 48 144 Q29 132 31 94Z',
    '#b9344c',
    dark,
    6,
  ],
  [
    'M30 95 C28 58 52 47 81 47 C105 47 115 17 146 37 C174 55 175 109 151 128 C126 147 84 149 49 131 Q29 120 30 95Z',
    white,
    dark,
    5,
  ],
  [
    'M39 95 Q38 56 75 57 C116 58 124 21 148 55 Q174 105 143 122 C122 137 78 136 52 120 Q40 113 39 95Z',
    '#ff6a70',
    red,
    3,
  ],
  [
    'M49 88 Q48 63 71 66 Q80 71 64 81 Q57 92 49 88Z M137 110 Q155 104 155 87 Q160 110 144 116Z',
    '#ffa698',
  ],
  ['M53 104 Q66 95 73 105 Q70 113 55 111Z M125 99 Q135 89 147 95 Q144 104 129 105Z', red],
  ['M89 107 Q99 112 111 104 Q112 121 101 122 Q93 123 89 107Z', dark, dark, 3],
  ['M95 116 Q101 112 107 115 Q102 124 95 116Z', '#ffafbb'],
]
export function mascot(key: Edition): Layer[] {
  const layers: Layer[] = [...face]
  if (key === 'potato') {
    layers.splice(
      3,
      4,
      [
        'M36 101 Q29 67 68 57 Q75 25 116 34 Q166 39 164 87 Q183 144 121 150 Q44 166 36 101Z',
        '#eaa643',
        dark,
        6,
      ],
      ['M48 91 Q45 69 76 64 Q88 29 125 48 Q93 46 85 69 Q57 74 48 91Z', '#ffda73'],
      ['M58 119 l6 2 -2 5 -6 -2Z M126 49 l7 5 -4 6 -7 -4Z M135 118 l7 -3 3 6 -8 4Z', '#bf6e28'],
    )
  }
  if (key === 'classified') {
    layers.push(
      ['M52 80 L145 72 Q153 110 111 102 L101 90 L95 103 Q53 118 52 80Z', dark, dark, 4],
      ['M61 86 L78 85 M112 82 L133 80', 'none', '#b8daea', 4],
      ['M53 56 L64 15 L88 19 L116 9 L139 48 Z', '#49495e', dark, 5],
      ['M28 62 L160 43 Q172 51 156 55 L38 72 Q24 73 28 62Z', dark],
    )
  } else if (key === 'thinker') {
    layers.push(
      ['M66 95 Q76 103 85 92 M110 91 Q119 98 129 86', 'none', dark, 5],
      ['M140 11 Q115 48 162 51 Q133 71 119 46 Q110 22 140 11Z', gold, dark, 4],
      [star, gold, dark, 3],
    )
  } else {
    layers.push(
      [
        'M68 89 C67 74 83 74 83 89 C83 104 68 104 68 89Z M110 84 C110 69 126 69 126 84 C126 100 110 100 110 84Z',
        dark,
      ],
      ['M71 85 q0 -7 6 -4 q3 7 -6 4Z M113 80 q0 -7 6 -4 q3 7 -6 4Z', white],
    )
  }
  if (key === 'prime')
    layers.push(
      ['M67 56 L52 20 L79 30 L93 5 L112 26 L134 10 L126 48Z', gold, dark, 5],
      ['M65 46 L126 38 M96 29 L98 36', 'none', dark, 4],
      [star, gold, dark, 3],
    )
  if (key === 'lightning')
    layers.push([
      'M33 18 L9 52 L29 50 L22 69 L59 33 L38 36 L50 14Z M160 13 L144 38 L163 35 L160 57 L191 20 L171 25 L178 9Z',
      gold,
      dark,
      4,
    ])
  if (key === 'holiday')
    layers.push(
      ['M56 51 Q69 4 126 10 Q164 8 175 44 L141 29 L140 42Z', red, dark, 5],
      [
        'M55 43 L139 31 Q152 30 146 49 L56 62 Q42 59 55 43Z M163 42 C164 25 192 26 190 45 C189 63 162 61 163 42Z',
        white,
        dark,
        5,
      ],
    )
  if (key === 'potato')
    layers.push(
      ['M62 54 Q85 38 124 54 L144 69 L44 76Z', '#55c9b6', dark, 4],
      ['M41 74 Q87 59 150 64 L146 76 L42 85Z', white, dark, 4],
    )
  return layers
}
