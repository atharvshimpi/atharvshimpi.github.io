import { NAV_ITEMS } from '../data/navigation'
import type { PageId } from '../types'

interface NavProps {
  currentPage: PageId
  onNavigate: (page: PageId) => void
  drawerOpen: boolean
  onToggleDrawer: () => void
  onOpenTypingGame: () => void
  onOpenSlicerGame: () => void
}

export default function Nav({
  currentPage,
  onNavigate,
  drawerOpen,
  onToggleDrawer,
  onOpenTypingGame,
  onOpenSlicerGame,
}: NavProps) {
  return (
    <nav aria-label="Main navigation">
      <div className="nav-logo">
        <button
          type="button"
          className="nav-logo-text"
          onClick={() => onNavigate('home')}
        >
          Atharv Shimpi
          <span className="dot-accent">.</span>
        </button>
        <button
          type="button"
          className="egg-trigger"
          onClick={(e) => {
            e.stopPropagation()
            onOpenTypingGame()
          }}
          title="Type fast?"
          aria-label="Typing speed test"
        >
          {'</>'}
        </button>
        <button
          type="button"
          className="egg-trigger egg-trigger-slicer"
          onClick={(e) => {
            e.stopPropagation()
            onOpenSlicerGame()
          }}
          title="Play Laser Slicer"
          aria-label="Laser Slicer game"
        >
          ⚡
        </button>
      </div>

      <ul className="nav-links">
        {NAV_ITEMS.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              id={`nb-${item.id}`}
              className={currentPage === item.id ? 'active' : ''}
              aria-current={currentPage === item.id ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className={`hamburger${drawerOpen ? ' open' : ''}`}
        id="hamburger"
        onClick={onToggleDrawer}
        aria-label="Menu"
        aria-expanded={drawerOpen}
        aria-controls="mobile-drawer"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>
    </nav>
  )
}
