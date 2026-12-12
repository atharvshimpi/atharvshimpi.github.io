import { useEffect, useRef } from 'react'
import {
  setupHiDPICanvas,
  appendTrailPoint,
  ageTrailPoints,
  drawLaserTrail,
  type TrailPoint,
} from '../utils/laserTrail'

const TRAIL_LIFETIME_MS = 900
const MAX_POINTS = 80
const MIN_DIST = 3
const MAX_STEP = 14
const MAX_GAP = 60
const RIGHT_DRAG_THRESHOLD = 6
const LONG_PRESS_MS = 350
const LONG_PRESS_MOVE_TOLERANCE = 10

export default function LaserPointer() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointsRef = useRef<TrailPoint[]>([])
  const isActiveRef = useRef(false)
  const lastTimeRef = useRef(0)
  const rafIdRef = useRef<number | null>(null)
  const longPressTimerRef = useRef<number | null>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let viewport = setupHiDPICanvas(canvas, ctx)
    let isRightDown = false
    let rightDownPos: { x: number; y: number } | null = null
    let didDrag = false

    function resize() {
      if (!canvas || !ctx) return
      viewport = setupHiDPICanvas(canvas, ctx)
    }

    function addPoint(x: number, y: number) {
      appendTrailPoint(pointsRef.current, x, y, {
        minDist: MIN_DIST,
        maxStep: MAX_STEP,
        maxPoints: MAX_POINTS,
      })
    }

    function draw(now: number) {
      if (!canvas || !ctx) return
      const dt = Math.min(Math.max(now - lastTimeRef.current, 0), 50)
      lastTimeRef.current = now

      ctx.clearRect(0, 0, viewport.width, viewport.height)

      const points = pointsRef.current
      ageTrailPoints(points, dt, TRAIL_LIFETIME_MS)

      if (points.length === 0 && !isActiveRef.current) {
        rafIdRef.current = null
        return
      }

      drawLaserTrail(ctx, points, {
        lifetimeMs: TRAIL_LIFETIME_MS,
        maxGap: MAX_GAP,
        maxAlpha: 0.35,
        widthScale: 2.5,
        shadowAlpha: 0.6,
        shadowBlur: 8,
        headBlur: 16,
      })

      rafIdRef.current = requestAnimationFrame(draw)
    }

    function ensureLoop() {
      if (rafIdRef.current === null) {
        lastTimeRef.current = performance.now()
        rafIdRef.current = requestAnimationFrame(draw)
      }
    }

    function clearLongPressTimer() {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current)
        longPressTimerRef.current = null
      }
    }

    function stopInteraction() {
      clearLongPressTimer()
      isRightDown = false
      rightDownPos = null
      isActiveRef.current = false
      touchStartRef.current = null
      document.body.style.cursor = ''
    }

    function handleContextMenu(e: MouseEvent) {
      if (didDrag) {
        e.preventDefault()
        didDrag = false
      }
    }

    function handleMouseDown(e: MouseEvent) {
      if (e.button !== 2) return
      isRightDown = true
      didDrag = false
      rightDownPos = { x: e.clientX, y: e.clientY }
    }

    function handleMouseMove(e: MouseEvent) {
      if (!isRightDown) return

      if (!isActiveRef.current && rightDownPos) {
        const dx = e.clientX - rightDownPos.x
        const dy = e.clientY - rightDownPos.y
        if (Math.hypot(dx, dy) < RIGHT_DRAG_THRESHOLD) return

        didDrag = true
        isActiveRef.current = true
        pointsRef.current = []
        document.body.style.cursor = 'crosshair'
        addPoint(rightDownPos.x, rightDownPos.y)
      }

      if (isActiveRef.current) {
        addPoint(e.clientX, e.clientY)
        ensureLoop()
      }
    }

    function handleMouseUp(e: MouseEvent) {
      if (e.button !== 2) return
      isRightDown = false
      rightDownPos = null
      isActiveRef.current = false
      document.body.style.cursor = ''
    }

    // ── MOBILE: long-press to activate, drag finger to draw ───────────
    function handleTouchStart(e: TouchEvent) {
      if (e.touches.length !== 1) return
      const touch = e.touches[0]
      touchStartRef.current = { x: touch.clientX, y: touch.clientY }

      clearLongPressTimer()
      longPressTimerRef.current = window.setTimeout(() => {
        const start = touchStartRef.current
        if (!start) return
        isActiveRef.current = true
        pointsRef.current = []
        addPoint(start.x, start.y)
        ensureLoop()
      }, LONG_PRESS_MS)
    }

    function handleTouchMove(e: TouchEvent) {
      if (e.touches.length !== 1) return
      const touch = e.touches[0]

      if (!isActiveRef.current && touchStartRef.current) {
        const dx = touch.clientX - touchStartRef.current.x
        const dy = touch.clientY - touchStartRef.current.y
        if (Math.hypot(dx, dy) > LONG_PRESS_MOVE_TOLERANCE) {
          clearLongPressTimer()
        }
        return
      }

      if (isActiveRef.current) {
        e.preventDefault()
        addPoint(touch.clientX, touch.clientY)
        ensureLoop()
      }
    }

    function handleTouchEnd() {
      clearLongPressTimer()
      isActiveRef.current = false
      touchStartRef.current = null
    }

    window.addEventListener('resize', resize)
    window.addEventListener('contextmenu', handleContextMenu)
    window.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    window.addEventListener('blur', stopInteraction)
    document.addEventListener('mouseleave', stopInteraction)
    window.addEventListener('touchstart', handleTouchStart, { passive: true })
    window.addEventListener('touchmove', handleTouchMove, { passive: false })
    window.addEventListener('touchend', handleTouchEnd)
    window.addEventListener('touchcancel', handleTouchEnd)

    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('contextmenu', handleContextMenu)
      window.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
      window.removeEventListener('blur', stopInteraction)
      document.removeEventListener('mouseleave', stopInteraction)
      window.removeEventListener('touchstart', handleTouchStart)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('touchend', handleTouchEnd)
      window.removeEventListener('touchcancel', handleTouchEnd)
      stopInteraction()
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current)
        rafIdRef.current = null
      }
    }
  }, [])

  return (
    <canvas
      id="laser-pointer"
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        pointerEvents: 'none',
      }}
    />
  )
}
