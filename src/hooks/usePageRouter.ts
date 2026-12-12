import { useState, useCallback, useEffect } from 'react'
import { NAV_ITEMS, isValidPageId } from '../data/navigation'
import type { PageId } from '../types'

interface UsePageRouter {
  currentPage: PageId
  goTo: (page: PageId) => void
}

function getPageFromHash(fallback: PageId): PageId {
  const raw = window.location.hash.replace(/^#/, '')
  return isValidPageId(raw) ? raw : fallback
}

function updateDocumentTitle(page: PageId) {
  if (page === 'home') {
    document.title = 'Atharv Shimpi'
    return
  }
  const label = NAV_ITEMS.find((item) => item.id === page)?.label
  document.title = label ? `${label} · Atharv Shimpi` : 'Atharv Shimpi'
}

export function usePageRouter(initial: PageId = 'home'): UsePageRouter {
  const [currentPage, setCurrentPage] = useState<PageId>(() =>
    getPageFromHash(initial)
  )

  useEffect(() => {
    updateDocumentTitle(currentPage)
  }, [currentPage])

  useEffect(() => {
    function handleHashChange() {
      const next = getPageFromHash(initial)
      setCurrentPage(next)
      requestAnimationFrame(() => {
        const el = document.getElementById(`page-${next}`)
        if (el) el.scrollTop = 0
      })
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [initial])

  const goTo = useCallback((page: PageId) => {
    setCurrentPage(page)
    const targetHash = page === 'home' ? '' : `#${page}`
    if (window.location.hash !== targetHash) {
      if (targetHash) {
        window.history.pushState(null, '', targetHash)
      } else {
        window.history.pushState(null, '', window.location.pathname + window.location.search)
      }
    }
    requestAnimationFrame(() => {
      const el = document.getElementById(`page-${page}`)
      if (el) el.scrollTop = 0
    })
  }, [])

  return { currentPage, goTo }
}
