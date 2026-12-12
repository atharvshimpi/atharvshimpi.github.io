import { useState } from 'react'
import Nav from './components/Nav'
import MobileDrawer from './components/MobileDrawer'
import CodeBackground from './components/CodeBackground'
import TypingGameModal from './components/TypingGameModal'
import LaserPointer from './components/LaserPointer'
import LaserSlicerGame from './components/LaserSlicerGame'
import Home from './pages/Home'
import About from './pages/About'
import Experience from './pages/Experience'
import Projects from './pages/Projects/Projects'
import Skills from './pages/Skills'
import Contact from './pages/Contact'
import { usePageRouter } from './hooks/usePageRouter'
import type { PageId } from './types'

export default function App() {
  const { currentPage, goTo } = usePageRouter('home')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [typingGameOpen, setTypingGameOpen] = useState(false)
  const [slicerOpen, setSlicerOpen] = useState(false)

  function navigateFromDrawer(page: PageId) {
    goTo(page)
    setDrawerOpen(false)
  }

  return (
    <>
      <CodeBackground paused={slicerOpen} />
      {/* LaserPointer only active when slicer game is NOT open */}
      {!slicerOpen && <LaserPointer />}

      <Nav
        currentPage={currentPage}
        onNavigate={goTo}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((open) => !open)}
        onOpenTypingGame={() => setTypingGameOpen(true)}
        onOpenSlicerGame={() => setSlicerOpen(true)}
      />

      <MobileDrawer
        isOpen={drawerOpen}
        currentPage={currentPage}
        onNavigate={navigateFromDrawer}
        onClose={() => setDrawerOpen(false)}
      />

      <TypingGameModal
        isOpen={typingGameOpen}
        onClose={() => setTypingGameOpen(false)}
      />

      <LaserSlicerGame
        isOpen={slicerOpen}
        onClose={() => setSlicerOpen(false)}
      />

      <main>
        <Home onNavigate={goTo} isActive={currentPage === 'home'} />
        <About isActive={currentPage === 'about'} />
        <Experience isActive={currentPage === 'experience'} />
        <Projects isActive={currentPage === 'projects'} />
        <Skills isActive={currentPage === 'skills'} />
        <Contact isActive={currentPage === 'contact'} />
      </main>
    </>
  )
}
