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
const MAX_TRAIL = 60
const MIN_DIST = 4
const MAX_GAP = 80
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
function segmentIntersectsCircle(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, r: number
): boolean {
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy
  const rSq = r * r

  if (lenSq === 0) {
    const px = ax - cx
    const py = ay - cy
    return px * px + py * py <= rSq
  }

  const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / lenSq))
  const closestX = ax + t * dx - cx
  const closestY = ay + t * dy - cy
  return closestX * closestX + closestY * closestY <= rSq
}

function shapeHitRadius(shape: Shape): number {
  return shape.kind === 'circle' ? shape.radius : shape.radius * 0.9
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
    isDrawing: boolean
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
    isDrawing: false, lastPointer: null, lastTime: 0,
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
        const r = shapeHitRadius(shape)
        if (!segmentIntersectsCircle(ax, ay, bx, by, shape.x, shape.y, r)) {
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
    s.isDrawing = false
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

      if (s.gameState === 'playing') {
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
              s.isDrawing = false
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
      s.isDrawing = false
      s.lastPointer = null
    }

    function beginStroke(x: number, y: number) {
      s.isDrawing = true
      s.trail = []
      s.lastPointer = { x, y }
      appendTrailPoint(s.trail, x, y, {
        minDist: MIN_DIST,
        maxStep: 14,
        maxPoints: MAX_TRAIL,
      })
      sliceAlongSegment(x, y, x, y)
    }

    function moveStroke(x: number, y: number) {
      const prev = s.lastPointer
      if (prev) {
        sliceAlongSegment(prev.x, prev.y, x, y)
      }
      s.lastPointer = { x, y }
      appendTrailPoint(s.trail, x, y, {
        minDist: MIN_DIST,
        maxStep: 14,
        maxPoints: MAX_TRAIL,
      })
    }

    // ── INPUT: MOUSE (left or right click + drag) ─────────────
    function onContextMenu(e: MouseEvent) {
      e.preventDefault()
    }

    function onMouseDown(e: MouseEvent) {
      if ((e.button !== 0 && e.button !== 2) || s.gameState !== 'playing') return
      if (isButtonTarget(e.target)) return
      beginStroke(e.clientX, e.clientY)
    }

    function onMouseMove(e: MouseEvent) {
      if (!s.isDrawing || s.gameState !== 'playing') return
      moveStroke(e.clientX, e.clientY)
    }

    function onMouseUp(e: MouseEvent) {
      if (e.button !== 0 && e.button !== 2) return
      stopDrawing()
    }

    // ── INPUT: TOUCH (touch + drag) ───────────────────────────
    function onTouchStart(e: TouchEvent) {
      if (e.touches.length !== 1 || s.gameState !== 'playing') return
      if (isButtonTarget(e.target)) return
      const t = e.touches[0]
      beginStroke(t.clientX, t.clientY)
    }

    function onTouchMove(e: TouchEvent) {
      if (!s.isDrawing || e.touches.length !== 1 || s.gameState !== 'playing') return
      e.preventDefault()
      const t = e.touches[0]
      moveStroke(t.clientX, t.clientY)
    }

    function onTouchEnd() {
      stopDrawing()
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }

    window.addEventListener('contextmenu', onContextMenu)
    window.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    window.addEventListener('blur', stopDrawing)
    document.addEventListener('mouseleave', stopDrawing)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('touchcancel', onTouchEnd)
    document.addEventListener('keydown', onKeyDown)

    return () => {
      window.clearInterval(countdownInterval)
      cancelAnimationFrame(s.animId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      window.removeEventListener('blur', stopDrawing)
      document.removeEventListener('mouseleave', stopDrawing)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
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
            {isCoarsePointer ? 'Touch + drag to slice' : 'Click + drag to slice'}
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
