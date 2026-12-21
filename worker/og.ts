import { editions, mascot, selectEdition, serial } from '../src/editions.ts'
import { Buffer } from 'node:buffer'
import { deflateSync, inflateSync } from 'node:zlib'
import {
  boopTime,
  freshness,
  grades,
  type Certificate,
  type Duel,
  type GroupRollCall,
  type Style,
} from '../src/shared.ts'
import { LILITA_ONE_WOFF_B64 } from './font-data.ts'

const WIDTH = 1200
const HEIGHT = 630
const SUB = 4
const SUB_H = HEIGHT * SUB

type RGB = readonly [number, number, number]
type Shader = RGB | ((x: number, y: number) => RGB)
type Pt = { x: number; y: number }
type Subpath = { pts: Pt[]; closed: boolean }

function hex(code: string): RGB {
  const clean = code.startsWith('#') ? code.slice(1) : code
  const n = Number.parseInt(clean, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function lerpColor(a: RGB, b: RGB, t: number): RGB {
  const u = t <= 0 ? 0 : t >= 1 ? 1 : t
  return [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u,
    a[2] + (b[2] - a[2]) * u,
  ]
}

function verticalGradient(y0: number, y1: number, colors: readonly RGB[]): Shader {
  const span = Math.max(1e-3, y1 - y0)
  const segments = colors.length - 1
  return (_x: number, y: number): RGB => {
    const t = Math.max(0, Math.min(1, (y - y0) / span)) * segments
    const idx = Math.min(segments - 1, Math.floor(t))
    return lerpColor(colors[idx], colors[idx + 1], t - idx)
  }
}

function weightedGradient(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: readonly (readonly [number, RGB])[],
): Shader {
  const dx = x1 - x0
  const dy = y1 - y0
  const lenSq = Math.max(1e-3, dx * dx + dy * dy)
  return (x: number, y: number): RGB => {
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / lenSq))
    for (let i = 0; i < stops.length - 1; i++) {
      const [o0, c0] = stops[i]
      const [o1, c1] = stops[i + 1]
      if (t <= o1 || i === stops.length - 2) {
        const local = o1 > o0 ? (t - o0) / (o1 - o0) : 0
        return lerpColor(c0, c1, local)
      }
    }
    return stops[stops.length - 1][1]
  }
}

// ============================================================================
// 4x Supersampled Anti-Aliased Scanline Rasterizer
// ============================================================================

class EdgeBuffer {
  x0: number[] = []
  y0: number[] = []
  x1: number[] = []
  y1: number[] = []

  clear(): void {
    this.x0.length = 0
    this.y0.length = 0
    this.x1.length = 0
    this.y1.length = 0
  }

  addEdge(ax: number, ay: number, bx: number, by: number): void {
    if (ay === by) return
    this.x0.push(ax)
    this.y0.push(ay)
    this.x1.push(bx)
    this.y1.push(by)
  }

  addQuad(ax: number, ay: number, cx: number, cy: number, bx: number, by: number, depth = 0): void {
    const dx = ax + bx - 2 * cx
    const dy = ay + by - 2 * cy
    if (dx * dx + dy * dy <= 1.4 || depth >= 6) {
      this.addEdge(ax, ay, bx, by)
      return
    }
    const m0x = (ax + cx) * 0.5
    const m0y = (ay + cy) * 0.5
    const m1x = (cx + bx) * 0.5
    const m1y = (cy + by) * 0.5
    const mx = (m0x + m1x) * 0.5
    const my = (m0y + m1y) * 0.5
    this.addQuad(ax, ay, m0x, m0y, mx, my, depth + 1)
    this.addQuad(mx, my, m1x, m1y, bx, by, depth + 1)
  }

  addCubic(
    ax: number,
    ay: number,
    c1x: number,
    c1y: number,
    c2x: number,
    c2y: number,
    bx: number,
    by: number,
    depth = 0,
  ): void {
    const dx1 = Math.abs(2 * ax + bx - 3 * c1x)
    const dy1 = Math.abs(2 * ay + by - 3 * c1y)
    const dx2 = Math.abs(ax + 2 * bx - 3 * c2x)
    const dy2 = Math.abs(ay + 2 * by - 3 * c2y)
    if (dx1 + dy1 + dx2 + dy2 <= 2.2 || depth >= 6) {
      this.addEdge(ax, ay, bx, by)
      return
    }
    const m01x = (ax + c1x) * 0.5
    const m01y = (ay + c1y) * 0.5
    const m12x = (c1x + c2x) * 0.5
    const m12y = (c1y + c2y) * 0.5
    const m23x = (c2x + bx) * 0.5
    const m23y = (c2y + by) * 0.5
    const m012x = (m01x + m12x) * 0.5
    const m012y = (m01y + m12y) * 0.5
    const m123x = (m12x + m23x) * 0.5
    const m123y = (m12y + m23y) * 0.5
    const mx = (m012x + m123x) * 0.5
    const my = (m012y + m123y) * 0.5
    this.addCubic(ax, ay, m01x, m01y, m012x, m012y, mx, my, depth + 1)
    this.addCubic(mx, my, m123x, m123y, m23x, m23y, bx, by, depth + 1)
  }

  addPolygon(pts: readonly Pt[]): void {
    const n = pts.length
    if (n < 3) return
    for (let i = 0; i < n; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % n]
      this.addEdge(a.x, a.y, b.x, b.y)
    }
  }

  addCircle(cx: number, cy: number, r: number): void {
    this.addEllipse(cx, cy, r, r)
  }

  addEllipse(cx: number, cy: number, rx: number, ry: number): void {
    if (rx <= 0 || ry <= 0) return
    const steps = Math.max(12, Math.min(96, Math.ceil(Math.max(rx, ry) * 1.4)))
    let px = cx + rx
    let py = cy
    for (let i = 1; i <= steps; i++) {
      const ang = (i / steps) * Math.PI * 2
      const nx = cx + Math.cos(ang) * rx
      const ny = cy + Math.sin(ang) * ry
      this.addEdge(px, py, nx, ny)
      px = nx
      py = ny
    }
  }

  addRoundRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    transform?: (px: number, py: number) => Pt,
  ): void {
    if (w <= 0 || h <= 0) return
    const cr = Math.max(0, Math.min(r, w * 0.5, h * 0.5))
    const pts: Pt[] = []
    const push = (px: number, py: number) => {
      pts.push(transform ? transform(px, py) : { x: px, y: py })
    }
    if (cr <= 0.25) {
      push(x, y)
      push(x + w, y)
      push(x + w, y + h)
      push(x, y + h)
      this.addPolygon(pts)
      return
    }
    const arcSteps = Math.max(4, Math.min(18, Math.ceil(cr * 0.6)))
    const corners: readonly [number, number, number][] = [
      [x + w - cr, y + cr, -Math.PI * 0.5],
      [x + w - cr, y + h - cr, 0],
      [x + cr, y + h - cr, Math.PI * 0.5],
      [x + cr, y + cr, Math.PI],
    ]
    for (const [cx, cy, start] of corners) {
      for (let i = 0; i <= arcSteps; i++) {
        const a = start + (i / arcSteps) * (Math.PI * 0.5)
        push(cx + Math.cos(a) * cr, cy + Math.sin(a) * cr)
      }
    }
    this.addPolygon(pts)
  }

  addRoundRectRing(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    thickness: number,
    transform?: (px: number, py: number) => Pt,
  ): void {
    // Add outer clockwise, inner counter-clockwise for nonzero hole subtraction
    const half = thickness * 0.5
    this.addRoundRect(x - half, y - half, w + thickness, h + thickness, r + half, transform)

    const ix = x + half
    const iy = y + half
    const iw = w - thickness
    const ih = h - thickness
    if (iw <= 0 || ih <= 0) return
    const ir = Math.max(0, Math.min(r - half, iw * 0.5, ih * 0.5))
    const innerEdge = new EdgeBuffer()
    innerEdge.addRoundRect(ix, iy, iw, ih, ir, transform)
    // Reverse inner edges so winding subtracts
    for (let i = 0; i < innerEdge.x0.length; i++) {
      this.addEdge(innerEdge.x1[i], innerEdge.y1[i], innerEdge.x0[i], innerEdge.y0[i])
    }
  }
}

type ClipMask = {
  data: Uint8Array
  x0: number
  y0: number
  w: number
  h: number
}

// Reusable scanline scratch state
const rowCov = new Float32Array(WIDTH)
const bucketHead = new Int32Array(SUB_H).fill(-1)
let capEdges = 2048
let eX = new Float64Array(capEdges)
let eDx = new Float64Array(capEdges)
let eEnd = new Int32Array(capEdges)
let eDir = new Int8Array(capEdges)
let eNext = new Int32Array(capEdges)
const activeList: number[] = []

function ensureEdgeCapacity(needed: number): void {
  if (needed <= capEdges) return
  while (capEdges < needed) capEdges *= 2
  eX = new Float64Array(capEdges)
  eDx = new Float64Array(capEdges)
  eEnd = new Int32Array(capEdges)
  eDir = new Int8Array(capEdges)
  eNext = new Int32Array(capEdges)
}

function prepareScanlineEdges(edges: EdgeBuffer): { count: number; minSubY: number; maxSubY: number } {
  const rawCount = edges.x0.length
  ensureEdgeCapacity(rawCount)
  let count = 0
  let minSubY = SUB_H
  let maxSubY = 0

  for (let i = 0; i < rawCount; i++) {
    const ax = edges.x0[i]
    const ay = edges.y0[i]
    const bx = edges.x1[i]
    const by = edges.y1[i]
    let yMin: number
    let yMax: number
    let xAtMin: number
    let xAtMax: number
    let dir: number
    if (ay < by) {
      yMin = ay
      yMax = by
      xAtMin = ax
      xAtMax = bx
      dir = 1
    } else {
      yMin = by
      yMax = ay
      xAtMin = bx
      xAtMax = ax
      dir = -1
    }
    const sStart = Math.max(0, Math.ceil(yMin * SUB - 0.5))
    const sEnd = Math.min(SUB_H, Math.ceil(yMax * SUB - 0.5))
    if (sStart >= sEnd) continue

    const slope = (xAtMax - xAtMin) / (yMax - yMin)
    const firstSampleY = (sStart + 0.5) / SUB
    eX[count] = xAtMin + (firstSampleY - yMin) * slope
    eDx[count] = slope / SUB
    eEnd[count] = sEnd
    eDir[count] = dir
    eNext[count] = bucketHead[sStart]
    bucketHead[sStart] = count
    if (sStart < minSubY) minSubY = sStart
    if (sEnd > maxSubY) maxSubY = sEnd
    count++
  }

  return { count, minSubY, maxSubY }
}

function accumulateSubRow(s: number, evenOdd: boolean): { minPx: number; maxPx: number } {
  let head = bucketHead[s]
  bucketHead[s] = -1
  while (head !== -1) {
    activeList.push(head)
    head = eNext[head]
  }

  let writeIdx = 0
  for (let i = 0; i < activeList.length; i++) {
    const id = activeList[i]
    if (eEnd[id] > s) {
      activeList[writeIdx++] = id
    }
  }
  activeList.length = writeIdx

  // Insertion sort active edges by current X
  for (let i = 1; i < writeIdx; i++) {
    const key = activeList[i]
    const kx = eX[key]
    let j = i - 1
    while (j >= 0 && eX[activeList[j]] > kx) {
      activeList[j + 1] = activeList[j]
      j--
    }
    activeList[j + 1] = key
  }

  let minPx = WIDTH
  let maxPx = -1
  let winding = 0
  let spanStart = 0

  for (let i = 0; i < writeIdx; i++) {
    const id = activeList[i]
    const x = eX[id]
    const wasInside = evenOdd ? (winding & 1) !== 0 : winding !== 0
    winding += eDir[id]
    const isInside = evenOdd ? (winding & 1) !== 0 : winding !== 0

    if (!wasInside && isInside) {
      spanStart = x
    } else if (wasInside && !isInside) {
      const xL = spanStart < 0 ? 0 : spanStart
      const xR = x > WIDTH ? WIDTH : x
      if (xR > xL) {
        const iL = Math.floor(xL)
        const iR = Math.floor(xR)
        if (iL < minPx) minPx = iL
        const lastPx = iR >= WIDTH ? WIDTH - 1 : iR
        if (lastPx > maxPx) maxPx = lastPx

        if (iL === iR) {
          if (iL < WIDTH) rowCov[iL] += xR - xL
        } else {
          rowCov[iL] += iL + 1 - xL
          const stop = iR < WIDTH ? iR : WIDTH
          for (let px = iL + 1; px < stop; px++) {
            rowCov[px] += 1
          }
          if (iR < WIDTH) {
            rowCov[iR] += xR - iR
          }
        }
      }
    }
    eX[id] = x + eDx[id]
  }

  return { minPx, maxPx }
}

function fillEdges(
  pixels: Uint8Array,
  edges: EdgeBuffer,
  shader: Shader,
  alpha = 1,
  evenOdd = false,
  clip: ClipMask | null = null,
): void {
  if (edges.x0.length === 0 || alpha <= 0) return
  const { count, minSubY, maxSubY } = prepareScanlineEdges(edges)
  if (count === 0) return

  activeList.length = 0
  const startPy = Math.floor(minSubY / SUB)
  const endPy = Math.floor((maxSubY - 1) / SUB)
  const invSub = alpha / SUB
  const isSolid = Array.isArray(shader)
  const sr = isSolid ? (shader as RGB)[0] : 0
  const sg = isSolid ? (shader as RGB)[1] : 0
  const sb = isSolid ? (shader as RGB)[2] : 0
  const fn = isSolid ? null : (shader as (x: number, y: number) => RGB)

  for (let py = startPy; py <= endPy; py++) {
    let rowMin = WIDTH
    let rowMax = -1
    const baseSub = py * SUB
    for (let sub = 0; sub < SUB; sub++) {
      const s = baseSub + sub
      const { minPx, maxPx } = accumulateSubRow(s, evenOdd)
      if (minPx < rowMin) rowMin = minPx
      if (maxPx > rowMax) rowMax = maxPx
    }

    if (rowMin <= rowMax) {
      const rowOff = py * WIDTH * 3
      if (isSolid && !clip && alpha >= 0.999) {
        for (let px = rowMin; px <= rowMax; px++) {
          const cov = rowCov[px]
          if (cov <= 0) continue
          rowCov[px] = 0
          const idx = rowOff + px * 3
          if (cov >= 3.999) {
            pixels[idx] = sr
            pixels[idx + 1] = sg
            pixels[idx + 2] = sb
          } else {
            const a = cov * 0.25
            const inv = 1 - a
            pixels[idx] = pixels[idx] * inv + sr * a
            pixels[idx + 1] = pixels[idx + 1] * inv + sg * a
            pixels[idx + 2] = pixels[idx + 2] * inv + sb * a
          }
        }
        continue
      }

      const clipRowValid =
        clip === null || (py >= clip.y0 && py < clip.y0 + clip.h)
      if (!clipRowValid) {
        for (let px = rowMin; px <= rowMax; px++) rowCov[px] = 0
        continue
      }

      const clipRowOff = clip ? (py - clip.y0) * clip.w : 0
      for (let px = rowMin; px <= rowMax; px++) {
        const cov = rowCov[px]
        rowCov[px] = 0
        if (cov <= 0) continue

        let a = cov * invSub
        if (clip) {
          const cx = px - clip.x0
          if (cx < 0 || cx >= clip.w) continue
          const cm = clip.data[clipRowOff + cx]
          if (cm === 0) continue
          a *= cm / 255
        }
        if (a <= 0.001) continue

        let cr = sr
        let cg = sg
        let cb = sb
        if (fn) {
          const c = fn(px + 0.5, py + 0.5)
          cr = c[0]
          cg = c[1]
          cb = c[2]
        }

        const idx = rowOff + px * 3
        if (a >= 0.999) {
          pixels[idx] = cr
          pixels[idx + 1] = cg
          pixels[idx + 2] = cb
        } else {
          const inv = 1 - a
          pixels[idx] = pixels[idx] * inv + cr * a
          pixels[idx + 1] = pixels[idx + 1] * inv + cg * a
          pixels[idx + 2] = pixels[idx + 2] * inv + cb * a
        }
      }
    }
  }
  activeList.length = 0
}

function buildClipMask(edges: EdgeBuffer, x0: number, y0: number, w: number, h: number): ClipMask {
  const ix0 = Math.max(0, Math.floor(x0))
  const iy0 = Math.max(0, Math.floor(y0))
  const ix1 = Math.min(WIDTH, Math.ceil(x0 + w))
  const iy1 = Math.min(HEIGHT, Math.ceil(y0 + h))
  const cw = Math.max(1, ix1 - ix0)
  const ch = Math.max(1, iy1 - iy0)
  const data = new Uint8Array(cw * ch)

  const { count, minSubY, maxSubY } = prepareScanlineEdges(edges)
  if (count === 0) return { data, x0: ix0, y0: iy0, w: cw, h: ch }

  activeList.length = 0
  const startPy = Math.floor(minSubY / SUB)
  const endPy = Math.floor((maxSubY - 1) / SUB)
  for (let py = startPy; py <= endPy; py++) {
    let rowMin = WIDTH
    let rowMax = -1
    const baseSub = py * SUB
    for (let sub = 0; sub < SUB; sub++) {
      const { minPx, maxPx } = accumulateSubRow(baseSub + sub, false)
      if (minPx < rowMin) rowMin = minPx
      if (maxPx > rowMax) rowMax = maxPx
    }
    if (rowMin <= rowMax) {
      if (py >= iy0 && py < iy1) {
        const destRow = (py - iy0) * cw
        for (let px = rowMin; px <= rowMax; px++) {
          const cov = rowCov[px]
          rowCov[px] = 0
          if (cov > 0 && px >= ix0 && px < ix1) {
            data[destRow + (px - ix0)] = Math.min(255, Math.round(cov * (255 / SUB)))
          }
        }
      } else {
        for (let px = rowMin; px <= rowMax; px++) rowCov[px] = 0
      }
    }
  }
  activeList.length = 0
  return { data, x0: ix0, y0: iy0, w: cw, h: ch }
}

// ============================================================================
// SVG Path Parser & Round-Cap/Round-Join Stroke Expander
// ============================================================================

const SVG_TOKEN_RE = /[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g

function parseSvgSubpaths(d: string, mapPt: (x: number, y: number) => Pt): Subpath[] {
  const tokens = d.match(SVG_TOKEN_RE)
  if (!tokens) return []

  const subpaths: Subpath[] = []
  let curr: Pt[] = []
  let cx = 0
  let cy = 0
  let sx = 0
  let sy = 0
  let cmd = ''
  let i = 0

  const tmp = new EdgeBuffer()
  const appendCurve = (edges: EdgeBuffer, endX: number, endY: number) => {
    for (let k = 0; k < edges.x1.length; k++) {
      curr.push({ x: edges.x1[k], y: edges.y1[k] })
    }
    if (edges.x1.length === 0) {
      curr.push(mapPt(endX, endY))
    }
    edges.clear()
  }

  const num = () => Number.parseFloat(tokens[i++])

  while (i < tokens.length) {
    const tok = tokens[i]
    if (/^[a-zA-Z]$/.test(tok)) {
      cmd = tok
      i++
    }

    switch (cmd) {
      case 'M':
      case 'm': {
        if (curr.length > 0) subpaths.push({ pts: curr, closed: false })
        const nx = cmd === 'm' ? cx + num() : num()
        const ny = cmd === 'm' ? cy + num() : num()
        cx = sx = nx
        cy = sy = ny
        curr = [mapPt(cx, cy)]
        cmd = cmd === 'm' ? 'l' : 'L'
        break
      }
      case 'L':
      case 'l': {
        cx = cmd === 'l' ? cx + num() : num()
        cy = cmd === 'l' ? cy + num() : num()
        curr.push(mapPt(cx, cy))
        break
      }
      case 'H':
      case 'h': {
        cx = cmd === 'h' ? cx + num() : num()
        curr.push(mapPt(cx, cy))
        break
      }
      case 'V':
      case 'v': {
        cy = cmd === 'v' ? cy + num() : num()
        curr.push(mapPt(cx, cy))
        break
      }
      case 'Q':
      case 'q': {
        const qx = cmd === 'q' ? cx + num() : num()
        const qy = cmd === 'q' ? cy + num() : num()
        const ex = cmd === 'q' ? cx + num() : num()
        const ey = cmd === 'q' ? cy + num() : num()
        const p0 = mapPt(cx, cy)
        const pc = mapPt(qx, qy)
        const p1 = mapPt(ex, ey)
        tmp.clear()
        tmp.addQuad(p0.x, p0.y, pc.x, pc.y, p1.x, p1.y)
        appendCurve(tmp, ex, ey)
        cx = ex
        cy = ey
        break
      }
      case 'C':
      case 'c': {
        const c1x = cmd === 'c' ? cx + num() : num()
        const c1y = cmd === 'c' ? cy + num() : num()
        const c2x = cmd === 'c' ? cx + num() : num()
        const c2y = cmd === 'c' ? cy + num() : num()
        const ex = cmd === 'c' ? cx + num() : num()
        const ey = cmd === 'c' ? cy + num() : num()
        const p0 = mapPt(cx, cy)
        const p1 = mapPt(c1x, c1y)
        const p2 = mapPt(c2x, c2y)
        const p3 = mapPt(ex, ey)
        tmp.clear()
        tmp.addCubic(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y)
        appendCurve(tmp, ex, ey)
        cx = ex
        cy = ey
        break
      }
      case 'Z':
      case 'z': {
        if (curr.length > 0) {
          subpaths.push({ pts: curr, closed: true })
          curr = []
        }
        cx = sx
        cy = sy
        cmd = ''
        break
      }
      default:
        i++
        break
    }
  }
  if (curr.length > 0) subpaths.push({ pts: curr, closed: false })
  return subpaths
}

function subpathsToFillEdges(subpaths: readonly Subpath[], out = new EdgeBuffer()): EdgeBuffer {
  for (const sp of subpaths) {
    if (sp.pts.length >= 3) {
      out.addPolygon(sp.pts)
    }
  }
  return out
}

// Union of consistently-wound convex quads + vertex disks for exact round joins & round caps
function subpathsToStrokeEdges(
  subpaths: readonly Subpath[],
  strokeWidth: number,
  out = new EdgeBuffer(),
): EdgeBuffer {
  const r = strokeWidth * 0.5
  if (r <= 0.1) return out
  const diskSteps = Math.max(8, Math.min(28, Math.ceil(r * 2.2)))

  const addDisk = (cx: number, cy: number) => {
    let px = cx + r
    let py = cy
    for (let i = 1; i <= diskSteps; i++) {
      const a = (i / diskSteps) * Math.PI * 2
      const nx = cx + Math.cos(a) * r
      const ny = cy + Math.sin(a) * r
      out.addEdge(px, py, nx, ny)
      px = nx
      py = ny
    }
  }

  for (const sp of subpaths) {
    const pts = sp.pts
    if (pts.length === 0) continue
    if (pts.length === 1) {
      addDisk(pts[0].x, pts[0].y)
      continue
    }
    const segCount = sp.closed ? pts.length : pts.length - 1
    for (let i = 0; i < pts.length; i++) {
      addDisk(pts[i].x, pts[i].y)
    }
    for (let i = 0; i < segCount; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % pts.length]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy)
      if (len <= 1e-3) continue
      const nx = (-dy / len) * r
      const ny = (dx / len) * r
      const x0 = a.x - nx
      const y0 = a.y - ny
      const x1 = b.x - nx
      const y1 = b.y - ny
      const x2 = b.x + nx
      const y2 = b.y + ny
      const x3 = a.x + nx
      const y3 = a.y + ny
      out.addEdge(x0, y0, x1, y1)
      out.addEdge(x1, y1, x2, y2)
      out.addEdge(x2, y2, x3, y3)
      out.addEdge(x3, y3, x0, y0)
    }
  }
  return out
}

// ============================================================================
// WOFF1 Unpacker & TrueType Font Engine (Lilita One)
// ============================================================================

type GlyphSegment =
  | { kind: 'L'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'Q'; x0: number; y0: number; cx: number; cy: number; x1: number; y1: number }

type ParsedFont = {
  unitsPerEm: number
  ascent: number
  descent: number
  numGlyphs: number
  advanceWidths: Uint16Array
  cmap: Map<number, number>
  kern: Map<number, number>
  locaOffsets: Uint32Array
  glyf: DataView
  glyphCache: (GlyphSegment[] | undefined)[]
}

let cachedFont: ParsedFont | null = null

function unpackWoff1(woff: Uint8Array): Map<string, DataView> {
  const dv = new DataView(woff.buffer, woff.byteOffset, woff.byteLength)
  const sig = dv.getUint32(0, false)
  if (sig !== 0x774f4646) {
    throw new Error('Invalid WOFF1 signature')
  }
  const numTables = dv.getUint16(12, false)
  const needed = new Set(['head', 'hhea', 'maxp', 'hmtx', 'loca', 'glyf', 'cmap', 'GPOS'])
  const tables = new Map<string, DataView>()

  for (let i = 0; i < numTables; i++) {
    const entry = 44 + i * 20
    const tag = String.fromCharCode(
      woff[entry],
      woff[entry + 1],
      woff[entry + 2],
      woff[entry + 3],
    )
    if (!needed.has(tag)) continue
    const offset = dv.getUint32(entry + 4, false)
    const compLen = dv.getUint32(entry + 8, false)
    const origLen = dv.getUint32(entry + 12, false)
    const slice = woff.subarray(offset, offset + compLen)
    const raw = compLen < origLen ? inflateSync(slice) : slice
    tables.set(tag, new DataView(raw.buffer, raw.byteOffset, raw.byteLength))
  }
  return tables
}

function parseCmap(dv: DataView): Map<number, number> {
  const map = new Map<number, number>()
  const numSubtables = dv.getUint16(2, false)
  let fmt12Off = -1
  let fmt4Off = -1

  for (let i = 0; i < numSubtables; i++) {
    const subOff = dv.getUint32(8 + i * 8, false)
    const fmt = dv.getUint16(subOff, false)
    if (fmt === 12 && fmt12Off === -1) fmt12Off = subOff
    if (fmt === 4 && fmt4Off === -1) fmt4Off = subOff
  }

  if (fmt12Off !== -1) {
    const numGroups = dv.getUint32(fmt12Off + 12, false)
    for (let g = 0; g < numGroups; g++) {
      const base = fmt12Off + 16 + g * 12
      const start = dv.getUint32(base, false)
      const end = Math.min(dv.getUint32(base + 4, false), 0x10ffff)
      const startGid = dv.getUint32(base + 8, false)
      if (end - start <= 4096) {
        for (let cp = start; cp <= end; cp++) {
          const gid = startGid + (cp - start)
          if (gid !== 0) map.set(cp, gid)
        }
      }
    }
    return map
  }

  if (fmt4Off !== -1) {
    const segCount = dv.getUint16(fmt4Off + 6, false) >> 1
    const endBase = fmt4Off + 14
    const startBase = endBase + segCount * 2 + 2
    const deltaBase = startBase + segCount * 2
    const rangeBase = deltaBase + segCount * 2

    for (let s = 0; s < segCount; s++) {
      const endCode = dv.getUint16(endBase + s * 2, false)
      const startCode = dv.getUint16(startBase + s * 2, false)
      if (startCode === 0xffff) break
      const idDelta = dv.getInt16(deltaBase + s * 2, false)
      const rangeOffsetPos = rangeBase + s * 2
      const idRangeOffset = dv.getUint16(rangeOffsetPos, false)

      for (let cp = startCode; cp <= endCode; cp++) {
        let gid = 0
        if (idRangeOffset === 0) {
          gid = (cp + idDelta) & 0xffff
        } else {
          const glyphPos = rangeOffsetPos + idRangeOffset + (cp - startCode) * 2
          if (glyphPos + 2 <= dv.byteLength) {
            const rawGid = dv.getUint16(glyphPos, false)
            if (rawGid !== 0) gid = (rawGid + idDelta) & 0xffff
          }
        }
        if (gid !== 0) map.set(cp, gid)
      }
    }
  }
  return map
}

function countValueRecordSize(vf: number): number {
  let words = 0
  let bits = vf & 0xff
  while (bits) {
    words += bits & 1
    bits >>= 1
  }
  return words * 2
}

function readCoverage(dv: DataView, covOff: number): number[] {
  const fmt = dv.getUint16(covOff, false)
  const glyphs: number[] = []
  if (fmt === 1) {
    const count = dv.getUint16(covOff + 2, false)
    for (let i = 0; i < count; i++) {
      glyphs.push(dv.getUint16(covOff + 4 + i * 2, false))
    }
  } else if (fmt === 2) {
    const rangeCount = dv.getUint16(covOff + 2, false)
    for (let i = 0; i < rangeCount; i++) {
      const base = covOff + 4 + i * 6
      const start = dv.getUint16(base, false)
      const end = dv.getUint16(base + 2, false)
      for (let g = start; g <= end; g++) glyphs.push(g)
    }
  }
  return glyphs
}

function parseGposKern(dv: DataView | undefined): Map<number, number> {
  const kern = new Map<number, number>()
  if (!dv || dv.byteLength < 10) return kern
  const lookupListOff = dv.getUint16(8, false)
  if (lookupListOff + 2 > dv.byteLength) return kern
  const lookupCount = dv.getUint16(lookupListOff, false)

  for (let l = 0; l < lookupCount; l++) {
    const loff = lookupListOff + dv.getUint16(lookupListOff + 2 + l * 2, false)
    const ltype = dv.getUint16(loff, false)
    if (ltype !== 2) continue // PairPos
    const subCount = dv.getUint16(loff + 4, false)
    for (let s = 0; s < subCount; s++) {
      const soff = loff + dv.getUint16(loff + 6 + s * 2, false)
      const fmt = dv.getUint16(soff, false)
      if (fmt !== 1) continue
      const covOff = soff + dv.getUint16(soff + 2, false)
      const vf1 = dv.getUint16(soff + 4, false)
      const vf2 = dv.getUint16(soff + 6, false)
      if ((vf1 & 4) === 0) continue // Need XAdvance in valueRecord1
      const vr1Size = countValueRecordSize(vf1)
      const vr2Size = countValueRecordSize(vf2)
      const xAdvOffsetInVr1 = ((vf1 & 1 ? 1 : 0) + (vf1 & 2 ? 1 : 0)) * 2
      const recordStride = 2 + vr1Size + vr2Size

      const firstGlyphs = readCoverage(dv, covOff)
      const pairSetCount = Math.min(firstGlyphs.length, dv.getUint16(soff + 8, false))
      for (let i = 0; i < pairSetCount; i++) {
        const g1 = firstGlyphs[i]
        const psOff = soff + dv.getUint16(soff + 10 + i * 2, false)
        const pvc = dv.getUint16(psOff, false)
        for (let j = 0; j < pvc; j++) {
          const rec = psOff + 2 + j * recordStride
          const g2 = dv.getUint16(rec, false)
          const xAdv = dv.getInt16(rec + 2 + xAdvOffsetInVr1, false)
          if (xAdv !== 0) {
            kern.set((g1 << 16) | g2, xAdv)
          }
        }
      }
    }
  }
  return kern
}

function getFont(): ParsedFont {
  if (cachedFont) return cachedFont
  const woffBytes = Buffer.from(LILITA_ONE_WOFF_B64, 'base64')
  const tables = unpackWoff1(woffBytes)

  const head = tables.get('head')!
  const hhea = tables.get('hhea')!
  const maxp = tables.get('maxp')!
  const hmtx = tables.get('hmtx')!
  const loca = tables.get('loca')!
  const glyf = tables.get('glyf')!
  const cmapDv = tables.get('cmap')!

  const unitsPerEm = head.getUint16(18, false)
  const indexToLocFormat = head.getInt16(50, false)
  const ascent = hhea.getInt16(4, false)
  const descent = hhea.getInt16(6, false)
  const numLongMetrics = hhea.getUint16(34, false)
  const numGlyphs = maxp.getUint16(4, false)

  const advanceWidths = new Uint16Array(numGlyphs)
  for (let i = 0; i < numGlyphs; i++) {
    if (i < numLongMetrics) {
      advanceWidths[i] = hmtx.getUint16(i * 4, false)
    } else {
      advanceWidths[i] = advanceWidths[numLongMetrics - 1]
    }
  }

  const locaOffsets = new Uint32Array(numGlyphs + 1)
  for (let i = 0; i <= numGlyphs; i++) {
    locaOffsets[i] =
      indexToLocFormat === 0 ? loca.getUint16(i * 2, false) * 2 : loca.getUint32(i * 4, false)
  }

  cachedFont = {
    unitsPerEm,
    ascent,
    descent,
    numGlyphs,
    advanceWidths,
    cmap: parseCmap(cmapDv),
    kern: parseGposKern(tables.get('GPOS')),
    locaOffsets,
    glyf,
    glyphCache: new Array(numGlyphs),
  }
  return cachedFont
}

type RawContourPoint = { x: number; y: number; on: boolean }

function decodeGlyphContours(font: ParsedFont, gid: number, depth = 0): RawContourPoint[][] {
  if (gid < 0 || gid >= font.numGlyphs || depth > 8) return []
  const off0 = font.locaOffsets[gid]
  const off1 = font.locaOffsets[gid + 1]
  if (off0 >= off1) return []

  const dv = font.glyf
  const numContours = dv.getInt16(off0, false)

  if (numContours >= 0) {
    if (numContours === 0) return []
    const endPts = new Uint16Array(numContours)
    for (let c = 0; c < numContours; c++) {
      endPts[c] = dv.getUint16(off0 + 10 + c * 2, false)
    }
    const numPoints = endPts[numContours - 1] + 1
    const instrLen = dv.getUint16(off0 + 10 + numContours * 2, false)
    let pos = off0 + 12 + numContours * 2 + instrLen

    const flags = new Uint8Array(numPoints)
    for (let i = 0; i < numPoints; ) {
      const f = dv.getUint8(pos++)
      flags[i++] = f
      if (f & 8) {
        const repeat = dv.getUint8(pos++)
        for (let r = 0; r < repeat && i < numPoints; r++) {
          flags[i++] = f
        }
      }
    }

    const xs = new Int32Array(numPoints)
    let x = 0
    for (let i = 0; i < numPoints; i++) {
      const f = flags[i]
      if (f & 2) {
        const dx = dv.getUint8(pos++)
        x += f & 16 ? dx : -dx
      } else if (!(f & 16)) {
        x += dv.getInt16(pos, false)
        pos += 2
      }
      xs[i] = x
    }

    const ys = new Int32Array(numPoints)
    let y = 0
    for (let i = 0; i < numPoints; i++) {
      const f = flags[i]
      if (f & 4) {
        const dy = dv.getUint8(pos++)
        y += f & 32 ? dy : -dy
      } else if (!(f & 32)) {
        y += dv.getInt16(pos, false)
        pos += 2
      }
      ys[i] = y
    }

    const contours: RawContourPoint[][] = []
    let start = 0
    for (let c = 0; c < numContours; c++) {
      const end = endPts[c]
      const pts: RawContourPoint[] = []
      for (let i = start; i <= end; i++) {
        pts.push({ x: xs[i], y: ys[i], on: (flags[i] & 1) !== 0 })
      }
      contours.push(pts)
      start = end + 1
    }
    return contours
  }

  // Composite glyph
  const contours: RawContourPoint[][] = []
  let pos = off0 + 10
  while (pos + 4 <= off1) {
    const flags = dv.getUint16(pos, false)
    const compGid = dv.getUint16(pos + 2, false)
    pos += 4

    let arg1: number
    let arg2: number
    if (flags & 1) {
      arg1 = dv.getInt16(pos, false)
      arg2 = dv.getInt16(pos + 2, false)
      pos += 4
    } else {
      arg1 = dv.getInt8(pos)
      arg2 = dv.getInt8(pos + 1)
      pos += 2
    }
    const tx = flags & 2 ? arg1 : 0
    const ty = flags & 2 ? arg2 : 0

    let a = 1
    let b = 0
    let c = 0
    let d = 1
    if (flags & 8) {
      a = d = dv.getInt16(pos, false) / 16384
      pos += 2
    } else if (flags & 64) {
      a = dv.getInt16(pos, false) / 16384
      d = dv.getInt16(pos + 2, false) / 16384
      pos += 4
    } else if (flags & 128) {
      a = dv.getInt16(pos, false) / 16384
      b = dv.getInt16(pos + 2, false) / 16384
      c = dv.getInt16(pos + 4, false) / 16384
      d = dv.getInt16(pos + 6, false) / 16384
      pos += 8
    }

    const subContours = decodeGlyphContours(font, compGid, depth + 1)
    for (const sc of subContours) {
      contours.push(
        sc.map((p) => ({
          x: a * p.x + c * p.y + tx,
          y: b * p.x + d * p.y + ty,
          on: p.on,
        })),
      )
    }

    if (!(flags & 32)) break
  }
  return contours
}

function getGlyphSegments(font: ParsedFont, gid: number): GlyphSegment[] {
  const existing = font.glyphCache[gid]
  if (existing !== undefined) return existing

  const contours = decodeGlyphContours(font, gid)
  const segs: GlyphSegment[] = []

  for (const pts of contours) {
    const n = pts.length
    if (n < 2) continue

    let startX: number
    let startY: number
    let loopStart: number
    let loopEnd: number

    if (pts[0].on) {
      startX = pts[0].x
      startY = pts[0].y
      loopStart = 1
      loopEnd = n - 1
    } else if (pts[n - 1].on) {
      startX = pts[n - 1].x
      startY = pts[n - 1].y
      loopStart = 0
      loopEnd = n - 2
    } else {
      startX = (pts[n - 1].x + pts[0].x) * 0.5
      startY = (pts[n - 1].y + pts[0].y) * 0.5
      loopStart = 0
      loopEnd = n - 1
    }

    let currX = startX
    let currY = startY
    let hasOff = false
    let offX = 0
    let offY = 0

    for (let i = loopStart; i <= loopEnd; i++) {
      const p = pts[i]
      if (p.on) {
        if (hasOff) {
          segs.push({ kind: 'Q', x0: currX, y0: currY, cx: offX, cy: offY, x1: p.x, y1: p.y })
          hasOff = false
        } else if (currX !== p.x || currY !== p.y) {
          segs.push({ kind: 'L', x0: currX, y0: currY, x1: p.x, y1: p.y })
        }
        currX = p.x
        currY = p.y
      } else if (hasOff) {
        const midX = (offX + p.x) * 0.5
        const midY = (offY + p.y) * 0.5
        segs.push({ kind: 'Q', x0: currX, y0: currY, cx: offX, cy: offY, x1: midX, y1: midY })
        currX = midX
        currY = midY
        offX = p.x
        offY = p.y
      } else {
        hasOff = true
        offX = p.x
        offY = p.y
      }
    }

    if (hasOff) {
      segs.push({ kind: 'Q', x0: currX, y0: currY, cx: offX, cy: offY, x1: startX, y1: startY })
    } else if (currX !== startX || currY !== startY) {
      segs.push({ kind: 'L', x0: currX, y0: currY, x1: startX, y1: startY })
    }
  }

  font.glyphCache[gid] = segs
  return segs
}

const SPECIAL_CHAR_MAP: Record<string, string> = {
  '\u00a0': ' ',
  '\t': ' ',
  '\r': ' ',
  '\n': ' ',
  Ł: 'L',
  ł: 'l',
  Đ: 'D',
  đ: 'd',
  Ħ: 'H',
  ħ: 'h',
  Ŧ: 'T',
  ŧ: 't',
  Ŋ: 'N',
  ŋ: 'n',
  '\u2019': '\u2019',
  '\u02bc': "'",
  '\u2032': "'",
  '\u2033': '"',
  '\u2010': '-',
  '\u2011': '-',
  '\u2015': '\u2014',
}

export function sanitizeForFont(raw: string, fallback = ''): string {
  if (!raw) return fallback
  const font = getFont()
  let out = ''

  for (const ch of raw) {
    if (SPECIAL_CHAR_MAP[ch] !== undefined) {
      const mapped = SPECIAL_CHAR_MAP[ch]
      for (const m of mapped) {
        const cp = m.codePointAt(0)!
        if (font.cmap.has(cp)) out += m
      }
      continue
    }
    const cp = ch.codePointAt(0)!
    if (cp < 32 || (cp >= 0x7f && cp < 0xa0)) continue
    if (font.cmap.has(cp)) {
      out += ch
      continue
    }
    // Attempt NFKD decomposition to preserve Latin base letters from extended diacritics
    const decomposed = ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    for (const d of decomposed) {
      const dcp = d.codePointAt(0)!
      if (font.cmap.has(dcp)) {
        out += d
      }
    }
  }

  const collapsed = out
    .replace(/\s+/g, ' ')
    .replace(/\s+([!?,.:;])/g, '$1')
    .trim()
  return collapsed.length > 0 ? collapsed : fallback
}

function textToGlyphRun(text: string): number[] {
  const font = getFont()
  const gids: number[] = []
  const spaceGid = font.cmap.get(32) ?? 0
  for (const ch of text) {
    const cp = ch.codePointAt(0)!
    const gid = font.cmap.get(cp)
    if (gid !== undefined) {
      gids.push(gid)
    } else if (cp === 32 && spaceGid !== 0) {
      gids.push(spaceGid)
    }
  }
  return gids
}

function measureText(text: string, fontSize: number, letterSpacing = 0): number {
  const font = getFont()
  const gids = textToGlyphRun(text)
  if (gids.length === 0) return 0
  const scale = fontSize / font.unitsPerEm
  let total = 0
  for (let i = 0; i < gids.length; i++) {
    const g = gids[i]
    total += font.advanceWidths[g] * scale
    if (i + 1 < gids.length) {
      const k = font.kern.get((g << 16) | gids[i + 1]) ?? 0
      total += k * scale + letterSpacing
    }
  }
  return total
}

function fitFontSize(
  text: string,
  maxWidth: number,
  maxSize: number,
  minSize: number,
  letterSpacingRatio = 0,
): number {
  let size = maxSize
  while (size > minSize) {
    const w = measureText(text, size, size * letterSpacingRatio)
    if (w <= maxWidth) return size
    size -= 1
  }
  return minSize
}

type TextDrawOptions = {
  align?: 'left' | 'center' | 'right'
  alpha?: number
  letterSpacing?: number
  angleDeg?: number
  pivotX?: number
  pivotY?: number
  shadowColor?: RGB
  shadowDx?: number
  shadowDy?: number
  shadowAlpha?: number
}

function appendTextEdges(
  out: EdgeBuffer,
  text: string,
  x: number,
  baselineY: number,
  fontSize: number,
  letterSpacing = 0,
  angleDeg = 0,
  pivotX = x,
  pivotY = baselineY,
): void {
  const font = getFont()
  const gids = textToGlyphRun(text)
  if (gids.length === 0) return

  const scale = fontSize / font.unitsPerEm
  const rad = (angleDeg * Math.PI) / 180
  const cos = angleDeg === 0 ? 1 : Math.cos(rad)
  const sin = angleDeg === 0 ? 0 : Math.sin(rad)

  const xf = (px: number, py: number): [number, number] => {
    if (angleDeg === 0) return [px, py]
    const dx = px - pivotX
    const dy = py - pivotY
    return [pivotX + dx * cos - dy * sin, pivotY + dx * sin + dy * cos]
  }

  let penX = x
  for (let i = 0; i < gids.length; i++) {
    const gid = gids[i]
    const segs = getGlyphSegments(font, gid)
    for (let s = 0; s < segs.length; s++) {
      const seg = segs[s]
      const [ax, ay] = xf(penX + seg.x0 * scale, baselineY - seg.y0 * scale)
      const [bx, by] = xf(penX + seg.x1 * scale, baselineY - seg.y1 * scale)
      if (seg.kind === 'L') {
        out.addEdge(ax, ay, bx, by)
      } else {
        const [cx, cy] = xf(penX + seg.cx * scale, baselineY - seg.cy * scale)
        out.addQuad(ax, ay, cx, cy, bx, by)
      }
    }
    penX += font.advanceWidths[gid] * scale
    if (i + 1 < gids.length) {
      const k = font.kern.get((gid << 16) | gids[i + 1]) ?? 0
      penX += k * scale + letterSpacing
    }
  }
}

const textEdgeScratch = new EdgeBuffer()

function drawText(
  pixels: Uint8Array,
  text: string,
  x: number,
  baselineY: number,
  fontSize: number,
  color: Shader,
  opts: TextDrawOptions = {},
): number {
  const letterSpacing = opts.letterSpacing ?? 0
  const width = measureText(text, fontSize, letterSpacing)
  if (width <= 0) return 0

  let startX = x
  if (opts.align === 'center') startX = x - width * 0.5
  else if (opts.align === 'right') startX = x - width

  const angle = opts.angleDeg ?? 0
  const px = opts.pivotX ?? x
  const py = opts.pivotY ?? baselineY

  if (opts.shadowColor) {
    const sdx = opts.shadowDx ?? 0
    const sdy = opts.shadowDy ?? 4
    textEdgeScratch.clear()
    appendTextEdges(
      textEdgeScratch,
      text,
      startX + sdx,
      baselineY + sdy,
      fontSize,
      letterSpacing,
      angle,
      px + sdx,
      py + sdy,
    )
    fillEdges(pixels, textEdgeScratch, opts.shadowColor, opts.shadowAlpha ?? 1)
  }

  textEdgeScratch.clear()
  appendTextEdges(textEdgeScratch, text, startX, baselineY, fontSize, letterSpacing, angle, px, py)
  fillEdges(pixels, textEdgeScratch, color, opts.alpha ?? 1)
  return width
}

type TextSegment = {
  text: string
  color: Shader
  fontSize?: number
  letterSpacing?: number
}

function drawRichCenteredLine(
  pixels: Uint8Array,
  segments: readonly TextSegment[],
  cx: number,
  baselineY: number,
  baseSize: number,
  shadowColor?: RGB,
  shadowDy = 4,
): void {
  const widths = segments.map((s) =>
    measureText(s.text, s.fontSize ?? baseSize, s.letterSpacing ?? 0),
  )
  const totalWidth = widths.reduce((a, b) => a + b, 0)
  let curX = cx - totalWidth * 0.5

  if (shadowColor) {
    let sx = curX
    textEdgeScratch.clear()
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]
      appendTextEdges(
        textEdgeScratch,
        seg.text,
        sx,
        baselineY + shadowDy,
        seg.fontSize ?? baseSize,
        seg.letterSpacing ?? 0,
      )
      sx += widths[i]
    }
    fillEdges(pixels, textEdgeScratch, shadowColor, 1)
  }

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    drawText(pixels, seg.text, curX, baselineY, seg.fontSize ?? baseSize, seg.color, {
      align: 'left',
      letterSpacing: seg.letterSpacing ?? 0,
    })
    curX += widths[i]
  }
}

function breakLongWord(word: string, fontSize: number, maxWidth: number): string[] {
  if (measureText(word, fontSize) <= maxWidth) return [word]
  const chunks: string[] = []
  let current = ''
  for (const ch of word) {
    if (current && measureText(current + ch, fontSize) > maxWidth) {
      chunks.push(current)
      current = ch
    } else {
      current += ch
    }
  }
  if (current) chunks.push(current)
  return chunks
}

function wrapTextLines(
  rawText: string,
  fontSize: number,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words: string[] = []
  for (const w of rawText.split(/\s+/).filter(Boolean)) {
    words.push(...breakLongWord(w, fontSize, maxWidth))
  }
  if (words.length === 0) return []

  const lines: string[] = []
  let current = words[0]
  let truncated = false

  for (let i = 1; i < words.length; i++) {
    const candidate = current + ' ' + words[i]
    if (measureText(candidate, fontSize) <= maxWidth) {
      current = candidate
    } else if (lines.length + 1 < maxLines) {
      lines.push(current)
      current = words[i]
    } else {
      truncated = true
      break
    }
  }
  lines.push(current)

  if (truncated) {
    const ell = '\u2026'
    let last = lines[lines.length - 1]
    while (last.length > 1 && measureText(last + ell, fontSize) > maxWidth) {
      last = last.slice(0, -1).trimEnd()
    }
    lines[lines.length - 1] = last + ell
  }
  return lines
}

// ============================================================================
// Background, Glows, Shapes & Tilted Stamps
// ============================================================================

const SKY_TOP = hex('#1a1446')
const SKY_MID = hex('#2f216b')
const SKY_BOT = hex('#5e3375')
const STAR_CREAM = hex('#fff3c4')
const STAR_GOLD = hex('#ffdf56')

function drawSoftGlow(
  pixels: Uint8Array,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: RGB,
  peakAlpha: number,
): void {
  const x0 = Math.max(0, Math.floor(cx - rx))
  const x1 = Math.min(WIDTH - 1, Math.ceil(cx + rx))
  const y0 = Math.max(0, Math.floor(cy - ry))
  const y1 = Math.min(HEIGHT - 1, Math.ceil(cy + ry))
  const invRx2 = 1 / (rx * rx)
  const invRy2 = 1 / (ry * ry)

  for (let y = y0; y <= y1; y++) {
    const dy = y - cy
    const dy2 = dy * dy * invRy2
    if (dy2 >= 1) continue
    const rowOff = y * WIDTH * 3
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx
      const d2 = dx * dx * invRx2 + dy2
      if (d2 >= 1) continue
      const falloff = 1 - d2
      const a = peakAlpha * falloff * falloff
      const inv = 1 - a
      const idx = rowOff + x * 3
      pixels[idx] = pixels[idx] * inv + color[0] * a
      pixels[idx + 1] = pixels[idx + 1] * inv + color[1] * a
      pixels[idx + 2] = pixels[idx + 2] * inv + color[2] * a
    }
  }
}

function addTwinkleStar(edges: EdgeBuffer, cx: number, cy: number, rx: number, ry: number): void {
  // Exact 4-point star polygon from styles.css .twinkle:
  // polygon(50% 0, 64% 34%, 100% 50%, 64% 66%, 50% 100%, 36% 66%, 0 50%, 36% 34%)
  const ix = rx * 0.28
  const iy = ry * 0.32
  edges.addPolygon([
    { x: cx, y: cy - ry },
    { x: cx + ix, y: cy - iy },
    { x: cx + rx, y: cy },
    { x: cx + ix, y: cy + iy },
    { x: cx, y: cy + ry },
    { x: cx - ix, y: cy + iy },
    { x: cx - rx, y: cy },
    { x: cx - ix, y: cy - iy },
  ])
}

function drawTwinkle(
  pixels: Uint8Array,
  cx: number,
  cy: number,
  size: number,
  color: RGB,
  alpha = 1,
): void {
  const e = new EdgeBuffer()
  addTwinkleStar(e, cx, cy, size * 0.78, size)
  fillEdges(pixels, e, color, alpha)
}

// Row-coherent vertical dither eliminates sky banding while keeping scanlines ultra-compressible
const ROW_DITHER = [-0.375, 0.125, -0.125, 0.375]
let cachedSky: Uint8Array | null = null

function getCosmicSky(): Uint8Array {
  if (cachedSky) return cachedSky
  const pixels = new Uint8Array(WIDTH * HEIGHT * 3)
  const midStop = 0.54
  for (let y = 0; y < HEIGHT; y++) {
    const t = y / (HEIGHT - 1)
    const base =
      t <= midStop
        ? lerpColor(SKY_TOP, SKY_MID, t / midStop)
        : lerpColor(SKY_MID, SKY_BOT, (t - midStop) / (1 - midStop))

    const dither = ROW_DITHER[y & 3]
    const r = Math.max(0, Math.min(255, Math.round(base[0] + dither)))
    const g = Math.max(0, Math.min(255, Math.round(base[1] + dither)))
    const b = Math.max(0, Math.min(255, Math.round(base[2] + dither)))
    const rowOff = y * WIDTH * 3
    for (let x = 0; x < WIDTH; x++) {
      const idx = rowOff + x * 3
      pixels[idx] = r
      pixels[idx + 1] = g
      pixels[idx + 2] = b
    }
  }

  // Soft horizon & nebula glows matching Sky.tsx
  drawSoftGlow(pixels, 600, 565, 680, 310, hex('#e889c8'), 0.22)
  drawSoftGlow(pixels, 210, 95, 360, 240, hex('#7c52eb'), 0.16)
  drawSoftGlow(pixels, 990, 150, 380, 260, hex('#6354eb'), 0.15)

  // Deterministic background starfield in the outer margins & upper sky
  let seed = 2077
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const starPalette: readonly RGB[] = [
    STAR_CREAM,
    hex('#f5dfff'),
    hex('#b8d8ff'),
    hex('#ffe6b8'),
  ]
  const dotEdges = new EdgeBuffer()
  for (let i = 0; i < 95; i++) {
    const x = rand() * WIDTH
    const y = rand() * HEIGHT * 0.88
    const r = 0.9 + Math.pow(rand(), 3) * 2.0
    const alpha = 0.35 + (i % 5) * 0.12
    dotEdges.clear()
    dotEdges.addCircle(x, y, r)
    fillEdges(pixels, dotEdges, starPalette[i & 3], alpha)
  }

  // Signature 4-point twinkling stars framing the card
  const twinkles: readonly [number, number, number, RGB, number][] = [
    [68, 92, 14, STAR_GOLD, 0.95],
    [118, 224, 9, STAR_CREAM, 0.78],
    [54, 396, 12, STAR_CREAM, 0.88],
    [98, 528, 10, STAR_GOLD, 0.82],
    [1132, 84, 13, STAR_CREAM, 0.92],
    [1092, 242, 10, STAR_GOLD, 0.86],
    [1146, 412, 14, STAR_GOLD, 0.94],
    [1104, 540, 9, STAR_CREAM, 0.76],
    [255, 24, 8, STAR_CREAM, 0.7],
    [945, 26, 9, STAR_GOLD, 0.75],
  ]
  for (const [tx, ty, size, col, al] of twinkles) {
    drawSoftGlow(pixels, tx, ty, size * 2.2, size * 2.2, col, 0.22 * al)
    drawTwinkle(pixels, tx, ty, size, col, al)
  }
  cachedSky = pixels
  return pixels
}

function drawSnowflake(
  pixels: Uint8Array,
  cx: number,
  cy: number,
  r: number,
  color: RGB,
  alpha = 0.85,
): void {
  drawSoftGlow(pixels, cx, cy, r * 1.9, r * 1.9, color, 0.18 * alpha)
  const subs: Subpath[] = []
  const branchSubs: Subpath[] = []
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI * 0.5
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    if (i < 3) {
      subs.push({
        pts: [
          { x: cx - ca * r, y: cy - sa * r },
          { x: cx + ca * r, y: cy + sa * r },
        ],
        closed: false,
      })
    }
    const bx = cx + ca * r * 0.56
    const by = cy + sa * r * 0.56
    const bLen = r * 0.34
    for (const sign of [-1, 1]) {
      const ba = a + sign * (Math.PI * 0.27)
      branchSubs.push({
        pts: [
          { x: bx, y: by },
          { x: bx + Math.cos(ba) * bLen, y: by + Math.sin(ba) * bLen },
        ],
        closed: false,
      })
    }
  }
  const stemW = Math.max(1.4, r * 0.16)
  const branchW = Math.max(1.1, r * 0.13)
  fillEdges(pixels, subpathsToStrokeEdges(subs, stemW), color, alpha)
  fillEdges(pixels, subpathsToStrokeEdges(branchSubs, branchW), color, alpha * 0.9)
  const centerDot = new EdgeBuffer()
  centerDot.addCircle(cx, cy, Math.max(1.3, r * 0.18))
  fillEdges(pixels, centerDot, hex('#ffffff'), alpha)
}

let cachedHolidaySky: Uint8Array | null = null

function getHolidaySky(): Uint8Array {
  if (cachedHolidaySky) return cachedHolidaySky
  const pixels = getCosmicSky().slice()

  // Subtle icy-aurora twilight glow near the top sky
  drawSoftGlow(pixels, 600, 26, 520, 86, hex('#7de8ff'), 0.08)

  // Deterministic drifting snow bokeh dots framing the outer sky
  let seed = 12252027
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const snowPalette: readonly RGB[] = [hex('#ffffff'), hex('#e6f6ff'), hex('#d2ecff')]
  const dotEdges = new EdgeBuffer()
  let placed = 0
  for (let tries = 0; tries < 220 && placed < 48; tries++) {
    const x = rand() * WIDTH
    const y = rand() * HEIGHT
    // Concentrate drifting snow in the sky margins outside the cards
    const inInner = x > 125 && x < 1075 && y > 48 && y < 582
    if (inInner) continue
    const r = 1.4 + Math.pow(rand(), 2) * 3.1
    const alpha = 0.28 + (placed % 4) * 0.12
    dotEdges.clear()
    dotEdges.addCircle(x, y, r)
    fillEdges(pixels, dotEdges, snowPalette[placed % 3], alpha)
    placed++
  }

  // Crisp 6-point crystalline snowflakes in the visible outer sky margins
  const flakes: readonly [number, number, number, RGB, number][] = [
    [42, 168, 13, hex('#eef8ff'), 0.88],
    [78, 308, 15, hex('#ffffff'), 0.82],
    [38, 488, 12, hex('#d9f0ff'), 0.85],
    [90, 44, 10, hex('#eef8ff'), 0.78],
    [54, 586, 11, hex('#d9f0ff'), 0.74],
    [1154, 166, 14, hex('#ffffff'), 0.88],
    [1124, 322, 13, hex('#d9f0ff'), 0.82],
    [1162, 494, 15, hex('#eef8ff'), 0.86],
    [1112, 42, 10, hex('#ffffff'), 0.78],
    [1144, 588, 11, hex('#d9f0ff'), 0.74],
    [390, 20, 9, hex('#eef8ff'), 0.72],
    [812, 20, 10, hex('#ffffff'), 0.74],
    [310, 610, 9, hex('#d9f0ff'), 0.68],
    [892, 610, 9, hex('#eef8ff'), 0.68],
  ]
  for (const [fx, fy, fr, col, al] of flakes) {
    drawSnowflake(pixels, fx, fy, fr, col, al)
  }

  cachedHolidaySky = pixels
  return pixels
}

function drawDashedHLine(
  pixels: Uint8Array,
  x0: number,
  x1: number,
  y: number,
  thickness: number,
  dashLen: number,
  gapLen: number,
  color: RGB,
  alpha = 1,
): void {
  const e = new EdgeBuffer()
  const half = thickness * 0.5
  for (let x = x0; x < x1; x += dashLen + gapLen) {
    const w = Math.min(dashLen, x1 - x)
    if (w > 1) e.addRoundRect(x, y - half, w, thickness, half)
  }
  fillEdges(pixels, e, color, alpha)
}

function drawTiltedStamp(
  pixels: Uint8Array,
  cx: number,
  cy: number,
  label: string,
  fontSize: number,
  angleDeg: number,
  color: RGB,
  glowColor?: RGB,
): void {
  const letterSpacing = 1.6
  const textW = measureText(label, fontSize, letterSpacing)
  const padX = 26
  const boxW = textW + padX * 2
  const boxH = Math.round(fontSize * 1.56)

  if (glowColor) {
    drawSoftGlow(pixels, cx, cy, boxW * 0.68, boxH * 1.18, glowColor, 0.58)
  }

  const rad = (angleDeg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const rot = (px: number, py: number): Pt => {
    const dx = px - cx
    const dy = py - cy
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
    }
  }

  const bx = cx - boxW * 0.5
  const by = cy - boxH * 0.5

  // Subtle stamp ink wash inside the border
  const fillBuf = new EdgeBuffer()
  fillBuf.addRoundRect(bx, by, boxW, boxH, 10, rot)
  fillEdges(pixels, fillBuf, color, 0.08)

  // Outer thick stamp border + fine inner rule
  const borderBuf = new EdgeBuffer()
  borderBuf.addRoundRectRing(bx, by, boxW, boxH, 10, 5.5, rot)
  fillEdges(pixels, borderBuf, color, 0.96)

  const innerBuf = new EdgeBuffer()
  innerBuf.addRoundRectRing(bx + 6, by + 6, boxW - 12, boxH - 12, 6, 1.6, rot)
  fillEdges(pixels, innerBuf, color, 0.35)

  // Optical vertical centering for Lilita One uppercase cap height (~0.72 * fontSize)
  const capHeight = fontSize * 0.72
  const baselineY = cy + capHeight * 0.5
  drawText(pixels, label, cx, baselineY, fontSize, color, {
    align: 'center',
    letterSpacing,
    angleDeg,
    pivotX: cx,
    pivotY: cy,
  })
}

// ============================================================================
// Vector Toy & Bot Illustrations (faithful to src/Art.tsx)
// ============================================================================

const ART_INK = hex('#2b1948')

const CAT_HEAD_D =
  'M43 140 Q28 0 69 13 Q95 17 140 59 Q153 54 178 53 Q165 45 168 39 Q169 34 199 47 Q194 33 199 31 Q205 29 223 50 L253 57 Q307 10 333 13 Q370 17 357 141 C428 245 329 302 200 302 C67 302 -27 245 43 140Z'

function drawCatSprite(pixels: Uint8Array, cx: number, cy: number, maxW: number, maxH: number): void {
  const vbW = 400
  const vbH = 320
  const s = Math.min(maxW / vbW, maxH / vbH)
  const ox = cx - (vbW * s) * 0.5
  const oy = cy - (vbH * s) * 0.5
  const map = (x: number, y: number): Pt => ({ x: ox + x * s, y: oy + y * s })
  const mapSide = (right: boolean) => (x: number, y: number): Pt =>
    map(right ? 400 - x : x, y)

  const furGrad = verticalGradient(oy + 10 * s, oy + 302 * s, [
    hex('#fffdf2'),
    hex('#fff9ea'),
    hex('#ffe1c9'),
  ])
  const patchGrad = verticalGradient(oy, oy + 184 * s, [
    hex('#ffce73'),
    hex('#ffa650'),
    hex('#ff884c'),
  ])
  const earGrad = verticalGradient(oy + 40 * s, oy + 112 * s, [hex('#ec6274'), hex('#ffbbab')])
  const pinkGrad = verticalGradient(oy + 175 * s, oy + 224 * s, [
    hex('#ffa6b9'),
    hex('#ff7996'),
    hex('#e94975'),
  ])
  const eyeGrad = verticalGradient(oy + 137 * s, oy + 213 * s, [
    hex('#29173e'),
    hex('#241437'),
    hex('#6e4069'),
  ])

  const headSubs = parseSvgSubpaths(CAT_HEAD_D, map)
  const headFillEdges = subpathsToFillEdges(headSubs)

  // Drop shadow under cat head
  const shadowSubs = parseSvgSubpaths(CAT_HEAD_D, (x, y) => ({
    x: ox + x * s,
    y: oy + y * s + 7 * s,
  }))
  fillEdges(pixels, subpathsToFillEdges(shadowSubs), hex('#190e36'), 0.25)

  // Build head clip mask for patches, chin shadow, and inner rim highlight
  const clip = buildClipMask(headFillEdges, ox - 16 * s, oy - 8 * s, 432 * s, 326 * s)

  fillEdges(pixels, headFillEdges, furGrad, 1, false, clip)

  const fillClipped = (d: string, shader: Shader, alpha = 1) => {
    const subs = parseSvgSubpaths(d, map)
    fillEdges(pixels, subpathsToFillEdges(subs), shader, alpha, false, clip)
  }

  fillClipped(
    'M0 172 Q89 184 147 113 Q171 85 159 29 L0 0Z M244 36 Q286 117 389 84 V0H244Z',
    patchGrad,
  )
  fillClipped('M100 152 Q158 132 163 63 Q169 124 100 152Z', hex('#ffeed7'))
  fillClipped(
    'M94 145 Q113 132 123 108 Q120 133 94 145Z M119 52 Q145 67 156 100 Q141 78 119 81Z',
    hex('#ee7739'),
  )
  fillClipped('M22 193 C35 302 350 331 378 186 L399 321H0Z', hex('#e29192'), 0.41)
  fillClipped(
    'M36 142 Q37 114 61 98 L5 122Z M364 141 Q358 111 334 98 L388 125Z',
    hex('#e78d72'),
    0.35,
  )

  // Inner white rim highlight clipped to head
  fillEdges(pixels, subpathsToStrokeEdges(headSubs, 31 * s), hex('#ffffff'), 0.35, false, clip)

  // Outer head ink outline
  fillEdges(pixels, subpathsToStrokeEdges(headSubs, 11 * s), ART_INK)

  // Symmetrical ears, blush, freckles, eyes, whiskers, brows
  const e = new EdgeBuffer()
  for (const right of [false, true]) {
    const m = mapSide(right)

    // Inner ear + dark berry stroke
    const earSubs = parseSvgSubpaths('M67 111 Q55 40 73 44 Q90 48 114 78 Q89 87 67 111Z', m)
    fillEdges(pixels, subpathsToFillEdges(earSubs), earGrad)
    fillEdges(pixels, subpathsToStrokeEdges(earSubs, 7 * s), hex('#713255'))

    // Ear fluff
    const fluffSubs = parseSvgSubpaths(
      'M55 120 Q69 98 84 91 L78 103 L98 97 Q76 108 67 122Z',
      m,
    )
    fillEdges(pixels, subpathsToFillEdges(fluffSubs), hex('#fff1d9'))

    // Cheek blush + freckles
    e.clear()
    const blushC = m(79, 215)
    e.addEllipse(blushC.x, blushC.y, 29 * s, 15 * s)
    fillEdges(pixels, e, hex('#ff9ea5'))

    const freckleSubs = parseSvgSubpaths('M70 210l-4 8m15-8-4 8m15-8-4 8', m)
    fillEdges(pixels, subpathsToStrokeEdges(freckleSubs, 4 * s), hex('#f37387'))

    // Shiny eyes
    e.clear()
    const eyeC = m(121, 175)
    e.addEllipse(eyeC.x, eyeC.y, 32 * s, 38 * s)
    fillEdges(pixels, e, eyeGrad)

    const irisSubs = parseSvgSubpaths('M96 183 Q109 209 144 193 Q115 219 96 183Z', m)
    fillEdges(pixels, subpathsToFillEdges(irisSubs), hex('#a36985'))

    e.clear()
    const hi1 = m(right ? 132 : 111, 161)
    e.addCircle(hi1.x, hi1.y, 11 * s)
    const hi2 = m(right ? 109 : 133, 181)
    e.addCircle(hi2.x, hi2.y, 5.6 * s)
    fillEdges(pixels, e, hex('#ffffff'))

    // Whiskers & eyebrows
    const whiskerSubs = parseSvgSubpaths('M50 193 Q29 182 7 183 M50 218 Q29 218 10 227', m)
    fillEdges(pixels, subpathsToStrokeEdges(whiskerSubs, 8 * s), ART_INK)

    const browSubs = parseSvgSubpaths('M106 119 Q114 112 125 114', m)
    fillEdges(pixels, subpathsToStrokeEdges(browSubs, 6 * s), hex('#633443'), 0.68)
  }

  // Mouth & philtrum
  const tongueSubs = parseSvgSubpaths('M182 231 C182 269 219 269 219 231 L200 222Z', map)
  fillEdges(pixels, subpathsToFillEdges(tongueSubs), hex('#ff849b'))
  fillEdges(pixels, subpathsToStrokeEdges(tongueSubs, 7 * s), ART_INK)

  const philtrumSubs = parseSvgSubpaths('M200 213V222', map)
  fillEdges(pixels, subpathsToStrokeEdges(philtrumSubs, 7 * s), ART_INK)

  const lipSubs = parseSvgSubpaths('M170 223 Q184 239 200 222 Q216 239 230 223', map)
  fillEdges(pixels, subpathsToFillEdges(lipSubs), hex('#fff4dc'))
  fillEdges(pixels, subpathsToStrokeEdges(lipSubs, 8 * s), ART_INK)

  // Boopable pink nose
  const noseShadowSubs = parseSvgSubpaths(
    'M163 196 C163 178 238 181 238 196 C236 215 214 230 200 230 C183 230 163 211 163 196Z',
    map,
  )
  fillEdges(pixels, subpathsToFillEdges(noseShadowSubs), hex('#cb6278'), 0.36)

  const noseSubs = parseSvgSubpaths(
    'M200 181 C247 173 239 205 209 219 Q200 224 191 219 C161 205 153 173 200 181Z',
    map,
  )
  fillEdges(pixels, subpathsToFillEdges(noseSubs), pinkGrad)
  fillEdges(pixels, subpathsToStrokeEdges(noseSubs, 8 * s), ART_INK)

  const noseShineSubs = parseSvgSubpaths('M179 193 Q182 188 190 189', map)
  fillEdges(pixels, subpathsToStrokeEdges(noseShineSubs, 6 * s), hex('#fff6ee'))
}

function drawSantaSprite(
  pixels: Uint8Array,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
): void {
  const vbW = 334
  const vbH = 324
  const faceCx = 158
  const s = Math.min(maxW / vbW, maxH / vbH)
  const ox = cx - vbW * s * 0.5
  const oy = cy - vbH * s * 0.5
  const map = (x: number, y: number): Pt => ({ x: ox + x * s, y: oy + y * s })
  const mapFace =
    (right: boolean) =>
    (x: number, y: number): Pt =>
      map(right ? faceCx * 2 - x : x, y)

  const hatGrad = verticalGradient(oy + 10 * s, oy + 120 * s, [
    hex('#ff8288'),
    hex('#ff2e4c'),
    hex('#bf1a47'),
  ])
  const creamGrad = verticalGradient(oy + 126 * s, oy + 312 * s, [
    hex('#ffffff'),
    hex('#fff7e7'),
    hex('#ead9c9'),
  ])
  const brimGrad = verticalGradient(oy + 76 * s, oy + 138 * s, [
    hex('#ffffff'),
    hex('#fff8ec'),
    hex('#e5dcf0'),
  ])
  const skinGrad = verticalGradient(oy + 122 * s, oy + 234 * s, [
    hex('#ffe4cb'),
    hex('#ffc8a4'),
    hex('#f5a587'),
  ])
  const noseGrad = verticalGradient(oy + 183 * s, oy + 225 * s, [
    hex('#ff9396'),
    hex('#ff354f'),
    hex('#bf2151'),
  ])
  const eyeGrad = verticalGradient(oy + 160 * s, oy + 200 * s, [
    hex('#29173e'),
    hex('#241437'),
    hex('#6e4069'),
  ])

  const e = new EdgeBuffer()

  // Ground shadow beneath beard
  drawSoftGlow(pixels, ox + faceCx * s, oy + 308 * s, 108 * s, 17 * s, hex('#190e36'), 0.28)

  // 1. Bright red Santa hat with drooping tail
  const hatD =
    'M56 110 C56 40 108 10 172 12 C246 14 298 48 296 104 C288 114 268 114 260 102 C258 78 242 64 224 68 C238 80 246 94 250 110 Z'
  const hatSubs = parseSvgSubpaths(hatD, map)
  const hatFill = subpathsToFillEdges(hatSubs)
  const hatClip = buildClipMask(hatFill, ox + 44 * s, oy + 2 * s, 266 * s, 122 * s)
  fillEdges(pixels, hatFill, hatGrad, 1, false, hatClip)

  // Fold shadow on right droop + inner rim glow + glossy dome shine
  const hatFold = parseSvgSubpaths('M210 20 C242 40 260 70 264 118 H310 V12 Z', map)
  fillEdges(pixels, subpathsToFillEdges(hatFold), hex('#981036'), 0.34, false, hatClip)
  fillEdges(pixels, subpathsToStrokeEdges(hatSubs, 24 * s), hex('#ffffff'), 0.24, false, hatClip)
  const hatShine = parseSvgSubpaths('M88 78 Q98 38 142 30', map)
  fillEdges(pixels, subpathsToStrokeEdges(hatShine, 10 * s), hex('#ffb7bc'), 0.85, false, hatClip)
  fillEdges(pixels, subpathsToStrokeEdges(hatSubs, 10 * s), ART_INK)

  // 2. Fluffy white hat pom-pom
  const pomC = map(292, 114)
  const pomR = 24 * s
  e.clear()
  e.addCircle(pomC.x, pomC.y, pomR)
  fillEdges(
    pixels,
    e,
    verticalGradient(pomC.y - pomR, pomC.y + pomR, [
      hex('#ffffff'),
      hex('#fff8ec'),
      hex('#dfd4ec'),
    ]),
  )
  e.clear()
  e.addCircle(pomC.x - 6 * s, pomC.y - 7 * s, 6.5 * s)
  fillEdges(pixels, e, hex('#ffffff'), 0.9)
  e.clear()
  e.addRoundRectRing(pomC.x - pomR, pomC.y - pomR, pomR * 2, pomR * 2, pomR, 9.5 * s)
  fillEdges(pixels, e, ART_INK)

  // 3. Cute warm ears peeking neatly below hat brim
  for (const right of [false, true]) {
    const m = mapFace(right)
    const earC = m(52, 174)
    e.clear()
    e.addEllipse(earC.x, earC.y, 16 * s, 19 * s)
    fillEdges(pixels, e, skinGrad)
    const earPts: Pt[] = []
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2
      earPts.push({ x: earC.x + Math.cos(a) * 16 * s, y: earC.y + Math.sin(a) * 19 * s })
    }
    fillEdges(pixels, subpathsToStrokeEdges([{ pts: earPts, closed: true }], 8.5 * s), ART_INK)
    const innerEar = parseSvgSubpaths('M48 168 Q56 174 50 181', m)
    fillEdges(pixels, subpathsToStrokeEdges(innerEar, 4.2 * s), hex('#c97362'), 0.72)
  }

  // 4. Fluffy scalloped cream beard
  const beardD =
    'M60 128 C38 158 34 196 46 222 C40 254 60 280 92 284 C104 306 134 314 158 312 C182 314 212 306 224 284 C256 280 276 254 270 222 C282 196 278 158 256 128 Z'
  const beardSubs = parseSvgSubpaths(beardD, map)
  const beardFill = subpathsToFillEdges(beardSubs)
  const beardClip = buildClipMask(beardFill, ox + 28 * s, oy + 122 * s, 260 * s, 198 * s)
  fillEdges(pixels, beardFill, creamGrad, 1, false, beardClip)

  // Soft bottom beard shade + crisp inner white rim highlight
  const beardShade = parseSvgSubpaths('M28 246 C76 300 240 300 288 246 L294 324 H22 Z', map)
  fillEdges(pixels, subpathsToFillEdges(beardShade), hex('#cabcd8'), 0.42, false, beardClip)
  fillEdges(pixels, subpathsToStrokeEdges(beardSubs, 26 * s), hex('#ffffff'), 0.48, false, beardClip)
  fillEdges(pixels, subpathsToStrokeEdges(beardSubs, 10 * s), ART_INK)

  // Subtle fluffy beard tuft lines
  for (const right of [false, true]) {
    const tuft = parseSvgSubpaths('M98 272 Q110 280 120 272', mapFace(right))
    fillEdges(pixels, subpathsToStrokeEdges(tuft, 4.8 * s), hex('#d2c0d6'), 0.7)
  }

  // 5. Warm peach face
  const faceD = 'M70 126 C64 172 70 226 158 234 C246 226 252 172 246 126 Z'
  const faceSubs = parseSvgSubpaths(faceD, map)
  const faceFill = subpathsToFillEdges(faceSubs)
  const faceClip = buildClipMask(faceFill, ox + 62 * s, oy + 120 * s, 192 * s, 120 * s)
  fillEdges(pixels, faceFill, skinGrad, 1, false, faceClip)
  const browShade = parseSvgSubpaths('M64 118 H252 V146 Q158 138 64 146 Z', map)
  fillEdges(pixels, subpathsToFillEdges(browShade), hex('#d6786a'), 0.2, false, faceClip)
  fillEdges(pixels, subpathsToStrokeEdges(faceSubs, 7.5 * s), ART_INK)

  // 6. Fluffy white hat brim trim across forehead
  const brimD =
    'M50 122 C38 108 46 88 70 90 C92 78 128 76 158 80 C188 76 224 78 246 90 C270 88 278 108 266 122 C260 136 232 138 212 132 C186 138 130 138 104 132 C84 138 56 136 50 122 Z'
  const brimSubs = parseSvgSubpaths(brimD, map)
  const brimFill = subpathsToFillEdges(brimSubs)
  const brimClip = buildClipMask(brimFill, ox + 36 * s, oy + 72 * s, 244 * s, 72 * s)
  fillEdges(pixels, brimFill, brimGrad, 1, false, brimClip)
  const brimShade = parseSvgSubpaths('M38 116 Q158 126 278 116 V144 H38 Z', map)
  fillEdges(pixels, subpathsToFillEdges(brimShade), hex('#cbbcd9'), 0.42, false, brimClip)
  fillEdges(pixels, subpathsToStrokeEdges(brimSubs, 10 * s), ART_INK)

  // 7. Symmetrical warm rosy cheeks, twinkling dark eyes, and joyful fluffy eyebrows
  for (const right of [false, true]) {
    const m = mapFace(right)

    // Warm rosy cheeks visible above moustache sweep
    const blushC = m(90, 197)
    e.clear()
    e.addEllipse(blushC.x, blushC.y, 19 * s, 11 * s)
    fillEdges(pixels, e, hex('#ff8a9c'), 0.88)
    const blushHi = m(86, 193)
    e.clear()
    e.addEllipse(blushHi.x, blushHi.y, 5.4 * s, 2.7 * s)
    fillEdges(pixels, e, hex('#ffe0e5'), 0.78)

    // Twinkling dark eyes
    const eyeC = m(119, 178)
    e.clear()
    e.addEllipse(eyeC.x, eyeC.y, 16.5 * s, 19 * s)
    fillEdges(pixels, e, eyeGrad)
    const irisSubs = parseSvgSubpaths('M106 183 Q119 198 132 186 Q119 202 106 183 Z', m)
    fillEdges(pixels, subpathsToFillEdges(irisSubs), hex('#a36985'))

    // Consistent upper-left specular sparkle highlights
    e.clear()
    const hi1 = m(right ? 125 : 113, 171)
    e.addCircle(hi1.x, hi1.y, 5.5 * s)
    const hi2 = m(right ? 113 : 125, 185)
    e.addCircle(hi2.x, hi2.y, 2.8 * s)
    fillEdges(pixels, e, hex('#ffffff'))

    // Joyful gently-arched fluffy white eyebrows (clean gap above eyes!)
    const browSubs = parseSvgSubpaths(
      'M98 152 Q118 137 137 146 Q135 155 119 152 Q103 158 98 152 Z',
      m,
    )
    fillEdges(pixels, subpathsToFillEdges(browSubs), hex('#fffdf8'))
    fillEdges(pixels, subpathsToStrokeEdges(browSubs, 5.2 * s), ART_INK)
  }

  // 8. Jolly laughing mouth peeking under moustache
  const mouthSubs = parseSvgSubpaths('M130 232 C132 270 184 270 186 232 Z', map)
  fillEdges(pixels, subpathsToFillEdges(mouthSubs), hex('#661d40'))
  const tongueSubs = parseSvgSubpaths('M141 253 Q158 242 175 253 C167 264 149 264 141 253 Z', map)
  fillEdges(pixels, subpathsToFillEdges(tongueSubs), hex('#ff7c96'))
  fillEdges(pixels, subpathsToStrokeEdges(mouthSubs, 7.5 * s), ART_INK)

  // 9. Lush curled cream moustache
  const stacheD =
    'M158 205 C132 197 98 205 78 223 C72 229 75 237 84 240 C104 248 132 246 150 234 Q158 229 166 234 C184 246 212 248 232 240 C241 237 244 229 238 223 C218 205 184 197 158 205 Z'
  const stacheSubs = parseSvgSubpaths(stacheD, map)
  const stacheFill = subpathsToFillEdges(stacheSubs)
  const stacheClip = buildClipMask(stacheFill, ox + 68 * s, oy + 194 * s, 180 * s, 60 * s)
  fillEdges(
    pixels,
    stacheFill,
    verticalGradient(oy + 199 * s, oy + 247 * s, [
      hex('#ffffff'),
      hex('#fff9ee'),
      hex('#e7d9cf'),
    ]),
    1,
    false,
    stacheClip,
  )
  fillEdges(pixels, subpathsToStrokeEdges(stacheSubs, 8.5 * s), ART_INK)

  // 10. Shiny round red boopable nose!
  const noseShadowC = map(faceCx, 211)
  e.clear()
  e.addEllipse(noseShadowC.x, noseShadowC.y, 24 * s, 19 * s)
  fillEdges(pixels, e, hex('#c44d69'), 0.34)

  const noseC = map(faceCx, 203)
  e.clear()
  e.addEllipse(noseC.x, noseC.y, 24 * s, 20 * s)
  fillEdges(pixels, e, noseGrad)
  const nosePts: Pt[] = []
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2
    nosePts.push({ x: noseC.x + Math.cos(a) * 24 * s, y: noseC.y + Math.sin(a) * 20 * s })
  }
  fillEdges(pixels, subpathsToStrokeEdges([{ pts: nosePts, closed: true }], 8.5 * s), ART_INK)

  const noseShine = parseSvgSubpaths('M143 199 Q146 192 156 192', map)
  fillEdges(pixels, subpathsToStrokeEdges(noseShine, 5.5 * s), hex('#fff6ee'))
  const noseDot = map(162, 192)
  e.clear()
  e.addCircle(noseDot.x, noseDot.y, 2.7 * s)
  fillEdges(pixels, e, hex('#fff6ee'))
}

function makeGoldShader(x0: number, x1: number): Shader {
  return weightedGradient(x0, 0, x1, 0, [
    [0, hex('#e07825')],
    [0.26, hex('#ffcc43')],
    [0.45, hex('#fff599')],
    [0.76, hex('#ffb520')],
    [1, hex('#c3532a')],
  ])
}

function drawToy(
  pixels: Uint8Array,
  kind: Style,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
): void {
  if (kind === 'cat') {
    drawCatSprite(pixels, cx, cy, maxW, maxH)
    return
  }
  if (kind === 'santa') {
    drawSantaSprite(pixels, cx, cy, maxW, maxH)
    return
  }

  const vbW = 120
  const vbH = 110
  const s = Math.min(maxW / vbW, maxH / vbH)
  const ox = cx - (vbW * s) * 0.5
  const oy = cy - (vbH * s) * 0.5
  const map = (x: number, y: number): Pt => ({ x: ox + x * s, y: oy + y * s })
  const sw = 4 * s

  const redShader = (yTop: number, yBot: number) =>
    verticalGradient(oy + yTop * s, oy + yBot * s, [
      hex('#ff9396'),
      hex('#ff354f'),
      hex('#bf2151'),
    ])

  const metalShader = (yTop: number, yBot: number) =>
    verticalGradient(oy + yTop * s, oy + yBot * s, [
      hex('#f5f0ff'),
      hex('#a9a3dc'),
      hex('#575182'),
    ])

  const fillAndStrokePath = (d: string, fill: Shader | null, stroke: RGB = ART_INK, width = sw) => {
    const subs = parseSvgSubpaths(d, map)
    if (fill) {
      const closedSubs = subs.map((sp) => ({ pts: sp.pts, closed: true }))
      fillEdges(pixels, subpathsToFillEdges(closedSubs), fill)
    }
    fillEdges(pixels, subpathsToStrokeEdges(subs, width), stroke)
  }

  const fillAndStrokeCircle = (x: number, y: number, r: number, fill: Shader) => {
    const p = map(x, y)
    const e = new EdgeBuffer()
    e.addCircle(p.x, p.y, r * s)
    fillEdges(pixels, e, fill)
    const ring = new EdgeBuffer()
    ring.addRoundRectRing(p.x - r * s, p.y - r * s, r * 2 * s, r * 2 * s, r * s, sw)
    fillEdges(pixels, ring, ART_INK)
  }

  const fillAndStrokeEllipse = (x: number, y: number, rx: number, ry: number, fill: Shader) => {
    const p = map(x, y)
    const e = new EdgeBuffer()
    e.addEllipse(p.x, p.y, rx * s, ry * s)
    fillEdges(pixels, e, fill)
    const pts: Pt[] = []
    const steps = Math.max(24, Math.ceil(rx * s * 1.4))
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2
      pts.push({ x: p.x + Math.cos(a) * rx * s, y: p.y + Math.sin(a) * ry * s })
    }
    fillEdges(pixels, subpathsToStrokeEdges([{ pts, closed: true }], sw), ART_INK)
  }

  const fillAndStrokeRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    rx: number,
    fill: Shader,
  ) => {
    const p = map(x, y)
    const e = new EdgeBuffer()
    e.addRoundRect(p.x, p.y, w * s, h * s, rx * s)
    fillEdges(pixels, e, fill)
    const ring = new EdgeBuffer()
    ring.addRoundRectRing(p.x, p.y, w * s, h * s, rx * s, sw)
    fillEdges(pixels, ring, ART_INK)
  }

  // Subtle ground shadow beneath sprite
  drawSoftGlow(pixels, cx, oy + 101 * s, 46 * s, 10 * s, hex('#160d33'), 0.28)

  if (kind === 'bell') {
    fillAndStrokeCircle(60, 15, 10, makeGoldShader(ox + 50 * s, ox + 70 * s))
    fillAndStrokeCircle(60, 86, 16, makeGoldShader(ox + 44 * s, ox + 76 * s))
    fillAndStrokePath(
      'M13 83 C43 69 12 19 60 15 C108 19 77 69 107 83Z',
      makeGoldShader(ox + 13 * s, ox + 107 * s),
    )
    fillAndStrokeRect(9, 78, 102, 13, 6, makeGoldShader(ox + 9 * s, ox + 111 * s))
    fillAndStrokePath('M40 45 Q42 32 52 29 M39 53L39 55 M21 83H54', null, hex('#fffce4'), sw)
    fillAndStrokePath('M32 68H88', null, hex('#b85920'), 2 * s)
    return
  }

  if (kind === 'arcade') {
    fillAndStrokePath('M5 60V79C5 109 115 109 115 79V60', metalShader(60, 103))
    fillAndStrokeEllipse(60, 61, 55, 23, hex('#d6ceef'))
    fillAndStrokeEllipse(60, 60, 47, 18, ART_INK)
    fillAndStrokePath('M17 34V56C17 81 103 81 103 56V34', hex('#bc1b4c'))
    fillAndStrokeEllipse(60, 35, 43, 20, redShader(15, 55))
    fillAndStrokePath('M30 34Q36 24 59 24 M69 24H72', null, hex('#ffe7dc'), 5 * s)
    fillAndStrokePath('M20 40C30 60 90 60 100 40', null, hex('#ff827e'), 2 * s)
    return
  }

  // kind === 'stamp'
  fillAndStrokePath(
    'M43 68C53 49 36 43 36 26C36 0 84 0 84 26C84 43 67 49 77 68Z',
    redShader(4, 68),
  )
  fillAndStrokePath('M46 25Q48 17 57 17', null, hex('#fff3c9'), sw)
  fillAndStrokeRect(41, 56, 38, 12, 6, makeGoldShader(ox + 41 * s, ox + 79 * s))
  fillAndStrokeRect(12, 84, 96, 17, 5, redShader(84, 101))
  fillAndStrokePath(
    'M11 88Q6 65 29 65H91Q114 65 109 88Z',
    makeGoldShader(ox + 10 * s, ox + 110 * s),
  )
  fillAndStrokePath('M22 75Q25 71 33 71H57', null, hex('#fff8ca'), sw)
}

function drawBotIcon(pixels: Uint8Array, cx: number, cy: number, size: number): void {
  const cyan = hex('#64ffe3')
  const cyanDeep = hex('#27c7bd')
  const shellGrad = verticalGradient(cy - size * 0.34, cy + size * 0.44, [
    hex('#effeff'),
    hex('#9cfbf0'),
    cyanDeep,
  ])
  const visorGrad = verticalGradient(cy - size * 0.16, cy + size * 0.28, [
    hex('#3b2d5e'),
    hex('#1f1538'),
    hex('#140d2a'),
  ])

  drawSoftGlow(pixels, cx, cy, size * 0.85, size * 0.72, cyan, 0.32)

  const sw = Math.max(3, size * 0.048)
  const e = new EdgeBuffer()

  // Side ear nodes
  const earW = size * 0.11
  const earH = size * 0.26
  for (const dir of [-1, 1]) {
    const ex = dir < 0 ? cx - size * 0.46 - earW * 0.5 : cx + size * 0.46 - earW * 0.5
    const ey = cy - earH * 0.32
    e.clear()
    e.addRoundRect(ex, ey, earW, earH, earW * 0.45)
    fillEdges(pixels, e, cyan)
    e.clear()
    e.addRoundRectRing(ex, ey, earW, earH, earW * 0.45, sw)
    fillEdges(pixels, e, ART_INK)
  }

  // Antenna stem + glowing bulb
  const stemTop = cy - size * 0.44
  const stemBot = cy - size * 0.27
  fillEdges(
    pixels,
    subpathsToStrokeEdges(
      [{ pts: [{ x: cx, y: stemTop }, { x: cx, y: stemBot }], closed: false }],
      sw * 1.15,
    ),
    ART_INK,
  )
  const bulbR = size * 0.085
  e.clear()
  e.addCircle(cx, stemTop - bulbR * 0.5, bulbR)
  fillEdges(pixels, e, cyan)
  e.clear()
  e.addRoundRectRing(
    cx - bulbR,
    stemTop - bulbR * 1.5,
    bulbR * 2,
    bulbR * 2,
    bulbR,
    sw * 0.9,
  )
  fillEdges(pixels, e, ART_INK)
  e.clear()
  e.addCircle(cx - bulbR * 0.28, stemTop - bulbR * 0.78, bulbR * 0.3)
  fillEdges(pixels, e, hex('#ffffff'))

  // Main rounded bot head shell
  const headW = size * 0.88
  const headH = size * 0.66
  const hx = cx - headW * 0.5
  const hy = cy - headH * 0.38
  const hRx = size * 0.22
  e.clear()
  e.addRoundRect(hx, hy, headW, headH, hRx)
  fillEdges(pixels, e, shellGrad)
  e.clear()
  e.addRoundRectRing(hx, hy, headW, headH, hRx, sw * 1.1)
  fillEdges(pixels, e, ART_INK)

  // Dark glass visor
  const visW = headW * 0.76
  const visH = headH * 0.62
  const vx = cx - visW * 0.5
  const vy = hy + (headH - visH) * 0.52
  const vRx = visH * 0.44
  e.clear()
  e.addRoundRect(vx, vy, visW, visH, vRx)
  fillEdges(pixels, e, visorGrad)

  // Visor specular shine
  const shineSubs = parseSvgSubpaths('M0 10 Q3 0 15 0', (x, y) => ({
    x: vx + visW * 0.14 + x * (size * 0.009),
    y: vy + visH * 0.18 + y * (size * 0.009),
  }))
  fillEdges(pixels, subpathsToStrokeEdges(shineSubs, sw * 0.65), hex('#9886d4'), 0.85)

  // Glowing cyan pill eyes
  const eyeW = size * 0.095
  const eyeH = size * 0.19
  const eyeY = vy + (visH - eyeH) * 0.5
  for (const dir of [-1, 1]) {
    const ex = cx + dir * (visW * 0.19) - eyeW * 0.5
    drawSoftGlow(pixels, ex + eyeW * 0.5, eyeY + eyeH * 0.5, eyeW * 1.4, eyeH * 0.9, cyan, 0.45)
    e.clear()
    e.addRoundRect(ex, eyeY, eyeW, eyeH, eyeW * 0.5)
    fillEdges(pixels, e, cyan)
  }
}

function drawHeartSeparator(pixels: Uint8Array, cx: number, cy: number): void {
  drawSoftGlow(pixels, cx, cy, 46, 46, hex('#ff84b0'), 0.34)
  const s = 1.05
  const map = (x: number, y: number): Pt => ({ x: cx + x * s, y: cy + y * s })
  const heartD =
    'M0 24 C-6 19 -28 3 -28 -11 C-28 -22 -19 -29 -10 -29 C-4 -29 0 -25 0 -20 C0 -25 4 -29 10 -29 C19 -29 28 -22 28 -11 C28 3 6 19 0 24Z'
  const subs = parseSvgSubpaths(heartD, map)
  const heartGrad = verticalGradient(cy - 29 * s, cy + 24 * s, [
    hex('#ffb2cb'),
    hex('#ff6b9b'),
    hex('#e03e74'),
  ])
  fillEdges(pixels, subpathsToFillEdges(subs), heartGrad)
  fillEdges(pixels, subpathsToStrokeEdges(subs, 4.5), ART_INK)

  const shine = parseSvgSubpaths('M-18 -14 Q-17 -21 -10 -21', map)
  fillEdges(pixels, subpathsToStrokeEdges(shine, 3.4), hex('#fff5f8'), 0.9)

  drawTwinkle(pixels, cx, cy - 52, 10, STAR_GOLD, 0.95)
  drawTwinkle(pixels, cx, cy + 50, 9, STAR_CREAM, 0.88)
}

// ============================================================================
// Formatting Helpers (matching src/game.ts & src/Panels.tsx)
// ============================================================================

function formatSeconds(ms: number): string {
  const safe = Number.isFinite(ms) && ms >= 0 ? ms : 0
  return boopTime(safe)
}

function validStyle(style: unknown): Style {
  return style === 'cat' ||
    style === 'bell' ||
    style === 'arcade' ||
    style === 'stamp' ||
    style === 'santa'
    ? style
    : 'cat'
}

// ============================================================================
// Fast PNG Encoder (1200x630 8-bit RGB, filter 0, zlib level 3)
// ============================================================================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf: Uint8Array, start: number, len: number): number {
  let c = 0xffffffff
  const end = start + len
  for (let i = start; i < end; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

const PNG_MAGIC = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
const rawScanlines = new Uint8Array(HEIGHT * (1 + WIDTH * 3))

function encodeRgbPng(pixels: Uint8Array): Uint8Array {
  const rowBytes = WIDTH * 3
  const stride = 1 + rowBytes
  for (let y = 0; y < HEIGHT; y++) {
    const dstOff = y * stride
    rawScanlines[dstOff] = 0 // Filter type 0 (None)
    rawScanlines.set(pixels.subarray(y * rowBytes, (y + 1) * rowBytes), dstOff + 1)
  }

  const idatData = deflateSync(rawScanlines, { level: 3 })
  // 8 magic + (12 + 13) IHDR + (12 + idatData.length) IDAT + 12 IEND
  const out = new Uint8Array(8 + 25 + 12 + idatData.length + 12)
  const dv = new DataView(out.buffer)
  out.set(PNG_MAGIC, 0)
  let pos = 8

  const writeChunk = (type: string, payload: Uint8Array | null, payloadLen: number) => {
    dv.setUint32(pos, payloadLen, false)
    out[pos + 4] = type.charCodeAt(0)
    out[pos + 5] = type.charCodeAt(1)
    out[pos + 6] = type.charCodeAt(2)
    out[pos + 7] = type.charCodeAt(3)
    if (payload && payloadLen > 0) {
      out.set(payload.subarray(0, payloadLen), pos + 8)
    }
    const crc = crc32(out, pos + 4, 4 + payloadLen)
    dv.setUint32(pos + 8 + payloadLen, crc, false)
    pos += 12 + payloadLen
  }

  const ihdr = new Uint8Array(13)
  const ihdrDv = new DataView(ihdr.buffer)
  ihdrDv.setUint32(0, WIDTH, false)
  ihdrDv.setUint32(4, HEIGHT, false)
  ihdr[8] = 8 // 8-bit depth
  ihdr[9] = 2 // Truecolor RGB
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  writeChunk('IHDR', ihdr, 13)
  writeChunk('IDAT', idatData, idatData.length)
  writeChunk('IEND', null, 0)
  return out
}

// ============================================================================
// Card Renderers
// ============================================================================

function box(pixels: Uint8Array, x: number, y: number, w: number, h: number, color: RGB, radius = 0) {
  const edges = new EdgeBuffer()
  edges.addRoundRect(x, y, w, h, radius)
  fillEdges(pixels, edges, color)
}

export function renderCertificateOgPng(cert: Certificate, now = Date.now(), requested?: string): Uint8Array {
  const key = selectEdition(cert, requested)
  const theme = editions[key]
  const ink = hex(theme.ink), paper = hex(theme.paper), foil = hex(theme.accent)
  const level = freshness(cert.time, now)
  const pixels = new Uint8Array(WIDTH * HEIGHT * 3)
  box(pixels, 0, 0, WIDTH, HEIGHT, ink)
  box(pixels, 14, 14, 1172, 602, foil, 20)
  box(pixels, 21, 21, 1158, 588, ink, 14)
  box(pixels, 25, 25, 1150, 580, paper, 12)
  drawText(pixels, 'DEPARTMENT OF AMBIENT MEAT', 600, 88, 48, ink, {align:'center',letterSpacing:2})
  for (const x of [180,1020]) drawTwinkle(pixels,x,70,18,ink,1)
  box(pixels, 65, 111, 1070, 4, ink)
  box(pixels, 65, 135, 358, 352, ink, 18)
  box(pixels, 70, 140, 348, 292, foil, 14)
  const map = (x:number,y:number) => ({x:95+x*1.49,y:137+y*1.49})
  for(const [path,fill,stroke,width] of mascot(key)) {
    const shape = parseSvgSubpaths(path,map)
    if(fill !== 'none') fillEdges(pixels,subpathsToFillEdges(shape),hex(fill))
    if(stroke && width) fillEdges(pixels,subpathsToStrokeEdges(shape,width*1.49),hex(stroke))
  }
  drawText(pixels,theme.mark,244,470,27,paper,{align:'center',letterSpacing:3})
  const handle = sanitizeForFont(cert.handle,'meatbag')
  drawText(pixels, 'REGISTERED SPECIMEN', 795,174,23,ink,{align:'center',letterSpacing:3})
  drawText(pixels,handle,795,278,fitFontSize(handle,655,104,22),ink,{align:'center'})
  drawText(pixels,'is made of meat.',795,340,55,ink,{align:'center'})
  drawTiltedStamp(pixels,795,419,grades[level].toUpperCase(),44,-5,level===0?ink:hex('#923729'))
  drawDashedHLine(pixels,65,1135,506,3,12,10,ink)
  const count = cert.totalBoops ?? 1
  const detail = serial(cert)+'   ·   '+theme.name+' edition   ·   '+count+(count===1?' boop':' boops')+
    (cert.bestReflexMs!=null?'   ·   Best '+formatSeconds(cert.bestReflexMs):'')
  drawText(pixels,detail,69,544,fitFontSize(detail,904,26,16),ink)
  drawText(pixels,'ismadeofmeat.com/'+handle,69,581,29,ink)
  for(let x=981; x<1129; x+=19) {
    box(pixels,x,526,4,56,ink)
    box(pixels,x+6,526,2,56,ink)
    box(pixels,x+11,526,6,56,ink)
  }
  return encodeRgbPng(pixels)
}

function drawCosmicPanel(pixels: Uint8Array, x: number, y: number, w: number, h: number): void {
  const rx = 26
  const shadowCol = hex('#161136')
  const panelFill = hex('#261d58')
  const panelBorder = hex('#9986d5')
  const bevelDark = hex('#42337c')
  const e = new EdgeBuffer()

  drawSoftGlow(pixels, 600, 325, 530, 315, hex('#0d0824'), 0.48)

  // Solid 3D bottom drop shadow
  e.addRoundRect(x, y + 10, w, h, rx)
  fillEdges(pixels, e, shadowCol)

  // Outer dark casing stroke
  e.clear()
  e.addRoundRect(x - 4, y - 4, w + 8, h + 8, rx + 4)
  fillEdges(pixels, e, shadowCol)

  // Main cosmic panel fill + bottom inner bevel
  e.clear()
  e.addRoundRect(x, y, w, h, rx)
  fillEdges(pixels, e, bevelDark)

  e.clear()
  e.addRoundRect(x, y, w, h - 9, rx)
  fillEdges(pixels, e, panelFill)

  // Crisp inner lavender border (#9986d5)
  e.clear()
  e.addRoundRectRing(x + 3, y + 3, w - 6, h - 6, rx - 3, 3.2)
  fillEdges(pixels, e, panelBorder)
}

function drawGoldCtaButton(
  pixels: Uint8Array,
  text: string,
  cx: number,
  btnY: number,
  btnW: number,
  btnH: number,
  maxFontSize = 27,
  letterSpacing = 0.8,
): void {
  const btnX = cx - btnW * 0.5
  const btnRx = Math.min(16, Math.round(btnH * 0.26))
  const e = new EdgeBuffer()

  // Button shadow + dark border
  e.addRoundRect(btnX - 3, btnY - 3, btnW + 6, btnH + 11, btnRx + 3)
  fillEdges(pixels, e, hex('#15122f'))

  // Bottom orange-gold bevel (#ef9d3a)
  e.clear()
  e.addRoundRect(btnX, btnY, btnW, btnH, btnRx)
  fillEdges(pixels, e, hex('#ef9d3a'))

  // Top highlight (#fff2ac)
  e.clear()
  e.addRoundRect(btnX, btnY, btnW, btnH - 6, btnRx)
  fillEdges(pixels, e, hex('#fff2ac'))

  // Main gold body (#ffdf56)
  e.clear()
  e.addRoundRect(btnX, btnY + 4, btnW, btnH - 10, Math.max(4, btnRx - 2))
  fillEdges(pixels, e, hex('#ffdf56'))

  const fontSize = fitFontSize(text, btnW - 44, maxFontSize, 17, letterSpacing / maxFontSize)
  const baselineY = btnY + btnH * 0.5 + fontSize * 0.34 - 1
  drawText(pixels, text, cx, baselineY, fontSize, hex('#241b40'), {
    align: 'center',
    letterSpacing,
  })
}

function drawGreetingRibbon(
  pixels: Uint8Array,
  rawGreeting: string,
  cx: number,
  y: number,
  h: number,
  maxPillW: number,
): void {
  const alreadyQuoted =
    (rawGreeting.startsWith('"') && rawGreeting.endsWith('"')) ||
    (rawGreeting.startsWith('\u201c') && rawGreeting.endsWith('\u201d'))
  const quoted = alreadyQuoted ? rawGreeting : `\u201c${rawGreeting}\u201d`
  const maxTextW = maxPillW - 96
  const maxSize = h >= 50 ? 25 : 23
  let fontSize = fitFontSize(quoted, maxTextW, maxSize, 17)
  let display = quoted
  if (measureText(display, fontSize) > maxTextW) {
    display = wrapTextLines(display, fontSize, maxTextW, 1)[0] ?? quoted
    fontSize = fitFontSize(display, maxTextW, fontSize, 16)
  }

  const textW = measureText(display, fontSize)
  const pillW = Math.min(maxPillW, Math.max(280, Math.round(textW + 92)))
  const pillX = cx - pillW * 0.5
  const rx = Math.round(h * 0.5)
  const midY = y + h * 0.5
  const e = new EdgeBuffer()

  // Warm holiday golden halo behind ribbon
  drawSoftGlow(pixels, cx, midY, pillW * 0.54, h * 0.92, hex('#ffdf56'), 0.16)

  // Drop shadow
  e.addRoundRect(pillX, y + 4, pillW, h, rx)
  fillEdges(pixels, e, hex('#130b2f'), 0.65)

  // Festive royal-plum-crimson ribbon fill
  const ribbonGrad = verticalGradient(y, y + h, [hex('#4b1c58'), hex('#321549')])
  e.clear()
  e.addRoundRect(pillX, y, pillW, h, rx)
  fillEdges(pixels, e, ribbonGrad)

  // Crisp gold border + fine inner highlight hairline
  e.clear()
  e.addRoundRectRing(pillX + 1.3, y + 1.3, pillW - 2.6, h - 2.6, rx - 1.3, 2.5)
  fillEdges(pixels, e, hex('#ffdf56'))

  e.clear()
  e.addRoundRectRing(pillX + 5, y + 5, pillW - 10, h - 10, Math.max(4, rx - 5), 1.1)
  fillEdges(pixels, e, hex('#fff3c4'), 0.3)

  // Flanking golden 4-point twinkles inside ribbon ends
  drawTwinkle(pixels, pillX + 24, midY, 8.2, hex('#ffdf56'), 0.95)
  drawTwinkle(pixels, pillX + pillW - 24, midY, 8.2, hex('#ffdf56'), 0.95)

  drawText(pixels, display, cx, midY + fontSize * 0.34, fontSize, hex('#fff8df'), {
    align: 'center',
    shadowColor: hex('#150f33'),
    shadowDy: 2,
  })
}

const DUEL_PANEL_BASE_CACHE: (Uint8Array | undefined)[] = [undefined, undefined]

function getDuelPanelBase(holiday: boolean): Uint8Array {
  const key = holiday ? 1 : 0
  const hit = DUEL_PANEL_BASE_CACHE[key]
  if (hit) return hit
  const pixels = (holiday ? getHolidaySky() : getCosmicSky()).slice()
  drawCosmicPanel(pixels, 140, 46, 920, 538)
  DUEL_PANEL_BASE_CACHE[key] = pixels
  return pixels
}

export function renderDuelOgPng(duel: Duel, _now = Date.now()): Uint8Array {
  const cream = hex('#fff8df')
  const gold = hex('#ffdf56')
  const lavender = hex('#e3d8ff')
  const mint = hex('#84f4bf')
  const cyan = hex('#64ffe3')
  const textShadow = hex('#150f33')
  const senderName = sanitizeForFont(duel.name, 'Someone').slice(0, 28)
  const senderStyle = validStyle(duel.sender?.style)
  const replyStyle = duel.reply ? validStyle(duel.reply.style) : null
  const senderReflex = formatSeconds(duel.sender?.ms ?? 0)
  const cleanGreeting = !duel.card && duel.greeting ? sanitizeForFont(duel.greeting, '').slice(0, 74) : ''
  const isFestive =
    cleanGreeting.length > 0 || senderStyle === 'santa' || replyStyle === 'santa'

  const pixels = getDuelPanelBase(isFestive).slice()

  // --------------------------------------------------------------------------
  // State 2: Mutual Boop (duel.reply present)
  // --------------------------------------------------------------------------
  if (duel.reply) {
    const finalReplyStyle = replyStyle ?? 'cat'
    const replyReflex = formatSeconds(duel.reply.ms)
    const hasGreeting = cleanGreeting.length > 0

    drawText(pixels, 'TWO OF THEM?!', 600, hasGreeting ? 90 : 100, hasGreeting ? 21 : 23, lavender, {
      align: 'center',
      letterSpacing: 2.2,
    })

    const titleSize = hasGreeting ? 52 : 58
    const titleY = hasGreeting ? 146 : 164
    drawRichCenteredLine(
      pixels,
      [
        { text: 'MUTUAL ', color: mint, letterSpacing: 1 },
        { text: 'BOOP!', color: gold, letterSpacing: 1 },
      ],
      600,
      titleY,
      titleSize,
      textShadow,
      5,
    )
    drawTwinkle(pixels, hasGreeting ? 364 : 345, titleY - 18, 11, gold, 0.95)
    drawTwinkle(pixels, hasGreeting ? 836 : 855, titleY - 18, 11, gold, 0.95)

    if (hasGreeting) {
      drawGreetingRibbon(pixels, cleanGreeting, 600, 164, 46, 824)
    }

    // Left & Right player cards
    const replyLabel = sanitizeForFont(duel.replyName ?? '', 'Friend').slice(0, 28)
    const cards: readonly [number, Style, string, string][] = [
      [196, senderStyle, senderName, senderReflex],
      [674, finalReplyStyle, replyLabel, replyReflex],
    ]
    const cardW = 330
    const cardH = hasGreeting ? 258 : 276
    const cardY = hasGreeting ? 228 : 198
    const e = new EdgeBuffer()

    for (const [cx0, toyStyle, label, reflex] of cards) {
      e.clear()
      e.addRoundRect(cx0, cardY + 5, cardW, cardH, 20)
      fillEdges(pixels, e, hex('#161036'), 0.85)

      e.clear()
      e.addRoundRect(cx0, cardY, cardW, cardH, 20)
      fillEdges(pixels, e, hex(cx0 < 600 ? '#126588' : '#952e69'))

      e.clear()
      e.addRoundRectRing(cx0 + 1.5, cardY + 1.5, cardW - 3, cardH - 3, 18.5, 2.4)
      fillEdges(pixels, e, hex('#7d6bc4'))

      const midX = cx0 + cardW * 0.5
      const toyCy = cardY + (hasGreeting ? 80 : 88)
      drawSoftGlow(pixels, midX, toyCy + 2, 95, 70, hex('#6c52c4'), 0.22)
      drawToy(pixels, toyStyle, midX, toyCy, hasGreeting ? 128 : 134, hasGreeting ? 100 : 106)

      const nameSize = fitFontSize(label, cardW - 36, hasGreeting ? 31 : 33, 20)
      drawText(pixels, label, midX, cardY + (hasGreeting ? 180 : 194), nameSize, cream, {
        align: 'center',
        shadowColor: textShadow,
        shadowDy: 3,
      })

      // Reflex mini-pill inside player card
      const pillW = 132
      const pillH = hasGreeting ? 40 : 42
      const pillY = cardY + (hasGreeting ? 198 : 214)
      e.clear()
      e.addRoundRect(midX - pillW * 0.5, pillY, pillW, pillH, 12)
      fillEdges(pixels, e, hex('#2a2060'))
      e.clear()
      e.addRoundRectRing(midX - pillW * 0.5, pillY, pillW, pillH, 12, 1.8)
      fillEdges(pixels, e, hex('#6553ab'))

      drawText(pixels, reflex, midX, pillY + (hasGreeting ? 28 : 30), hasGreeting ? 24 : 26, gold, {
        align: 'center',
      })
    }

    box(pixels,526,cardY+cardH*.5-3,148,6,cream)
    drawHeartSeparator(pixels, 600, cardY + cardH * 0.5)

    drawRichCenteredLine(
      pixels,
      [
        { text: 'Two meatbags, one tiny corner of the internet  \u00b7  ', color: lavender },
        { text: 'botscantboop.com', color: gold },
      ],
      600,
      hasGreeting ? 540 : 534,
      hasGreeting ? 22 : 23,
    )

    return encodeRgbPng(pixels)
  }

  // --------------------------------------------------------------------------
  // State 3: Bot Note (duel.note present)
  // --------------------------------------------------------------------------
  if (typeof duel.note === 'string' && duel.note.length > 0) {
    drawText(pixels, 'THE BOT SLOT', 600, 96, 23, cyan, {
      align: 'center',
      letterSpacing: 2.4,
    })

    drawBotIcon(pixels, 600, 166, 92)

    drawText(pixels, 'A BOT REPLIED!', 600, 268, 54, gold, {
      align: 'center',
      letterSpacing: 0.8,
      shadowColor: textShadow,
      shadowDy: 5,
    })

    // Cream note box (#fff1df with #21183f ink)
    const boxX = 196
    const boxY = 296
    const boxW = 808
    const boxH = 180
    const noteInk = hex('#21183f')
    const e = new EdgeBuffer()

    e.addRoundRect(boxX, boxY + 6, boxW, boxH, 18)
    fillEdges(pixels, e, hex('#161036'))

    e.clear()
    e.addRoundRect(boxX, boxY, boxW, boxH, 18)
    fillEdges(pixels, e, hex('#fff1df'))

    e.clear()
    e.addRoundRectRing(boxX, boxY, boxW, boxH, 18, 3)
    fillEdges(pixels, e, hex('#181136'))

    const cleanNote = sanitizeForFont(duel.note, 'Beep boop.')
    let noteFontSize = 34
    let lines = wrapTextLines(cleanNote, noteFontSize, boxW - 76, 2)
    if (lines.length === 2 && cleanNote.length > 36) {
      noteFontSize = 31
      lines = wrapTextLines(cleanNote, noteFontSize, boxW - 76, 2)
    }

    const lineGap = 42
    const blockMidY = boxY + boxH * 0.5
    if (lines.length <= 1) {
      const text = lines[0] ?? 'Beep boop.'
      drawText(pixels, text, 600, blockMidY + noteFontSize * 0.34, noteFontSize, noteInk, {
        align: 'center',
      })
    } else {
      drawText(
        pixels,
        lines[0],
        600,
        blockMidY - lineGap * 0.5 + noteFontSize * 0.34,
        noteFontSize,
        noteInk,
        { align: 'center' },
      )
      drawText(
        pixels,
        lines[1],
        600,
        blockMidY + lineGap * 0.5 + noteFontSize * 0.34,
        noteFontSize,
        noteInk,
        { align: 'center' },
      )
    }

    drawRichCenteredLine(
      pixels,
      [
        { text: 'Clean, dry silicon  \u00b7  ', color: lavender },
        { text: 'botscantboop.com', color: cyan },
      ],
      600,
      534,
      24,
    )

    return encodeRgbPng(pixels)
  }

  // --------------------------------------------------------------------------
  // Airmail postcard
  const blue = hex('#203555'), red = hex('#b63243'), paper = hex('#fff7db')
  box(pixels,38,32,1124,566,paper,6)
  for (let i=0; i<22; i++) {
    for (const y of [32,582]) box(pixels,48+i*51,y,35,16,i%2 ? blue:red)
  }
  drawText(pixels,'INTERSTELLAR POST',94,114,30,blue,{letterSpacing:4})
  box(pixels, 855,80,236,235,blue,4)
  box(pixels, 862,87,222,221,hex('#a5e6ea'))
  drawToy(pixels,senderStyle,973,184,194,155)
  drawText(pixels,'1 BOOP',973,289,26,blue,{align:'center',letterSpacing:3})
  if (duel.card) {
    const from = 'From ' + senderName
    drawText(pixels,'A card for you!',90,243,96,red)
    drawText(pixels,from,95,311,fitFontSize(from,710,51,20),blue)
    drawDashedHLine(pixels,95,1095,360,3,14,9,blue)
    drawHeartSeparator(pixels, 600, 360)
    drawText(pixels,'Open your card & boop back',600,471,58,blue,{align:'center'})
    drawText(pixels,'BOTSCANTBOOP.COM',600,540,27,red,{align:'center',letterSpacing:2})
    return encodeRgbPng(pixels)
  }
  const headline = senderName + ' booped!'
  drawText(pixels,headline,90,218,fitFontSize(headline,715,82,22),red)
  drawText(pixels,'Your turn.',90,300,82,red)
  drawDashedHLine(pixels,95,1095,340,3,14,9,blue)
  const message = cleanGreeting || 'Can you beat my time?'
  const lines = wrapTextLines(message,38,990,2)
  lines.forEach((line,i)=>drawText(pixels,line,95,lines.length===1?432:408+i*48,38,blue))
  drawText(pixels,'BOOP TIME    '+senderReflex,95,540,27,blue,{letterSpacing:1})
  drawText(pixels,'BOTSCANTBOOP.COM',1095,540,27,red,{align:'right',letterSpacing:1})
  return encodeRgbPng(pixels)
}

let cachedGroupPanelBase: Uint8Array | null = null

function getGroupPanelBase(): Uint8Array {
  if (cachedGroupPanelBase) return cachedGroupPanelBase
  const pixels = new Uint8Array(WIDTH * HEIGHT * 3)
  box(pixels,0,0,WIDTH,HEIGHT,hex('#091e2c'))
  const grid = hex('#113445')
  for(let x=0;x<WIDTH;x+=28) box(pixels,x,0,1,HEIGHT,grid)
  for(let y=0;y<HEIGHT;y+=28) box(pixels,0,y,WIDTH,1,grid)
  const frame = new EdgeBuffer()
  frame.addRoundRectRing(36,23,1128,584,16,4)
  fillEdges(pixels,frame,hex('#61d4c3'))
  cachedGroupPanelBase = pixels
  return pixels
}

export function renderGroupOgPng(group: GroupRollCall, _now = Date.now()): Uint8Array {
  const pixels = getGroupPanelBase().slice()

  const cream = hex('#fff8df')
  const gold = hex('#ffdf56')
  const lavender = hex('#7cffe3')
  const mint = hex('#61ffae')
  const softMint = hex('#d5ffeb')
  const cyan = hex('#64ffe3')
  const textShadow = hex('#150f33')
  const darkInk = hex('#241b40')

  const style = validStyle(group.style)
  const hostName = sanitizeForFont(group.hostName, 'Friends').slice(0, 22)
  const rawTitle = sanitizeForFont(group.title, `${hostName}'s Race`).slice(0, 48)
  const cleanGreeting = group.greeting ? sanitizeForFont(group.greeting, '').slice(0, 74) : ''
  const hasGreeting = cleanGreeting.length > 0

  const entries = Array.isArray(group.entries) ? group.entries : []
  const boops = entries.filter((item) => item && item.kind === 'boop')
  const bots = entries.filter((item) => item && item.kind === 'bot')
  const humanCount = boops.length
  const botCount = bots.length

  for (let i=0; i<25; i++) {
    const signal = entries[i]
    box(pixels,104+i*40,586,32,10,signal ? signal.kind==='boop'?mint:hex('#fe93c8') :hex('#285268'),2)
  }
  // Top eyebrow: "GROUP CHAT ROLL-CALL · BOTS CAN'T BOOP"
  const eyebrowText = "GROUP RACE  \u00b7  BOTS CAN'T BOOP"
  const eyebrowSize = 19
  const eyebrowW = drawText(pixels, eyebrowText, 600, 76, eyebrowSize, lavender, {
    align: 'center',
    letterSpacing: 1.8,
  })
  drawTwinkle(pixels, 600 - eyebrowW * 0.5 - 24, 69, 8.5, gold, 0.94)
  drawTwinkle(pixels, 600 + eyebrowW * 0.5 + 24, 69, 8.5, gold, 0.94)

  // Large 1-line title
  let titleText = rawTitle
  let titleSize = fitFontSize(titleText, 900, hasGreeting ? 46 : 50, 26)
  if (measureText(titleText, titleSize) > 900) {
    titleText = wrapTextLines(titleText, titleSize, 900, 1)[0] ?? rawTitle
  }
  drawText(pixels, titleText, 600, hasGreeting ? 130 : 138, titleSize, cream, {
    align: 'center',
    shadowColor: textShadow,
    shadowDy: 4,
  })

  // Optional festive greeting line
  if (hasGreeting) {
    let greetText = cleanGreeting
    const greetSize = fitFontSize(greetText, 860, 22, 16)
    if (measureText(greetText, greetSize) > 860) {
      greetText = wrapTextLines(greetText, greetSize, 860, 1)[0] ?? cleanGreeting
    }
    const gw = drawText(pixels, greetText, 600, 164, greetSize, softMint, {
      align: 'center',
      shadowColor: textShadow,
      shadowDy: 2,
    })
    drawTwinkle(pixels, 600 - gw * 0.5 - 18, 157, 6.5, gold, 0.88)
    drawTwinkle(pixels, 600 + gw * 0.5 + 18, 157, 6.5, gold, 0.88)
  }

  // Subtle horizontal header divider
  const divY = hasGreeting ? 182 : 168
  drawDashedHLine(pixels, 152, 1048, divY, 2, 10, 8, hex('#9986d5'), 0.34)

  // Two-column body
  const bodyTop = hasGreeting ? 198 : 186
  const bodyBot = 496
  const bodyH = bodyBot - bodyTop
  const leftX = 150
  const leftW = 344
  const leftMidX = leftX + leftW * 0.5
  const rightX = 520
  const rightW = 530
  const rightMidX = rightX + rightW * 0.5
  const e = new EdgeBuffer()

  const drawSubCard = (x: number, y: number, w: number, h: number) => {
    e.clear()
    e.addRoundRect(x, y + 5, w, h, 20)
    fillEdges(pixels, e, hex('#161036'), 0.85)
    e.clear()
    e.addRoundRect(x, y, w, h, 20)
    fillEdges(pixels, e, hex('#102f40'))
    e.clear()
    e.addRoundRectRing(x + 1.5, y + 1.5, w - 3, h - 3, 18.5, 2.4)
    fillEdges(pixels, e, hex('#48858f'))
  }

  // --- Left Column: Host Toy + Live Headcount Badges ---
  drawSubCard(leftX, bodyTop, leftW, bodyH)

  const toyCy = botCount > 0 ? bodyTop + 86 : bodyTop + Math.round(bodyH * 0.39)
  drawSoftGlow(pixels, leftMidX, toyCy, 108, 82, hex('#7d5ce6'), 0.28)
  drawToy(pixels, style, leftMidX, toyCy, botCount > 0 ? 156 : 176, botCount > 0 ? 128 : 144)

  // Human headcount pill (#61ffae mint)
  const humanLabel = `${humanCount} ${humanCount === 1 ? 'PLAYER' : 'PLAYERS'}`
  const badgeW = leftW - 44
  const humanH = 48
  const humanY = botCount > 0 ? bodyTop + 170 : bodyBot - 76
  drawSoftGlow(pixels, leftMidX, humanY + humanH * 0.5, badgeW * 0.5, 34, mint, 0.16)
  e.clear()
  e.addRoundRect(leftMidX - badgeW * 0.5, humanY, badgeW, humanH, 14)
  fillEdges(pixels, e, hex('#12323a'))
  e.clear()
  e.addRoundRectRing(leftMidX - badgeW * 0.5, humanY, badgeW, humanH, 14, 2.4)
  fillEdges(pixels, e, mint)
  const humanFont = fitFontSize(humanLabel, badgeW - 28, 25, 17, 0.04)
  drawText(pixels, humanLabel, leftMidX, humanY + humanH * 0.5 + humanFont * 0.34, humanFont, mint, {
    align: 'center',
    letterSpacing: 0.9,
  })

  // Optional Bot Confessed pill (#64ffe3 cyan)
  if (botCount > 0) {
    const botLabel = `${botCount} ${botCount === 1 ? 'BOT NOTE' : 'BOT NOTES'}`
    const botH = 42
    const botY = bodyTop + 232
    e.clear()
    e.addRoundRect(leftMidX - badgeW * 0.5, botY, badgeW, botH, 13)
    fillEdges(pixels, e, hex('#132b45'))
    e.clear()
    e.addRoundRectRing(leftMidX - badgeW * 0.5, botY, badgeW, botH, 13, 2.0)
    fillEdges(pixels, e, cyan)
    const botFont = fitFontSize(botLabel, badgeW - 28, 20, 15, 0.04)
    drawText(pixels, botLabel, leftMidX, botY + botH * 0.5 + botFont * 0.34, botFont, cyan, {
      align: 'center',
      letterSpacing: 0.8,
    })
  }

  // --- Right Column: Top-3 Fastest Reflex Podium ---
  drawSubCard(rightX, bodyTop, rightW, bodyH)

  const podiumHeader = 'FASTEST TIMES'
  const phW = drawText(pixels, podiumHeader, rightMidX, bodyTop + 37, 20, gold, {
    align: 'center',
    letterSpacing: 1.5,
  })
  drawTwinkle(pixels, rightMidX - phW * 0.5 - 18, bodyTop + 30, 7, gold, 0.92)
  drawTwinkle(pixels, rightMidX + phW * 0.5 + 18, bodyTop + 30, 7, gold, 0.92)
  drawDashedHLine(pixels, rightX + 26, rightX + rightW - 26, bodyTop + 52, 1.8, 7, 6, hex('#9986d5'), 0.32)

  const ranked = [...boops].sort((a, b) => {
    const am = Number.isFinite(a.ms) && a.ms >= 0 ? a.ms : Number.MAX_SAFE_INTEGER
    const bm = Number.isFinite(b.ms) && b.ms >= 0 ? b.ms : Number.MAX_SAFE_INTEGER
    if (am !== bm) return am - bm
    return (a.time ?? 0) - (b.time ?? 0)
  })
  const top3 = ranked.slice(0, 3)

  const rowX = rightX + 20
  const rowW = rightW - 40
  const rowH = 60
  const rowGap = 14
  const podiumInnerH = bodyBot - (bodyTop + 52)
  const rowsStartY = bodyTop + 52 + Math.round((podiumInnerH - (rowH * 3 + rowGap * 2)) * 0.5)

  const medalStyles: readonly {
    rowBg: RGB
    rowBorder: RGB
    rankFill: RGB
    borderW: number
  }[] = [
    { rowBg: hex('#2e2161'), rowBorder: gold, rankFill: gold, borderW: 2.5 },
    { rowBg: hex('#261d55'), rowBorder: hex('#c8c2ee'), rankFill: hex('#e4e1fa'), borderW: 1.9 },
    { rowBg: hex('#241a50'), rowBorder: hex('#e59d63'), rankFill: hex('#f2ad74'), borderW: 1.9 },
  ]

  const drawPodiumRow = (idx: number, entry: { name: string; ms: number }, y: number) => {
    const medal = medalStyles[idx] ?? medalStyles[2]
    e.clear()
    e.addRoundRect(rowX, y, rowW, rowH, 15)
    fillEdges(pixels, e, medal.rowBg)
    e.clear()
    e.addRoundRectRing(rowX + 1, y + 1, rowW - 2, rowH - 2, 14, medal.borderW)
    fillEdges(pixels, e, medal.rowBorder)

    // Rank badge (#1 / #2 / #3)
    const rankW = 50
    const rankH = 38
    const rankX = rowX + 12
    const rankY = y + (rowH - rankH) * 0.5
    e.clear()
    e.addRoundRect(rankX, rankY, rankW, rankH, 10)
    fillEdges(pixels, e, medal.rankFill)
    drawText(pixels, `#${idx + 1}`, rankX + rankW * 0.5, rankY + 27, 23, darkInk, {
      align: 'center',
    })

    // Reflex time in crisp gold pill on the right
    const timeText = formatSeconds(entry.ms)
    const timePillW = 108
    const timePillH = 38
    const timePillX = rowX + rowW - timePillW - 12
    const timePillY = y + (rowH - timePillH) * 0.5
    e.clear()
    e.addRoundRect(timePillX, timePillY, timePillW, timePillH, 11)
    fillEdges(pixels, e, gold)
    const timeFont = fitFontSize(timeText, timePillW - 16, 24, 17)
    drawText(
      pixels,
      timeText,
      timePillX + timePillW * 0.5,
      timePillY + timePillH * 0.5 + timeFont * 0.34,
      timeFont,
      darkInk,
      { align: 'center' },
    )

    // Player name cleanly fitted between rank badge and gold time pill
    const nameX = rankX + rankW + 16
    const maxNameW = timePillX - nameX - 14
    let displayName = sanitizeForFont(entry.name, 'Human').slice(0, 24)
    const nameFont = fitFontSize(displayName, maxNameW, 27, 17)
    if (measureText(displayName, nameFont) > maxNameW) {
      displayName = wrapTextLines(displayName, nameFont, maxNameW, 1)[0] ?? displayName
    }
    drawText(pixels, displayName, nameX, y + rowH * 0.5 + nameFont * 0.34, nameFont, cream, {
      align: 'left',
      shadowColor: textShadow,
      shadowDy: 2,
    })
  }

  if (boops.length >= 2) {
    for (let i = 0; i < top3.length; i++) {
      drawPodiumRow(i, top3[i], rowsStartY + i * (rowH + rowGap))
    }
    if (top3.length === 2) {
      const slotY = rowsStartY + 2 * (rowH + rowGap)
      e.clear()
      e.addRoundRect(rowX, slotY, rowW, rowH, 15)
      fillEdges(pixels, e, hex('#112633'), 0.72)
      e.clear()
      e.addRoundRectRing(rowX + 1, slotY + 1, rowW - 2, rowH - 2, 14, 1.6)
      fillEdges(pixels, e, hex('#48858f'), 0.45)
      drawText(pixels, '#3  \u00b7  Tap to claim the podium!', rightMidX, slotY + 37, 21, lavender, {
        align: 'center',
        alpha: 0.78,
      })
    }
  } else {
    // 0 or 1 human so far: show #1 if present, plus welcoming waiting card
    let waitY = rowsStartY
    let waitH = bodyBot - rowsStartY - 18
    if (top3.length === 1) {
      drawPodiumRow(0, top3[0], rowsStartY)
      waitY = rowsStartY + rowH + 16
      waitH = bodyBot - waitY - 18
    }
    e.clear()
    e.addRoundRect(rowX, waitY, rowW, waitH, 16)
    fillEdges(pixels, e, hex('#102f40'), 0.85)
    e.clear()
    e.addRoundRectRing(rowX + 1, waitY + 1, rowW - 2, waitH - 2, 15, 2)
    fillEdges(pixels, e, hex('#48858f'), 0.55)

    const waitMidY = waitY + waitH * 0.5
    drawText(pixels, 'Waiting for friends to boop!', rightMidX, waitMidY - 4, 26, cream, {
      align: 'center',
      shadowColor: textShadow,
      shadowDy: 2,
    })
    drawText(
      pixels,
      top3.length === 1 ? 'Tap below to beat #1 on the board!' : 'Tap below to claim #1!',
      rightMidX,
      waitMidY + 28,
      19,
      lavender,
      { align: 'center', alpha: 0.88 },
    )
  }

  // Bottom gold CTA button footer
  drawGoldCtaButton(
    pixels,
    "RACE US OR LEAVE A BOT NOTE  \u00b7  BOTSCANTBOOP.COM",
    600,
    514,
    788,
    58,
    24,
    0.7,
  )

  return encodeRgbPng(pixels)
}
