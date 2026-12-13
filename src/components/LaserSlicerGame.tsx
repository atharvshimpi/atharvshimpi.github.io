import { useEffect, useRef, useState, useCallback } from 'react'
import {
  setupHiDPICanvas,
  appendTrailPoint,
  ageTrailPoints,
  drawLaserTrail,
  type TrailPoint,
} from '../utils/laserTrail'

// ── CONSTANTS ─────────────────────────────────────────────────
const LIVES = 3
const TRAIL_LIFETIME_MS = 650
const ACTIVE_BLADE_MS = 80
const MAX_TRAIL = 60
const MIN_DIST = 4
const MAX_GAP = 80
const LASER_HIT_PAD = 6
const PARTICLE_GRAVITY = 430 // px/s^2
const HUD_HEIGHT = 60
const MAX_SHAPES = 14
const MAX_PARTICLES = 40

type ShapeKind = 'circle' | 'square' | 'triangle'

interface Shape {
  id: number
  kind: ShapeKind
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  color: string
  rotation: number
  rotSpeed: number
  sliced: boolean
  hasEntered: boolean
}

interface SliceParticle {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  color: string
  kind: ShapeKind
  alpha: number
  rotation: number
  rotSpeed: number
  half: 'top' | 'bottom'
}

const SHAPE_COLORS = [
  '#5BBFBF', '#8ED8D8', '#E08080',
  '#80C8A0', '#C8A080', '#A080C8',
]

const SHAPE_KINDS: ShapeKind[] = ['circle', 'square', 'triangle']

let nextId = 1

// ── GEOMETRY HELPERS ──────────────────────────────────────────
function pointToSegmentDistSq(
  px: number, py: number,
  ax: number, ay: number,
  bx: number, by: number
): number {
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) {
    const ex = px - ax
    const ey = py - ay
    return ex * ex + ey * ey
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq))
  const cx = ax + t * dx - px
  const cy = ay + t * dy - py
  return cx * cx + cy * cy
}

function pointInPolygon(
  px: number, py: number,
  verts: readonly [number, number][]
): boolean {
  let inside = false
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const [xi, yi] = verts[i]
    const [xj, yj] = verts[j]
    const intersects =
      (yi > py) !== (yj > py) &&
      px < ((xj - xi) * (py - yi)) / (yj - yi) + xi
    if (intersects) inside = !inside
  }
  return inside
}

function orient(
  ax: number, ay: number,
  bx: number, by: number,
  cx: number, cy: number
): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
}

function onSegment(
  ax: number, ay: number,
  bx: number, by: number,
  px: number, py: number
): boolean {
  return (
    px >= Math.min(ax, bx) && px <= Math.max(ax, bx) &&
    py >= Math.min(ay, by) && py <= Math.max(ay, by)
  )
}

function segmentsIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number
): boolean {
  const o1 = orient(ax, ay, bx, by, cx, cy)
  const o2 = orient(ax, ay, bx, by, dx, dy)
  const o3 = orient(cx, cy, dx, dy, ax, ay)
  const o4 = orient(cx, cy, dx, dy, bx, by)

  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) &&
      ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) {
    return true
  }
  if (o1 === 0 && onSegment(ax, ay, bx, by, cx, cy)) return true
  if (o2 === 0 && onSegment(ax, ay, bx, by, dx, dy)) return true
  if (o3 === 0 && onSegment(cx, cy, dx, dy, ax, ay)) return true
  if (o4 === 0 && onSegment(cx, cy, dx, dy, bx, by)) return true
  return false
}

function segmentIntersectsPolygon(
  ax: number, ay: number,
  bx: number, by: number,
  verts: readonly [number, number][],
  pad: number
): boolean {
  if (pointInPolygon(ax, ay, verts) || pointInPolygon(bx, by, verts)) {
    return true
  }
  const padSq = pad * pad
  for (let i = 0; i < verts.length; i++) {
    const [x1, y1] = verts[i]
    const [x2, y2] = verts[(i + 1) % verts.length]
    if (segmentsIntersect(ax, ay, bx, by, x1, y1, x2, y2)) return true
    if (
      pointToSegmentDistSq(ax, ay, x1, y1, x2, y2) <= padSq ||
      pointToSegmentDistSq(bx, by, x1, y1, x2, y2) <= padSq ||
      pointToSegmentDistSq(x1, y1, ax, ay, bx, by) <= padSq
    ) {
      return true
    }
  }
  return false
}

function segmentIntersectsShape(
  ax: number, ay: number,
  bx: number, by: number,
  shape: Shape
): boolean {
  const cos = Math.cos(-shape.rotation)
  const sin = Math.sin(-shape.rotation)
  const dax = ax - shape.x
  const day = ay - shape.y
  const dbx = bx - shape.x
  const dby = by - shape.y

  const lax = dax * cos - day * sin
  const lay = dax * sin + day * cos
  const lbx = dbx * cos - dby * sin
  const lby = dbx * sin + dby * cos

  if (shape.kind === 'circle') {
    const r = shape.radius + LASER_HIT_PAD
    return pointToSegmentDistSq(0, 0, lax, lay, lbx, lby) <= r * r
  }

  const s = shape.radius
  if (shape.kind === 'square') {
    const verts: [number, number][] = [
      [-s, -s],
      [s, -s],
      [s, s],
      [-s, s],
    ]
    return segmentIntersectsPolygon(lax, lay, lbx, lby, verts, LASER_HIT_PAD)
  }

  const verts: [number, number][] = [
    [0, -s],
    [s * 0.87, s * 0.5],
    [-s * 0.87, s * 0.5],
  ]
  return segmentIntersectsPolygon(lax, lay, lbx, lby, verts, LASER_HIT_PAD)
}

// ── DRAW HELPERS ──────────────────────────────────────────────
function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: Shape,
  alpha = 1
) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(shape.x, shape.y)
  ctx.rotate(shape.rotation)
  ctx.fillStyle = shape.color
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 1.5
  ctx.shadowColor = shape.color
  ctx.shadowBlur = 12

  if (shape.kind === 'circle') {
    ctx.beginPath()
    ctx.arc(0, 0, shape.radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  } else if (shape.kind === 'square') {
    const s = shape.radius
    ctx.beginPath()
    ctx.roundRect(-s, -s, s * 2, s * 2, 6)
    ctx.fill()
    ctx.stroke()
  } else {
    const s = shape.radius
    ctx.beginPath()
    ctx.moveTo(0, -s)
    ctx.lineTo(s * 0.87, s * 0.5)
    ctx.lineTo(-s * 0.87, s * 0.5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
}

function drawHalf(
  ctx: CanvasRenderingContext2D,
  p: SliceParticle,
) {
  ctx.save()
  ctx.globalAlpha = p.alpha
  ctx.translate(p.x, p.y)
  ctx.rotate(p.rotation)
  ctx.fillStyle = p.color
  ctx.shadowColor = p.color
  ctx.shadowBlur = 8

  const s = p.radius
  ctx.beginPath()
  if (p.half === 'top') {
    ctx.rect(-s, -s, s * 2, s)
  } else {
    ctx.rect(-s, 0, s * 2, s)
  }
  ctx.clip()

  if (p.kind === 'circle') {
    ctx.beginPath()
    ctx.arc(0, 0, s, 0, Math.PI * 2)
    ctx.fill()
  } else if (p.kind === 'square') {
    ctx.beginPath()
    ctx.roundRect(-s, -s, s * 2, s * 2, 6)
    ctx.fill()
  } else {
    ctx.beginPath()
    ctx.moveTo(0, -s)
    ctx.lineTo(s * 0.87, s * 0.5)
    ctx.lineTo(-s * 0.87, s * 0.5)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

// ── COMPONENT ─────────────────────────────────────────────────
interface LaserSlicerGameProps {
  isOpen: boolean
  onClose: () => void
}

type GameState = 'countdown' | 'playing' | 'gameover'

export default function LaserSlicerGame({ isOpen, onClose }: LaserSlicerGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<{
    shapes: Shape[]
    particles: SliceParticle[]
    trail: TrailPoint[]
    score: number
    lives: number
    gameState: GameState
    countdown: number
    spawnTimer: number
    spawnInterval: number
    speedMult: number
    diffTimer: number
    activeTouchId: number | null
    lastPointer: { x: number; y: number } | null
    lastTime: number
    animId: number
    viewport: { width: number; height: number }
  }>({
    shapes: [], particles: [], trail: [],
    score: 0, lives: LIVES,
    gameState: 'countdown', countdown: 3,
    spawnTimer: 0, spawnInterval: 1800,
    speedMult: 1, diffTimer: 0,
    activeTouchId: null, lastPointer: null, lastTime: 0,
    animId: 0,
    viewport: { width: 800, height: 600 },
  })

  const [sessionId, setSessionId] = useState(0)
  const [displayScore, setDisplayScore] = useState(0)
  const [displayLives, setDisplayLives] = useState(LIVES)
  const [displayState, setDisplayState] = useState<GameState>('countdown')
  const [displayCountdown, setDisplayCountdown] = useState(3)
  const [isCoarsePointer, setIsCoarsePointer] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  )

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)')
    const onChange = (e: MediaQueryListEvent) => setIsCoarsePointer(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const spawnShape = useCallback(() => {
    const s = stateRef.current
    if (s.shapes.length >= MAX_SHAPES) return
    const { width, height } = s.viewport
    const kind = SHAPE_KINDS[Math.floor(Math.random() * SHAPE_KINDS.length)]
    const color = SHAPE_COLORS[Math.floor(Math.random() * SHAPE_COLORS.length)]
    const radius = 28 + Math.random() * 20
    const edge = Math.floor(Math.random() * 4)

    let x = 0
    let y = 0
    if (edge === 0) {
      x = Math.random() * width
      y = -radius
    } else if (edge === 1) {
      x = width + radius
      y = HUD_HEIGHT + Math.random() * Math.max(100, height - HUD_HEIGHT)
    } else if (edge === 2) {
      x = Math.random() * width
      y = height + radius
    } else {
      x = -radius
      y = HUD_HEIGHT + Math.random() * Math.max(100, height - HUD_HEIGHT)
    }

    // Aim toward the middle 60% of the playfield so corner spawns stay sliceable
    const targetX = width * (0.2 + Math.random() * 0.6)
    const targetY = Math.max(HUD_HEIGHT + 40, height * (0.2 + Math.random() * 0.6))
    const dx = targetX - x
    const dy = targetY - y
    const dist = Math.hypot(dx, dy) || 1
    const speed = (150 + Math.random() * 90) * s.speedMult

    s.shapes.push({
      id: nextId++,
      kind,
      x,
      y,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      radius,
      color,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.4,
      sliced: false,
      hasEntered: false,
    })
  }, [])

  const sliceAlongSegment = useCallback(
    (ax: number, ay: number, bx: number, by: number) => {
      const s = stateRef.current
      for (let si = s.shapes.length - 1; si >= 0; si--) {
        const shape = s.shapes[si]
        if (shape.sliced) continue
        if (!segmentIntersectsShape(ax, ay, bx, by, shape)) {
          continue
        }

        shape.sliced = true
        s.score += 10
        setDisplayScore(s.score)

        const spread = 120 + Math.random() * 120
        ;(['top', 'bottom'] as const).forEach((half) => {
          const dy = half === 'top' ? -spread : spread
          s.particles.push({
            id: nextId++,
            x: shape.x,
            y: shape.y,
            vx: shape.vx + (Math.random() - 0.5) * 120,
            vy: shape.vy + dy,
            radius: shape.radius,
            color: shape.color,
            kind: shape.kind,
            alpha: 1,
            rotation: shape.rotation,
            rotSpeed: shape.rotSpeed * 2,
            half,
          })
        })
        if (s.particles.length > MAX_PARTICLES) {
          s.particles.splice(0, s.particles.length - MAX_PARTICLES)
        }
        s.shapes.splice(si, 1)
      }
    },
    []
  )

  useEffect(() => {
    if (!isOpen) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const s = stateRef.current
    s.shapes = []
    s.particles = []
    s.trail = []
    s.score = 0
    s.lives = LIVES
    s.gameState = 'countdown'
    s.countdown = 3
    s.spawnTimer = 0
    s.spawnInterval = 1800
    s.speedMult = 1
    s.diffTimer = 0
    s.activeTouchId = null
    s.lastPointer = null
    s.lastTime = performance.now()
    setDisplayScore(0)
    setDisplayLives(LIVES)
    setDisplayState('countdown')
    setDisplayCountdown(3)

    function resize() {
      if (!canvas || !ctx) return
      s.viewport = setupHiDPICanvas(canvas, ctx)
    }
    resize()
    window.addEventListener('resize', resize)

    // ── COUNTDOWN ──────────────────────────────────────────────
    const countdownInterval = window.setInterval(() => {
      s.countdown -= 1
      if (s.countdown <= 0) {
        window.clearInterval(countdownInterval)
        s.gameState = 'playing'
        s.lastTime = performance.now()
        setDisplayState('playing')
      } else {
        setDisplayCountdown(s.countdown)
      }
    }, 1000)

    // ── GAME LOOP ──────────────────────────────────────────────
    function loop(now: number) {
      if (!canvas || !ctx) return
      const dt = Math.min(Math.max(now - s.lastTime, 0), 50)
      const dtSec = dt / 1000
      s.lastTime = now

      const { width, height } = s.viewport
      ctx.clearRect(0, 0, width, height)

      if (s.gameState === 'countdown') {
        ageTrailPoints(s.trail, dt, TRAIL_LIFETIME_MS)
        drawLaserTrail(ctx, s.trail, {
          lifetimeMs: TRAIL_LIFETIME_MS,
          maxGap: MAX_GAP,
          maxAlpha: 0.4,
          widthScale: 3,
          shadowAlpha: 0.7,
          shadowBlur: 10,
          headBlur: 18,
        })
      } else if (s.gameState === 'playing') {
        // Difficulty ramp every 15s
        s.diffTimer += dt
        if (s.diffTimer > 15000) {
          s.diffTimer = 0
          s.speedMult = Math.min(s.speedMult + 0.25, 3)
          s.spawnInterval = Math.max(s.spawnInterval - 150, 700)
        }

        // Spawn shapes
        s.spawnTimer += dt
        if (s.spawnTimer >= s.spawnInterval) {
          s.spawnTimer = 0
          spawnShape()
        }

        // Update shapes
        for (let i = s.shapes.length - 1; i >= 0; i--) {
          const sh = s.shapes[i]
          sh.x += sh.vx * dtSec
          sh.y += sh.vy * dtSec
          sh.rotation += sh.rotSpeed * dtSec

          if (
            sh.x >= 0 && sh.x <= width &&
            sh.y >= HUD_HEIGHT && sh.y <= height
          ) {
            sh.hasEntered = true
          }

          const margin = sh.radius + 10
          const outOfBounds =
            sh.x < -margin || sh.x > width + margin ||
            sh.y < -margin || sh.y > height + margin

          if (sh.hasEntered && outOfBounds) {
            s.shapes.splice(i, 1)
            s.lives -= 1
            setDisplayLives(s.lives)
            if (s.lives <= 0) {
              s.gameState = 'gameover'
              s.activeTouchId = null
              s.lastPointer = null
              setDisplayState('gameover')
            }
          } else if (!sh.hasEntered) {
            const outerMargin = margin + 120
            if (
              sh.x < -outerMargin || sh.x > width + outerMargin ||
              sh.y < -outerMargin || sh.y > height + outerMargin
            ) {
              s.shapes.splice(i, 1)
            }
          }
        }

        // Update particles
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const p = s.particles[i]
          p.x += p.vx * dtSec
          p.y += p.vy * dtSec
          p.vy += PARTICLE_GRAVITY * dtSec
          p.alpha -= dt / 600
          p.rotation += p.rotSpeed * dtSec
          if (p.alpha <= 0) s.particles.splice(i, 1)
        }

        ageTrailPoints(s.trail, dt, TRAIL_LIFETIME_MS)

        // Slice against active fresh trail segments so moving shapes entering the beam cut cleanly
        if (s.shapes.length > 0 && s.trail.length > 0) {
          for (let i = 1; i < s.trail.length; i++) {
            const p1 = s.trail[i - 1]
            const p2 = s.trail[i]
            if (p1.age > ACTIVE_BLADE_MS && p2.age > ACTIVE_BLADE_MS) continue
            if (Math.hypot(p2.x - p1.x, p2.y - p1.y) > MAX_GAP) continue
            sliceAlongSegment(p1.x, p1.y, p2.x, p2.y)
          }
        }

        s.shapes.forEach((sh) => drawShape(ctx, sh))
        s.particles.forEach((p) => drawHalf(ctx, p))
        drawLaserTrail(ctx, s.trail, {
          lifetimeMs: TRAIL_LIFETIME_MS,
          maxGap: MAX_GAP,
          maxAlpha: 0.4,
          widthScale: 3,
          shadowAlpha: 0.7,
          shadowBlur: 10,
          headBlur: 18,
        })
      }

      s.animId = requestAnimationFrame(loop)
    }
    s.animId = requestAnimationFrame(loop)

    // ── INPUT HELPERS ─────────────────────────────────────────
    function isButtonTarget(target: EventTarget | null): boolean {
      return Boolean((target as HTMLElement | null)?.closest('button'))
    }

    function stopDrawing() {
      s.activeTouchId = null
      s.lastPointer = null
    }

    function advanceLaser(x: number, y: number, resetTrail = false) {
      if (resetTrail) {
        s.trail = []
      }
      const prev = s.lastPointer
      if (s.gameState === 'playing') {
        if (prev) {
          sliceAlongSegment(prev.x, prev.y, x, y)
        } else {
          sliceAlongSegment(x, y, x, y)
        }
      }
      s.lastPointer = { x, y }
      appendTrailPoint(s.trail, x, y, {
        minDist: MIN_DIST,
        maxStep: 14,
        maxPoints: MAX_TRAIL,
      })
    }

    // ── INPUT: UNIFIED POINTER EVENTS ─────────────────────────
    function onContextMenu(e: MouseEvent) {
      e.preventDefault()
    }

    function onPointerDown(e: PointerEvent) {
      if (s.gameState !== 'countdown' && s.gameState !== 'playing') return
      if (isButtonTarget(e.target)) return
      if (e.pointerType === 'mouse') {
        advanceLaser(e.clientX, e.clientY)
        return
      }
      if (!e.isPrimary) return
      s.activeTouchId = e.pointerId
      s.lastPointer = null
      advanceLaser(e.clientX, e.clientY, true)
    }

    function onPointerMove(e: PointerEvent) {
      if (s.gameState !== 'countdown' && s.gameState !== 'playing') return
      if (e.pointerType === 'mouse') {
        if (isButtonTarget(e.target)) {
          s.lastPointer = null
          return
        }
        advanceLaser(e.clientX, e.clientY)
        return
      }
      if (e.pointerId !== s.activeTouchId) return
      advanceLaser(e.clientX, e.clientY)
    }

    function onPointerUpOrCancel(e: PointerEvent) {
      if (e.pointerType !== 'mouse' && e.pointerId === s.activeTouchId) {
        stopDrawing()
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }

    window.addEventListener('contextmenu', onContextMenu)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUpOrCancel)
    window.addEventListener('pointercancel', onPointerUpOrCancel)
    window.addEventListener('blur', stopDrawing)
    document.addEventListener('mouseleave', stopDrawing)
    document.addEventListener('keydown', onKeyDown)

    return () => {
      window.clearInterval(countdownInterval)
      cancelAnimationFrame(s.animId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUpOrCancel)
      window.removeEventListener('pointercancel', onPointerUpOrCancel)
      window.removeEventListener('blur', stopDrawing)
      document.removeEventListener('mouseleave', stopDrawing)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen, sessionId, onClose, sliceAlongSegment, spawnShape])

  if (!isOpen) return null

  return (
    <div
      className="slicer-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Laser Slicer game"
    >
      <canvas ref={canvasRef} className="slicer-canvas" aria-hidden="true" />

      {/* HUD */}
      <div className="slicer-hud">
        <div className="slicer-score">
          {displayScore} <span className="slicer-score-unit">pts</span>
        </div>
        <div className="slicer-lives" aria-label={`${displayLives} of ${LIVES} lives remaining`}>
          {Array.from({ length: LIVES }).map((_, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={`slicer-heart${i < displayLives ? '' : ' lost'}`}
            >
              ❤️
            </span>
          ))}
        </div>
        <button type="button" className="slicer-exit" onClick={onClose}>
          Exit
        </button>
      </div>

      {/* COUNTDOWN */}
      {displayState === 'countdown' && (
        <div className="slicer-center">
          <div className="slicer-countdown">{displayCountdown}</div>
          <div className="slicer-hint">
            {isCoarsePointer ? 'Swipe anywhere to slice' : 'Move cursor to slice'}
          </div>
        </div>
      )}

      {/* GAME OVER */}
      {displayState === 'gameover' && (
        <div className="slicer-gameover">
          <div className="slicer-gameover-title">Game Over</div>
          <div className="slicer-gameover-score">{displayScore} pts</div>
          <div className="slicer-gameover-sub">
            {displayScore >= 100
              ? 'Not bad, engineer. 🔥'
              : displayScore >= 50
                ? 'Getting warmer... ⚡'
                : 'Back to debugging, I guess. 🐛'}
          </div>
          <div className="slicer-gameover-actions">
            <button
              type="button"
              className="slicer-btn-primary"
              onClick={() => setSessionId((id) => id + 1)}
            >
              Play Again
            </button>
            <button
              type="button"
              className="slicer-btn-secondary"
              onClick={onClose}
            >
              Exit
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
