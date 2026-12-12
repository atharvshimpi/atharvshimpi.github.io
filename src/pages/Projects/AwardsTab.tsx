import { awards } from '../../data/awards'

export default function AwardsTab() {
  return (
    <div id="pt-awards" className="tp on">
      <div className="awards-grid awards-grid-spaced">
        {awards.map((award) => (
          <div className="award-card" key={award.id}>
            <div className="award-n award-emoji" aria-hidden="true">
              {award.emoji}
            </div>
            <div className="award-l">{award.label}</div>
            <div className="award-sub award-desc">{award.description}</div>
            <div className="award-meta">
              <span className="award-org">{award.org}</span>
              {award.certificateUrl && (
                <a
                  href={award.certificateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="award-cert-link"
                >
                  Certificate ↗
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
