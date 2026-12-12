import { useEffect } from 'react'
import { NAV_ITEMS } from '../data/navigation'
import type { PageId } from '../types'

interface MobileDrawerProps {
  isOpen: boolean
  currentPage: PageId
  onNavigate: (page: PageId) => void
  onClose: () => void
}

export default function MobileDrawer({
  isOpen,
  currentPage,
  onNavigate,
  onClose,
}: MobileDrawerProps) {
  useEffect(() => {
    if (!isOpen) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  return (
    <div
      className={`mobile-drawer${isOpen ? ' open' : ''}`}
      id="mobile-drawer"
      aria-hidden={!isOpen}
    >
      {NAV_ITEMS.map((item) => (
        <button
          type="button"
          key={item.id}
          className={currentPage === item.id ? 'active' : ''}
          aria-current={currentPage === item.id ? 'page' : undefined}
          onClick={() => onNavigate(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
