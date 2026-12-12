import { projects } from '../../data/projects'
import GitHubIcon from '../../components/icons/GitHubIcon'

export default function ProjectsTab() {
  return (
    <div id="pt-projects" className="tp on">
      <div className="proj-grid proj-grid-spaced">
        {projects.map((project) => (
          <div className="proj-card" key={project.number}>
            <div className="proj-n">{project.number}</div>
            <div className="proj-t">{project.title}</div>
            <p className="proj-d">{project.description}</p>
            <div className="proj-chips">
              {project.chips.map((chip) => (
                <span className="pc" key={chip}>
                  {chip}
                </span>
              ))}
            </div>
            <div className="proj-footer">
              <span className="proj-stack">{project.stack}</span>
              {project.links && (
                <div className="proj-links">
                  {project.links.map((link) => {
                    const isPlaceholder = !link.href || link.href === '#'
                    if (isPlaceholder) {
                      return (
                        <span
                          key={link.label}
                          className="proj-btn proj-btn-disabled"
                          aria-disabled="true"
                          title="Link coming soon"
                        >
                          {link.icon === 'github' && <GitHubIcon />}
                          {link.label}
                        </span>
                      )
                    }
                    return (
                      <a
                        key={link.label}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`proj-btn${link.highlighted ? ' proj-btn-live' : ''}`}
                      >
                        {link.icon === 'github' && <GitHubIcon />}
                        {link.label}
                      </a>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
