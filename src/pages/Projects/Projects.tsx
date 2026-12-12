import { useState } from 'react'
import ProjectsTab from './ProjectsTab'
import RecognitionTab from './RecognitionTab'
import AwardsTab from './AwardsTab'

type ProjectsTabId = 'pt-projects' | 'pt-recognition' | 'pt-awards'

interface ProjectsProps {
  isActive: boolean
}

const TABS: { id: ProjectsTabId; label: string }[] = [
  { id: 'pt-projects', label: 'Projects' },
  { id: 'pt-recognition', label: 'Achievements' },
  { id: 'pt-awards', label: 'Awards' },
]

export default function Projects({ isActive }: ProjectsProps) {
  const [activeTab, setActiveTab] = useState<ProjectsTabId>('pt-projects')

  return (
    <div
      id="page-projects"
      className={`page${isActive ? ' active' : ''}`}
      aria-hidden={!isActive}
    >
      <div className="shell">
        <p className="pg-label fade-1">Featured Work</p>
        <h2 className="pg-title fade-2">Projects &amp; Recognition.</h2>

        <div className="tab-row" role="tablist" aria-label="Projects and recognition">
          {TABS.map((tab) => (
            <button
              type="button"
              key={tab.id}
              id={`tab-${tab.id}`}
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={tab.id}
              className={`tbt${activeTab === tab.id ? ' on' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
          {activeTab === 'pt-projects' && <ProjectsTab />}
          {activeTab === 'pt-recognition' && <RecognitionTab />}
          {activeTab === 'pt-awards' && <AwardsTab />}
        </div>
      </div>
    </div>
  )
}
