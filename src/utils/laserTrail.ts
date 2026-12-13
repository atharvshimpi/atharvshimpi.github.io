export const LASER_COLOR = '91, 191, 191'

export interface TrailPoint {
  x: number
  y: number
  age: number
}

export interface AppendTrailOptions {
  minDist: number
  maxStep: number
  maxPoints: number
}

export interface DrawTrailOptions {
  lifetimeMs: number
  maxGap: number
  maxAlpha: number
  widthScale: number
  shadowAlpha: number
  shadowBlur: number
  headBlur: number
}

/**
 * Resize a full-viewport canvas to match devicePixelRatio (capped at 2x for
 * performance) and return its logical CSS pixel dimensions.
 */
export function setupHiDPICanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): { width: number; height: number } {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = window.innerWidth
  const height = window.innerHeight

  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  return { width, height }
}

/**
 * Append a pointer sample to a trail, interpolating intermediate points along
 * fast drags so quadratic curves remain smooth, and capping total length.
 */
export function appendTrailPoint(
  points: TrailPoint[],
  x: number,
  y: number,
  opts: AppendTrailOptions
): boolean {
  const last = points[points.length - 1]
  if (last) {
    const dx = x - last.x
    const dy = y - last.y
    const distSq = dx * dx + dy * dy
    if (distSq < opts.minDist * opts.minDist) return false

    const dist = Math.sqrt(distSq)
    if (dist > opts.maxStep) {
      const steps = Math.floor(dist / opts.maxStep)
      for (let i = 1; i <= steps; i++) {
        const t = i / (steps + 1)
        points.push({ x: last.x + dx * t, y: last.y + dy * t, age: 0 })
      }
    }
  }

  points.push({ x, y, age: 0 })
  if (points.length > opts.maxPoints) {
    points.splice(0, points.length - opts.maxPoints)
  }
  return true
}

/**
 * Advance point ages by `dt` ms and drop points older than `lifetimeMs`.
 */
export function ageTrailPoints(
  points: TrailPoint[],
  dt: number,
  lifetimeMs: number
): void {
  for (let i = points.length - 1; i >= 0; i--) {
    points[i].age += dt
    if (points[i].age > lifetimeMs) {
      points.splice(i, 1)
    }
  }
}

/**
 * Draw a tapered glowing laser trail using quadratic midpoint curves and
 * breaking paths across large cursor jumps.
 */
export function drawLaserTrail(
  ctx: CanvasRenderingContext2D,
  points: TrailPoint[],
  opts: DrawTrailOptions
): void {
  if (points.length === 0) return

  const head = points[points.length - 1]
  const headLife = 1 - head.age / opts.lifetimeMs
  if (headLife <= 0) return

  if (points.length >= 2) {
    const segments = 6
    for (let pass = 0; pass < segments; pass++) {
      const startIdx = Math.floor((pass / segments) * points.length)
      if (startIdx >= points.length - 1) continue

      const passFrac = (pass + 1) / segments
      const slice = points.slice(startIdx)
      if (slice.length < 2) continue

      ctx.strokeStyle = `rgba(${LASER_COLOR}, ${headLife * passFrac * opts.maxAlpha})`
      ctx.lineWidth = 1.5 + passFrac * opts.widthScale
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.shadowColor = `rgba(${LASER_COLOR}, ${headLife * opts.shadowAlpha})`
      ctx.shadowBlur = opts.shadowBlur * passFrac

      ctx.beginPath()
      ctx.moveTo(slice[0].x, slice[0].y)

      for (let i = 1; i < slice.length; i++) {
        const prev = slice[i - 1]
        const curr = slice[i]
        const dx = curr.x - prev.x
        const dy = curr.y - prev.y

        if (Math.sqrt(dx * dx + dy * dy) > opts.maxGap) {
          ctx.stroke()
          ctx.beginPath()
          ctx.moveTo(curr.x, curr.y)
          continue
        }

        if (i < slice.length - 1) {
          const next = slice[i + 1]
          const mx = (curr.x + next.x) / 2
          const my = (curr.y + next.y) / 2
          ctx.quadraticCurveTo(curr.x, curr.y, mx, my)
        } else {
          ctx.lineTo(curr.x, curr.y)
        }
      }
      ctx.stroke()
    }
  }

  ctx.beginPath()
  ctx.arc(head.x, head.y, 4, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(${LASER_COLOR}, ${headLife})`
  ctx.shadowColor = `rgba(${LASER_COLOR}, 1)`
  ctx.shadowBlur = opts.headBlur
  ctx.fill()
  ctx.shadowBlur = 0
}
