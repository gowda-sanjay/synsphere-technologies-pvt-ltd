import { useEffect, useState } from 'react'
import { ArrowUpRight, BriefcaseBusiness, Camera, Mail, Menu, X } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { company, contactEmails } from '../data/site'
import FormattedText from './FormattedText'

const navigationLinks = [
  ['Services', '/services'],
  ['Industries', '/industries'],
  ['Solutions', '/solutions'],
  ['Projects', '/projects'],
  ['Partners', '/partners'],
  ['About', '/about'],
  ['Careers', '/careers'],
  ['Contact', '/contact'],
]

const utilityLinks = [
  ['SynKode', 'https://synkode.synsphere.in'],
  ['Log in', '/login'],
]
const [synKodeLink, loginLink] = utilityLinks

export function Logo() {
  return (
    <Link className="logo" to="/" aria-label="SynSphere Technologies home">
      <img src="/synsphere-s-mark.png" alt="" className="logo-symbol" />
      <span>
        <b>SYNSPHERE</b>
        <small>TECHNOLOGIES PVT LTD</small>
      </span>
    </Link>
  )
}

export function Button({ children, to, variant = 'primary', onClick, type = 'button', disabled }) {
  const className = `button ${variant}`
  const contents = (
    <>
      {children}
      <ArrowUpRight size={16} aria-hidden="true" />
    </>
  )

  if (to) {
    return <Link to={to} onClick={onClick} className={className}>{contents}</Link>
  }

  return (
    <button type={type} onClick={onClick} disabled={disabled} className={className}>
      {contents}
    </button>
  )
}

export function SectionHeader({ eyebrow, title, text }) {
  return (
    <div className="section-header">
      <span className="eyebrow">{eyebrow}</span>
      <h2><FormattedText>{title}</FormattedText></h2>
      {text && <p><FormattedText>{text}</FormattedText></p>}
    </div>
  )
}

export function Navbar() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    function updateScrolledState() {
      setScrolled(window.scrollY > 12)
    }

    updateScrolledState()
    window.addEventListener('scroll', updateScrolledState, { passive: true })
    return () => window.removeEventListener('scroll', updateScrolledState)
  }, [])

  function closeMenu() {
    setOpen(false)
  }

  return (
    <header className={`navbar${scrolled ? ' scrolled' : ''}`}>
      <div className="nav-inner">
        <Logo />
        <nav id="primary-navigation" className={open ? 'open' : ''} aria-label="Main navigation">
          <div className="nav-capsule">
            {navigationLinks.map(([label, to]) => (
              <NavLink key={to} to={to} onClick={closeMenu}>{label}</NavLink>
            ))}
          </div>
          <div className="nav-extras">
            <div className="nav-utility-group">
              <a className="nav-utility nav-synkode" href={synKodeLink[1]} rel="noopener noreferrer" onClick={closeMenu}>
                {synKodeLink[0]}
              </a>
              <a className="nav-social-button" href={company.instagram} target="_blank" rel="noopener noreferrer" aria-label="Synsphere Technologies Instagram">
                <Camera size={15} />
              </a>
              <a className="nav-social-button" href={company.linkedin} target="_blank" rel="noopener noreferrer" aria-label="Synsphere Technologies LinkedIn">
                <BriefcaseBusiness size={15} />
              </a>
              <NavLink className="nav-utility nav-login" to={loginLink[1]} onClick={closeMenu}>
                {loginLink[0]}
              </NavLink>
            </div>
            <Button to="/contact">Let's Talk</Button>
          </div>
        </nav>
        <button
          className="menu-toggle"
          type="button"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-controls="primary-navigation"
          aria-expanded={open}
          onClick={() => setOpen((isOpen) => !isOpen)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer>
      <div className="footer-main">
        <div>
          <Logo />
          <p>Technology, data and AI solutions for businesses ready to innovate and grow.</p>
        </div>
        <div className="footer-col">
          <b>Services</b>
          <Link to="/services">Software development</Link>
          <Link to="/services">AI / ML</Link>
          <Link to="/services">Data solutions</Link>
          <Link to="/services">Automation</Link>
        </div>
        <div className="footer-col">
          <b>Company</b>
          <Link to="/about">About</Link>
          <Link to="/projects">Projects</Link>
          <Link to="/partners">Partners</Link>
          <Link to="/industries">Industries</Link>
          <Link to="/contact">Contact</Link>
        </div>
        <div className="footer-col">
          <b>Connect With Us</b>
          <a href={`mailto:${contactEmails.enquiries}`} aria-label="General enquiries: info@synsphere.in">
            <Mail size={14} /> {contactEmails.enquiries}
          </a>
          {company.email !== contactEmails.enquiries && (
            <a href={`mailto:${company.email}`} aria-label="Additional Synsphere Technologies contact email">{company.email}</a>
          )}
          <span>Careers &amp; Job Openings</span>
          <a href={`mailto:${contactEmails.careers}?subject=Careers%20and%20Job%20Openings`} aria-label="HR and careers: hr@synsphere.in">
            <BriefcaseBusiness size={14} /> {contactEmails.careers}
          </a>
          <a href={company.instagram} target="_blank" rel="noopener noreferrer" aria-label="Synsphere Technologies Instagram">
            <Camera size={14} /> Instagram
          </a>
          <a href={company.linkedin} target="_blank" rel="noopener noreferrer" aria-label="Synsphere Technologies LinkedIn">
            <BriefcaseBusiness size={14} /> LinkedIn
          </a>
          <span>Bengaluru, India</span>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Synsphere Technologies Pvt Ltd.</span>
        <span><Link to="/privacy-policy">Privacy</Link><Link to="/terms">Terms</Link></span>
      </div>
    </footer>
  )
}
