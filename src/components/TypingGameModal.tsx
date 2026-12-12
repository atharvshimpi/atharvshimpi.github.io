import { useState, useRef, useEffect, useCallback } from 'react'
import { commitMessages } from '../data/commitMessages'

interface TypingGameModalProps {
  isOpen: boolean
  onClose: () => void
}

function pickRandomMessage(exclude?: string): string {
  const pool =
    exclude && commitMessages.length > 1
      ? commitMessages.filter((msg) => msg !== exclude)
      : commitMessages
  return pool[Math.floor(Math.random() * pool.length)]
}

function verdictFor(wpm: number, acc: number): string {
  if (acc < 50) return 'Fast, but none of that actually compiles.'
  if (acc < 75) return "Speed's there, but this PR is getting rejected."
  if (wpm >= 80) return 'Ship it. You type faster than CI builds.'
  if (wpm >= 55) return 'Senior dev speed. Respectable.'
  if (wpm >= 35) return 'Mid-level. Gets the PR merged eventually.'
  if (wpm >= 15) return 'Still compiling...'
  return 'Did you write this on a flip phone?'
}

export default function TypingGameModal({ isOpen, onClose }: TypingGameModalProps) {
  const [target, setTarget] = useState('')
  const [typed, setTyped] = useState('')
  const [finished, setFinished] = useState(false)
  const [wpm, setWpm] = useState(0)
  const [accuracy, setAccuracy] = useState(100)
  const [verdict, setVerdict] = useState('')

  const startTimeRef = useRef<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const targetRef = useRef(target)
  targetRef.current = target

  const resetGame = useCallback((shouldFocus = true) => {
    setTarget(pickRandomMessage(targetRef.current))
    setTyped('')
    setFinished(false)
    setWpm(0)
    setAccuracy(100)
    setVerdict('')
    startTimeRef.current = null
    if (shouldFocus) {
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [])

  // Reset, focus, and restore focus on close
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null
      resetGame(false)
      const t = window.setTimeout(() => inputRef.current?.focus(), 350)
      return () => window.clearTimeout(t)
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus()
      previousFocusRef.current = null
    }
  }, [isOpen, resetGame])

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  function computeMetrics(value: string, totalLen: number) {
    const elapsedMin = (Date.now() - (startTimeRef.current ?? Date.now())) / 60000
    const words = Math.max(1, value.length / 5)
    const computedWpm =
      value.length === 0
        ? 0
        : Math.min(220, Math.max(1, Math.round(words / Math.max(elapsedMin, 0.01))))

    let correct = 0
    for (let i = 0; i < totalLen; i++) {
      if (value[i] === target[i]) correct++
    }
    const computedAcc =
      totalLen === 0 ? 100 : Math.round((correct / totalLen) * 100)

    return { computedWpm, computedAcc }
  }

  function finish(finalTyped: string) {
    setFinished(true)
    const elapsedMin = (Date.now() - (startTimeRef.current ?? Date.now())) / 60000
    const words = target.split(' ').length
    const computedWpm = Math.min(
      220,
      Math.max(1, Math.round(words / Math.max(elapsedMin, 0.01)))
    )
    let correct = 0
    for (let i = 0; i < target.length; i++) {
      if (finalTyped[i] === target[i]) correct++
    }
    const computedAcc = Math.round((correct / target.length) * 100)

    setWpm(computedWpm)
    setAccuracy(computedAcc)
    setVerdict(verdictFor(computedWpm, computedAcc))
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (finished) return
    const value = e.target.value
    if (startTimeRef.current === null && value.length > 0) {
      startTimeRef.current = Date.now()
    }
    setTyped(value)

    if (value.length >= target.length && target.length > 0) {
      finish(value)
    } else {
      const { computedWpm, computedAcc } = computeMetrics(value, value.length)
      setWpm(computedWpm)
      setAccuracy(computedAcc)
    }
  }

  function renderSnippet() {
    const chars: React.ReactNode[] = []
    for (let i = 0; i < target.length; i++) {
      const char = target[i]
      if (i < typed.length) {
        chars.push(
          <span
            key={i}
            className={typed[i] === char ? 'typed-correct' : 'typed-wrong'}
          >
            {char}
          </span>
        )
      } else if (i === typed.length) {
        chars.push(
          <span key={i} className="typed-cursor">
            {char}
          </span>
        )
      } else {
        chars.push(char)
      }
    }
    return chars
  }

  return (
    <div
      className={`egg-overlay${isOpen ? ' open' : ''}`}
      id="egg-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="egg-title"
      aria-hidden={!isOpen}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="egg-modal">
        <button
          type="button"
          className="egg-close"
          onClick={onClose}
          aria-label="Close"
        >
          ✕
        </button>
        <div className="egg-eyebrow">Found me, huh?</div>
        <h3 className="egg-title" id="egg-title">
          How fast do you actually commit?
        </h3>
        <div className="egg-snippet" id="egg-snippet">
          {renderSnippet()}
        </div>
        <input
          ref={inputRef}
          className="egg-input"
          id="egg-input"
          type="text"
          aria-label="Type the commit message shown above"
          placeholder="Start typing to begin..."
          autoComplete="off"
          spellCheck={false}
          maxLength={target.length || undefined}
          value={typed}
          disabled={finished}
          onPaste={(e) => e.preventDefault()}
          onChange={handleInputChange}
        />
        <div className="egg-stats">
          <div>
            <div className="egg-stat-n" id="egg-wpm">
              {wpm}
            </div>
            <div className="egg-stat-l">WPM</div>
          </div>
          <div>
            <div className="egg-stat-n" id="egg-acc">
              {accuracy}%
            </div>
            <div className="egg-stat-l">Accuracy</div>
          </div>
        </div>
        <div className={`egg-result${finished ? ' show' : ''}`} id="egg-result">
          <p className="egg-verdict" id="egg-verdict">
            {verdict}
          </p>
          <button
            type="button"
            className="egg-retry"
            onClick={() => resetGame(true)}
          >
            Try Again
          </button>
        </div>
      </div>
    </div>
  )
}
