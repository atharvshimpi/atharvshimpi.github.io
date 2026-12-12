import { useState } from 'react'
import EmailIcon from '../components/icons/EmailIcon'
import GitHubIcon from '../components/icons/GitHubIcon'
import LinkedInIcon from '../components/icons/LinkedInIcon'
import LeetCodeIcon from '../components/icons/LeetCodeIcon'
import type { ContactLink } from '../types'

interface ContactProps {
  isActive: boolean
}

const CONTACT_LINKS: ContactLink[] = [
  {
    label: 'atharvashimpi@gmail.com',
    href: 'mailto:atharvashimpi@gmail.com',
    icon: 'email',
    external: false,
  },
  {
    label: 'GitHub',
    href: 'https://github.com/atharvshimpi',
    icon: 'github',
    external: true,
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/atharv-shimpi',
    icon: 'linkedin',
    external: true,
  },
  {
    label: 'LeetCode',
    href: 'https://leetcode.com/u/atharvshimpi/',
    icon: 'leetcode',
    external: true,
  },
]

function renderIcon(icon: ContactLink['icon']) {
  switch (icon) {
    case 'email':
      return <EmailIcon />
    case 'github':
      return <GitHubIcon />
    case 'linkedin':
      return <LinkedInIcon />
    case 'leetcode':
      return <LeetCodeIcon />
  }
}

export default function Contact({ isActive }: ContactProps) {
  const [status, setStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (submitting) return

    const form = e.currentTarget
    const formData = new FormData(form)

    // Honeypot check: silently ignore bots filling hidden field
    if (String(formData.get('_gotcha') ?? '').trim().length > 0) {
      setStatus("✓ Message sent! I'll get back to you soon.")
      form.reset()
      return
    }

    const name = String(formData.get('name') ?? '').trim()
    const email = String(formData.get('email') ?? '').trim()
    const message = String(formData.get('message') ?? '').trim()

    if (!name || !email || !message) {
      setStatus('Please fill in your name, email, and message.')
      return
    }

    formData.set('name', name)
    formData.set('email', email)
    formData.set('message', message)

    setSubmitting(true)
    setStatus('Sending...')
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: formData,
        headers: { Accept: 'application/json' },
      })
      if (res.ok) {
        setStatus("✓ Message sent! I'll get back to you soon.")
        form.reset()
      } else {
        setStatus('Something went wrong. Please email me directly.')
      }
    } catch {
      setStatus('Something went wrong. Please email me directly.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      id="page-contact"
      className={`page${isActive ? ' active' : ''}`}
      aria-hidden={!isActive}
    >
      <div className="contact-wrap">
        <div className="contact-split">
          {/* LEFT: Form */}
          <div className="contact-left">
            <p className="pg-label fade-1">Get In Touch</p>
            <h2 className="pg-title fade-2 contact-heading">
              Let's build something
              <br />
              <em>worth building.</em>
            </h2>
            <p className="contact-sub fade-3">
              Whether it's about software, a shared interest, or just a good
              conversation, feel free to reach out.
            </p>
            <form
              className="contact-form fade-4"
              id="contact-form"
              action="https://formspree.io/f/mzbnnwop"
              method="POST"
              onSubmit={handleSubmit}
            >
              <input
                type="text"
                name="_gotcha"
                tabIndex={-1}
                autoComplete="off"
                className="sr-only"
                aria-hidden="true"
              />
              <label htmlFor="cf-name" className="sr-only">
                Your name
              </label>
              <input
                id="cf-name"
                className="cf-input"
                type="text"
                name="name"
                placeholder="Your name"
                autoComplete="name"
                maxLength={100}
                required
              />
              <label htmlFor="cf-email" className="sr-only">
                Your email
              </label>
              <input
                id="cf-email"
                className="cf-input"
                type="email"
                name="email"
                placeholder="Your email"
                autoComplete="email"
                maxLength={150}
                required
              />
              <label htmlFor="cf-message" className="sr-only">
                Your message
              </label>
              <textarea
                id="cf-message"
                className="cf-input"
                name="message"
                rows={4}
                placeholder="Your message"
                maxLength={2000}
                required
              />
              <button className="cf-submit" type="submit" disabled={submitting}>
                {submitting ? 'Sending...' : 'Send Message →'}
              </button>
              <p className="cf-msg" id="cf-msg" role="status" aria-live="polite">
                {status}
              </p>
            </form>
          </div>

          {/* DIVIDER */}
          <div className="contact-divider" aria-hidden="true"></div>

          {/* RIGHT: Links */}
          <div className="contact-right">
            <p className="pg-label fade-1">Find Me Online</p>
            <h2 className="pg-title fade-2 contact-heading">
              Open to great
              <br />
              <em>engineering problems.</em>
            </h2>
            <p className="contact-sub fade-3">
              Always open to interesting opportunities and conversations.
            </p>
            <div className="contact-links-v fade-4">
              {CONTACT_LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="cl"
                  target={link.external ? '_blank' : undefined}
                  rel={link.external ? 'noopener noreferrer' : undefined}
                >
                  {renderIcon(link.icon)}
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        </div>
        <p className="foot">
          Atharv Shimpi · Software Engineer · Bengaluru, India
        </p>
      </div>
    </div>
  )
}
