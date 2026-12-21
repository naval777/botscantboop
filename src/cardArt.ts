import { stationery, type Design } from './shared'

// All paths use the same 800 × 550 print area. Only static art goes into SVG.
// Personal writing is painted separately as plain text.
const ink = '#462137'
const cream = '#fff7dc'
const red = '#e04546'
const pink = '#ff8a96'
const gold = '#ffbf43'
const teal = '#136678'

function place(art: string, x: number, y: number, scale = 1, tilt = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${scale})">${art}</g>`
}
function dots(count: number, draw: (i: number) => string) {
  return Array.from({ length: count }, (_, i) => draw(i)).join('')
}

const heart = `<path fill="${red}" stroke="${ink}" stroke-width="4" d="M0 30C-68-8-22-49 0-18C24-50 67-8 0 30Z"/><path d="M-22-7Q-22-16-15-16" fill="none" stroke="${cream}" stroke-width="5"/>`
const spark = `<path fill="#ffe293" d="M0-26Q2-3 20 0Q2 3 0 26Q-2 3-20 0Q-2-3 0-26"/>`
const star = `<path d="M0-35L11-12L37-9L18 9L22 35L0 22L-23 35L-18 9L-37-9L-11-12Z" fill="${gold}" stroke="${ink}" stroke-width="4"/>`
const cloud = `<path fill="${cream}" d="M0 0Q2-35 44-33C50-92 135-96 154-49Q216-67 222-15Q272-22 276 0Z"/>`
const paw = `<ellipse fill="${cream}" stroke="${ink}" stroke-width="7" rx="30" ry="26"/><path d="M-8 15v8M7 15v8" stroke="${ink}" stroke-width="4"/>`
function cat(sleep = false, grey = false) {
  const fur = grey ? '#74709a' : '#f59037'
  return `<g stroke="${ink}" stroke-width="7">
    <path fill="${cream}" d="M-115-20Q-128-131-98-112L-44-77Q0-89 44-77L102-112Q126-124 114-20C181 114-184 117-115-20Z"/>
    <path fill="${fur}" stroke="none" d="M-111-23Q-121-124-99-108L-44-73L-5-79Q-42 10-120 5ZM44-73L101-107Q121-125 110-21Q56-29 44-73Z"/>
    <path stroke-width="4" fill="${pink}" d="M-99-45L-102-95L-66-69ZM99-45L102-95L66-69Z"/>
    <path d="M-80-13L-61-19M-55-41L-42-28" stroke="${ink}" stroke-width="5" opacity=".48"/>
    ${[-1, 1]
      .map(
        (side) => `<g transform="scale(${side} 1)" stroke-width="5">
      <ellipse cx="80" cy="26" rx="25" ry="13" fill="${pink}" stroke="none"/>
      <path d="M68 29l5-7M80 29l5-7M92 29l5-7" stroke="${red}" stroke-width="3"/>
      ${sleep ? '<path d="M34-3Q49 19 68-4" fill="none" stroke-width="9"/>' : `<ellipse cx="52" cy="-3" rx="18" ry="23" fill="${ink}"/><g fill="white" stroke="none"><circle cx="46" cy="-12" r="8"/><circle cx="60" cy="6" r="4"/></g>`}
      <path d="M110 12l33-6M109 27l32 6"/>
    </g>`,
      )
      .join('')}
    <path fill="${pink}" stroke-width="5" d="M-14 26Q0 66 14 26M0 19Q-32-1 0 2Q32-1 0 19Z"/>
    <path fill="none" stroke-width="5" d="M-23 19Q-16 36 0 19Q16 36 23 19"/>
  </g>`
}
const clouds =
  place(cloud, -100, 290, 1.1) +
  place(cloud, 604, 254, 1.2) +
  place(cloud, 548, 478, 1.7) +
  place(cloud, -78, 503, 1.3)
const sky = `${clouds}
<path d="M-10 405Q120 475 165 374T84 374T343 466" stroke="${teal}" stroke-width="5" stroke-dasharray="12 14" fill="none"/>
${place(heart, 193, 184, 0.85, -18)}${place(heart, 582, 212, 0.56, 17)}
<g transform="rotate(-9 400 356)">
  <path fill="${red}" stroke="${ink}" stroke-width="7" d="M396 341Q307 289 242 340L184 316L202 368Q265 402 326 363Z"/>
  ${place(cat(), 390, 284, 1.03)}
  <path stroke="${ink}" stroke-width="8" fill="#eb534b" d="M120 352L695 324L323 519L312 439Z"/>
  <path stroke="${ink}" stroke-width="7" fill="#a52e49" d="M313 439L695 324L376 453L323 519Z"/>
  <path stroke="${ink}" stroke-width="7" fill="#ff9c80" d="M370 444L695 324L506 532Z"/>
  <path stroke="${cream}" stroke-width="6" d="M418 447l80 51M481 433l57 35"/>
  ${place(paw, 313, 340, 0.94)}${place(paw, 465, 338, 0.94)}
</g>${place(star, 660, 456, 0.65, 12)}`
const moon = `
${dots(52, (i) => `<circle cx="${(i * 83) % 796}" cy="${140 + ((i * 137) % 387)}" r="${(i % 4) + 1}" fill="${cream}"/>`)}
${place(star, 123, 190, 0.68, -20)}${place(star, 677, 322, 0.97, 13)}
<path fill="#ffc65b" stroke="${ink}" stroke-width="9" d="M260 141C-4 440 554 736 622 206C507 439 197 351 260 141Z"/>
${place(cat(true), 350, 299, 0.75, 10)}${place(cat(true, true), 501, 285, 0.66, -10)}
<path fill="#ffe69a" stroke="${ink}" stroke-width="7" d="M222 280Q430 477 619 216C580 548 282 578 222 280Z"/>
${place(paw, 297, 338, 0.67, 25)}${place(paw, 565, 291, 0.63, -25)}
${place(heart, 434, 174, 0.87, 5)}${place(heart, 614, 155, 0.45, 19)}${place(cloud, -62, 522, 1.4)}${place(cloud, 472, 524, 1.5)}`
const birthday = `
${dots(46, (i) => `<path transform="translate(${(i * 149) % 794} ${142 + ((i * 79) % 399)}) rotate(${i * 43})" stroke="${[red, teal, gold, cream][i % 4]}" stroke-width="8" d="M0 0l6 12"/>`)}
${place(star, 149, 236, 0.75, -10)}${place(star, 624, 191, 0.78, 21)}
${place(cat(), 398, 298, 1, -5)}
<g stroke="${ink}" stroke-width="7">
<path fill="${teal}" d="M307 225L346 145L419 215Z"/>
<path stroke="${gold}" stroke-width="15" d="M340 169L356 166M332 198L378 191"/>
<circle cx="345" cy="143" r="15" fill="${red}"/>
<ellipse cx="400" cy="491" rx="236" ry="29" fill="${teal}"/>
<rect x="209" y="375" width="382" height="116" rx="16" fill="${red}"/>
<path stroke="${pink}" stroke-width="22" d="M213 450H587"/>
${[250, 550].map((x) => `<g transform="translate(${x} 360)"><path fill="${gold}" d="M0-72Q-34-85 0-122Q34-85 0-72Z"/><rect x="-15" y="-64" width="30" height="72" fill="${cream}"/><path d="M-10-39l20-11M-10-12l20-11" stroke="${teal}"/></g>`).join('')}
<path fill="${cream}" d="M200 368Q200 351 230 351H570Q600 351 600 368V403${'q-25 44-50 0'.repeat(8)}Z"/>
</g>${place(paw, 326, 348, 0.9)}${place(paw, 474, 348, 0.9)}${place(heart, 400, 445, 0.72)}`
const pine =
  '<path fill="#115a60" d="M0 0H-73L-37-66H-59L-24-127H-41L0-207L41-127H24L59-66H37L73 0Z"/><path d="M-41-127L0-207L41-127L0-153Z" fill="white"/>'
const snow = `
${dots(55, (i) => `<circle cx="${(i * 107) % 795}" cy="${139 + ((i * 121) % 342)}" r="${(i % 6) + 2}" fill="white"/>`)}
${place(pine, 100, 467, 1.3)}${place(pine, 208, 465, 0.83)}${place(pine, 658, 465, 1.48)}${place(pine, 757, 478, 0.87)}
<path d="M0 435Q120 405 370 472T800 419V550H0Z" fill="#fffdf1"/>
${place(cat(), 397, 314, 1.09)}
<g stroke="${ink}" stroke-width="7">
<path fill="${red}" d="M310 233Q385 53 521 193Q472 160 476 243Z"/>
<rect x="302" y="206" width="184" height="46" rx="20" fill="${cream}"/>
<circle cx="520" cy="191" r="25" fill="${cream}"/>
<path fill="${red}" d="M272 368Q397 414 518 368Q552 446 420 434L470 500L389 520L349 435Q256 438 272 368Z"/>
<path stroke="${gold}" stroke-width="12" d="M309 393l-6 29M350 402l-3 27M393 408v20M435 405l6 21M478 396l10 21M383 473l49-14M396 500l53-17"/>
</g>
${place(paw, 290, 448, 1.1)}${place(paw, 497, 448, 1.1)}${place(heart, 222, 243, 0.68, -18)}`

const palette = {
  sky: ['#6fd0d3', '#ffdbac', teal, sky],
  birthday: ['#ffa297', '#ffe59e', '#932849', birthday],
  moon: ['#272458', '#947ac8', '#fff2ba', moon],
  snow: ['#136075', '#83cfc9', '#fff4d3', snow],
}
export function artwork(design: Design) {
  const [top, base, , scene] = palette[design]
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1100" viewBox="0 0 800 550" stroke-linejoin="round" stroke-linecap="round">
  <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${base}"/></linearGradient></defs>
  <path fill="url(#sky)" d="M0 0H800V550H0Z"/>
  ${scene}${place(spark, 71, 117)}${place(spark, 730, 100, 0.8)}${place(spark, 161, 319, 0.7)}${place(spark, 611, 378, 1.1)}
  <path fill="${cream}" d="M0 550${'q20-29 40 0'.repeat(20)}Z"/></svg>`)
  )
}
export const prints = (Object.keys(stationery) as Design[]).map((design) => ({
  design,
  src: artwork(design),
  titleInk: palette[design][2],
  ...stationery[design],
}))
