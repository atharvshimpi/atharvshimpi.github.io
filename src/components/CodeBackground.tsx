import { useEffect, useRef } from 'react'
import { setupHiDPICanvas } from '../utils/laserTrail'

interface FallingSymbol {
  x: number
  y: number
  text: string
  speed: number // px/sec
  opacity: number
  size: number
}

interface CodeBackgroundProps {
  paused?: boolean
}

const SNIPPETS = [
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while',
  'class', 'import', 'export', 'async', 'await', '=>', '{', '}', '[]', '()', 'null',
  '&&', '||', '===', '!==', 'try', 'catch', 'throw', 'new', 'this', 'super',
  '01', '10', '00', '11', '0x1F', '0xFF', 'true', 'false', 'void',
  'int', 'string', 'bool', 'def', 'yield', 'lambda', 'map', 'filter',
]

const SYMBOL_COUNT = 55
const MONO_FONT = "ui-monospace, 'SFMono-Regular', Menlo, Consolas, 'Courier New', monospace"

function randomSnippet() {
  return SNIPPETS[Math.floor(Math.random() * SNIPPETS.length)]
}

export default function CodeBackground({ paused = false }: CodeBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pausedRef = useRef(paused)
  const symbolsRef = useRef<FallingSymbol[]>([])

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let viewport = setupHiDPICanvas(canvas, ctx)
    let rafId: number | null = null
    let resizeTimer: number | null = null
    let lastTime = performance.now()

    if (symbolsRef.current.length === 0) {
      symbolsRef.current = Array.from({ length: SYMBOL_COUNT }, () => ({
        x: Math.random() * viewport.width,
        y: Math.random() * viewport.height,
        text: randomSnippet(),
        speed: 11 + Math.random() * 19,
        opacity: 0.15 + Math.random() * 0.3,
        size: 9 + Math.floor(Math.random() * 7),
      }))
    }

    function renderFrame(dtSec: number, advance: boolean) {
      if (!ctx) return
      ctx.clearRect(0, 0, viewport.width, viewport.height)
      for (const s of symbolsRef.current) {
        ctx.font = `${s.size}px ${MONO_FONT}`
        ctx.fillStyle = `rgba(91,191,191,${s.opacity})`
        ctx.fillText(s.text, s.x, s.y)

        if (advance) {
          s.y += s.speed * dtSec
          if (s.y > viewport.height + 20) {
            s.y = -20
            s.x = Math.random() * viewport.width
            s.text = randomSnippet()
          }
        }
      }
    }

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    function loop(now: number) {
      if (document.hidden || pausedRef.current || motionQuery.matches) {
        rafId = null
        return
      }
      const dtSec = Math.min(Math.max(now - lastTime, 0), 50) / 1000
      lastTime = now
      renderFrame(dtSec, true)
      rafId = requestAnimationFrame(loop)
    }

    function syncLoop() {
      if (motionQuery.matches) {
        stopLoop()
        renderFrame(0, false)
        return
      }
      if (document.hidden || pausedRef.current) {
        stopLoop()
        return
      }
      if (rafId === null) {
        lastTime = performance.now()
        rafId = requestAnimationFrame(loop)
      }
    }

    function handleResize() {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        if (!canvas || !ctx) return
        viewport = setupHiDPICanvas(canvas, ctx)
        for (const s of symbolsRef.current) {
          if (s.x > viewport.width) s.x = Math.random() * viewport.width
          if (s.y > viewport.height + 20) s.y = Math.random() * viewport.height
        }
        if (motionQuery.matches || pausedRef.current || document.hidden) {
          renderFrame(0, false)
        }
      }, 150)
    }

    syncLoop()
    window.addEventListener('resize', handleResize)
    document.addEventListener('visibilitychange', syncLoop)
    motionQuery.addEventListener('change', syncLoop)

    return () => {
      stopLoop()
      if (resizeTimer !== null) window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', handleResize)
      document.removeEventListener('visibilitychange', syncLoop)
      motionQuery.removeEventListener('change', syncLoop)
    }
  }, [paused])

  return <canvas id="code-bg" ref={canvasRef} aria-hidden="true" />
}
