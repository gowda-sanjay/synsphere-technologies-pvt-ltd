import { useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { MotionConfig, motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, Bot, BrainCircuit, BriefcaseBusiness, Camera, Check, ChevronRight, CircleDot, CloudCog, Code2, Database, Factory, Globe2, HeartPulse, Layers3, Mail, Network, ShieldCheck, Sparkles, Store, Truck, Zap } from 'lucide-react'
import { createEnquiry, getProjects, getServices, getWebsiteStatistics } from './lib/supabase'
import { company, contactEmails } from './data/site'
import { Button, Footer, Navbar, SectionHeader } from './components/SiteChrome'
import BrandIntro from './components/BrandIntro'
import FormattedText from './components/FormattedText'
import AdminWorkspace from './admin/AdminWorkspace'
import { LoginPage, SignupPage, UserDashboard } from './auth/AuthPages'
import ContactPage from './forms/ContactPage'
import PartnersPage from './partners/PartnersPage'
import CareersVacancies from './careers/CareersVacancies'
import './index.css'

const services = [
  ['Software Development', 'Custom platforms and products engineered around the way your business works.', Code2], ['Web Development', 'High-performance web applications that make complex workflows feel simple.', Globe2], ['Mobile App Development', 'Reliable Android and cross-platform experiences for customers and teams.', Layers3], ['Data Collection', 'Structured acquisition systems that turn scattered information into usable assets.', Database], ['Data Processing', 'Clean, transform and validate critical data so every decision starts from signal.', Zap], ['Data Annotation', 'Production-quality datasets prepared for computer vision and language models.', CircleDot], ['AI / ML Solutions', 'Predictive systems and intelligent products that move from prototype to value.', BrainCircuit], ['Generative AI', 'LLM assistants, document intelligence and automation designed for real work.', Bot], ['Data Analytics', 'Clear dashboards and business intelligence that keep teams one step ahead.', Network], ['Business Automation', 'Remove repetitive work with dependable workflows and integrations.', CloudCog], ['API Integration', 'Connect the systems your operation depends on with less friction.', Layers3], ['Technical Support', 'A steady technical partner for maintenance, iteration and scale.', ShieldCheck],
]
const iconMap = { Code2, Globe2, Layers3, Database, Zap, CircleDot, BrainCircuit, Bot, Network, CloudCog, ShieldCheck }
const industries = [['IT & SaaS', 'Build, launch and scale digital products with a senior delivery partner.', Code2], ['Manufacturing', 'Connect plants, people and processes with practical digital systems.', Factory], ['Healthcare', 'Turn sensitive workflows and data into better operational outcomes.', HeartPulse], ['FinTech', 'Modernize financial experiences with reliable, secure technology.', ShieldCheck], ['Logistics', 'Make every handoff more visible, measurable and efficient.', Truck], ['Retail', 'Create connected commerce experiences that keep customers moving.', Store], ['Agriculture', 'Apply AI, sensors and data to the decisions that matter in the field.', Sparkles], ['Education', 'Design accessible tools that make learning and administration smarter.', Globe2], ['Real Estate', 'Bring clarity to property operations, sales and customer journeys.', Layers3], ['Startups', 'Move from first idea to a product that is ready for the market.', Zap]]
const leadershipGroups = [
  {
    company: 'SynSphere Technologies Pvt. Ltd.',
    members: [
      { name: 'Sanjay Gowda C A', designation: 'Founder & Chief Executive Officer (CEO)', photo: '/sanjay-gowda.jpeg', linkedin: 'https://www.linkedin.com/in/sanjay-gowda-c-a-b949002b4/' },
      { name: 'Srushti Reddy V', designation: 'Co-Founder & Chief Technology Officer (CTO)', photo: '/srushti-reddy.jpeg', linkedin: 'https://www.linkedin.com/in/srushti-reddy-v-068135263/' },
    ],
  },
  {
    company: 'SynKode Academy',
    members: [
      { name: 'Kiran V', designation: 'Founder & Chief Executive Officer (CEO)', photo: '/kiran-v.jpeg', linkedin: 'https://www.linkedin.com/in/kiran-v-cy/' },
      { name: 'Sudhashree V', designation: 'Co-Founder & Chief Technology Officer (CTO)', photo: '/sudhashree-v.jpeg', linkedin: 'https://www.linkedin.com/in/sudhashree-v-92234028b/' },
    ],
  },
]

function HeroMark() {
  return (
    <div className="hero-logo-wrap">
      <div className="hero-logo-motion">
        <img
          className="hero-logo"
          src="/images/synsphere-s-hero.png"
          alt="SynSphere metallic S emblem"
          width="604"
          height="640"
        />
      </div>
    </div>
  )
}

function Hero() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <section className="hero-section">
      <div className="hero-grid">
        <div className="hero-copy">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : .6 }}
          >
            <span className="eyebrow"><span className="eyebrow-dot" /> Technology partner for ambitious teams</span>
            <h1>Technology.<br /><span>Data.</span> <em>AI.</em><br />Built for <em>business.</em></h1>
            <p>We engineer the software, data and AI systems that help modern businesses automate, scale and grow with confidence.</p>
            <div className="hero-actions">
              <Button to="/contact">Start a project</Button>
              <Button to="/solutions" variant="ghost">Explore solutions <ChevronRight size={16} /></Button>
            </div>
            <div className="hero-meta"><span>Software</span><span>Data</span><span>AI</span><span>Automation</span></div>
          </motion.div>
        </div>
        <HeroMark />
      </div>
      <div className="scroll-note"><span>Scroll to explore</span><div className="scroll-line" /></div>
    </section>
  )
}
function Stats() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    getWebsiteStatistics()
      .then(({ data, error: loadError }) => {
        if (loadError) throw loadError
        if (active) setItems(data || [])
      })
      .catch((loadError) => {
        console.error('Website statistics could not be loaded:', loadError)
        if (active) setError('Statistics are temporarily unavailable.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <section className="stats-band">
      <div className="stats-grid">
        {loading && <p className="public-empty-state" role="status">Loading statistics...</p>}
        {!loading && error && <p className="public-empty-state" role="alert">{error}</p>}
        {!loading && !error && !items.length && (
          <p className="public-empty-state">No statistics have been published yet.</p>
        )}
        {!loading && !error && items.map((stat, index) => (
          <motion.div
            className="stat glass-surface glass-card"
            key={stat.id || stat.stat_label}
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * .08 }}
          >
            <strong><FormattedText>{stat.stat_value}</FormattedText></strong>
            <span><FormattedText>{stat.stat_label}</FormattedText></span>
          </motion.div>
        ))}
      </div>
    </section>
  )
}
function ServiceCard({ item, index }) { const [title, desc, Icon] = item; return <motion.article className="service-card glass-surface glass-card" initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (index % 4) * .05 }}><div className="card-icon"><Icon size={20} /></div><h3><FormattedText>{title}</FormattedText></h3><p><FormattedText>{desc}</FormattedText></p><a href="/contact">Learn more <ArrowUpRight size={14} /></a></motion.article> }
function ServicesPreview() { const [items, setItems] = useState(services); useEffect(() => { getServices().then(({ data }) => { if (data?.length) setItems(data.map((item) => [item.name, item.description, item.icon ? (iconMap[item.icon] || Code2) : Code2])) }) }, []); return <section className="section" id="services"><SectionHeader eyebrow="What we do" title="End-to-end technology solutions" text="From software development to AI and data solutions, we help businesses solve complex technology challenges." /><div className="service-grid">{items.map((item, i) => <ServiceCard key={item[0]} item={item} index={i} />)}</div></section> }
function Industries({ preview = false }) { const list = preview ? industries.slice(0, 6) : industries; return <section className="section muted-section"><SectionHeader eyebrow="Where we work" title="Technology solutions across industries" text="Deep curiosity about your domain. Practical technology for the realities of your operation." /><div className="industry-grid">{list.map(([title, desc, Icon]) => <article className="industry-card glass-surface glass-card" key={title}><Icon size={22} /><div><h3>{title}</h3><p>{desc}</p></div><ChevronRight size={17} /></article>)}</div></section> }
function ProjectArtwork({ project, index }) {
  const [failedUrl, setFailedUrl] = useState('')
  const imageUrl = typeof project.image_url === 'string' ? project.image_url.trim() : ''
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl

  return (
    <div className="project-art">
      {showImage
        ? (
          <img
            className="project-image"
            src={imageUrl}
            alt={`Preview image for ${project.title}`}
            loading="lazy"
            decoding="async"
            onError={() => setFailedUrl(imageUrl)}
          />
        )
        : (
          <>
            <span className="art-grid" />
            <span className="art-orbit" />
            <span className="art-core"><Sparkles size={24} /></span>
            <small>CASE STUDY / 0{index + 1}</small>
          </>
        )}
    </div>
  )
}

function Projects({ preview = false }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    getProjects()
      .then(({ data, error: loadError }) => {
        if (loadError) throw loadError
        if (active) {
          setItems((data || []).map((item, index) => ({
            ...item,
            tech: (item.technologies || []).join(' · '),
            color: ['blue', 'violet', 'lime'][index % 3],
          })))
        }
      })
      .catch((loadError) => {
        console.error('Projects could not be loaded:', loadError)
        if (active) setError('Projects are temporarily unavailable.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const list = preview ? items.slice(0, 3) : items

  return (
    <section className={`section projects-section${preview ? '' : ' projects-page-section'}`}>
      <SectionHeader
        eyebrow="Selected work"
        title="Built for the real world"
        text="A few examples of how Synsphere turns ambitious ideas into useful, working systems."
      />
      <div className="project-grid">
        {loading && <p className="public-empty-state" role="status">Loading projects...</p>}
        {!loading && error && <p className="public-empty-state" role="alert">{error}</p>}
        {!loading && !error && !list.length && (
          <p className="public-empty-state">No projects are available to display right now.</p>
        )}
        {!loading && !error && list.map((project, index) => (
          <motion.article
            className={`project-card glass-surface glass-card ${project.color}`}
            key={project.id || project.title}
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * .1 }}
          >
            <ProjectArtwork project={project} index={index} />
            <div className="project-body glass-surface project-info-surface">
              <span className="tag"><FormattedText>{project.category}</FormattedText></span>
              <h3><FormattedText>{project.title}</FormattedText></h3>
              <p><FormattedText>{project.description}</FormattedText></p>
              <span className="tech"><FormattedText>{project.tech}</FormattedText></span>
              <a href="/contact">View case study <ArrowUpRight size={15} /></a>
            </div>
          </motion.article>
        ))}
      </div>
    </section>
  )
}
function Why() { const items = [['Business-focused solutions', 'Technology designed around real business requirements.'], ['Flexible engagement', 'Project-based, dedicated team and long-term collaboration.'], ['Modern technology', 'Current software, cloud, AI and data technologies.'], ['Scalable solutions', 'Systems that grow gracefully with your business.'], ['Transparent communication', 'Clear requirements, progress and delivery.']]; return <section className="section why-section"><SectionHeader eyebrow="The Synsphere difference" title="A partner that thinks beyond the brief" /><div className="why-grid">{items.map(([title, text], i) => <div className="why-item glass-surface glass-card" key={title}><span>0{i + 1}</span><div><h3>{title}</h3><p>{text}</p></div><Check size={17} /></div>)}</div></section> }
function PartnershipCTA() { return <section className="cta-section"><div className="cta-lines" /><div><span className="eyebrow">Ready when you are</span><h2>Looking for a<br /><em>technology partner?</em></h2><p>Extend your capabilities with a team that can own the hard parts of software, data and AI delivery.</p><div className="hero-actions"><Button to="/contact">Start a project</Button><Button to="/contact" variant="ghost light-button">Talk to our team <ChevronRight size={16} /></Button></div></div><span className="cta-index">SYN / 26</span></section> }
function Home() { return <><Hero /><Stats /><ServicesPreview /><Industries preview /><Projects preview /><Why /><PartnershipCTA /></> }
function PageIntro({ eyebrow, title, text, className = '' }) {
  return (
    <section className={`page-intro${className ? ` ${className}` : ''}`}>
      {eyebrow && <span className="eyebrow"><FormattedText>{eyebrow}</FormattedText></span>}
      <h1><FormattedText>{title}</FormattedText></h1>
      <p><FormattedText>{text}</FormattedText></p>
    </section>
  )
}
function StandardPage({ type }) {
  const content = {
    services: { title: 'Our Services', text: 'Software, AI, cloud and digital solutions.' },
    industries: { title: 'Industries We Serve', text: 'Technology solutions across industries.' },
    solutions: { title: 'Our Solutions', text: 'Practical technology for business growth.' },
    projects: { title: 'Our Projects', text: 'Explore our work and achievements.' },
  }[type]

  return (
    <>
      <PageIntro
        title={content.title}
        text={content.text}
        className={type === 'projects' ? 'projects-page-intro' : ''}
      />
      {type === 'services' && <ServicesPreview />}
      {type === 'industries' && <Industries />}
      {type === 'projects' && <Projects />}
      {type === 'solutions' && <Solutions />}
    </>
  )
}
function Solutions() { const items = [['Digital transformation', 'Modernize business processes with technology.'], ['AI & intelligent automation', 'Use AI to automate repetitive and complex workflows.'], ['Data solutions', 'Collect, clean, process and analyze business data.'], ['Custom software', 'Build software specifically around business requirements.'], ['Business intelligence', 'Turn business data into useful insights.'], ['Technology outsourcing', 'Provide dedicated or project-based technology teams.']]; return <section className="section"><div className="solution-list">{items.map(([title, text], i) => <article className="glass-surface glass-card" key={title}><span>0{i + 1}</span><div><h3>{title}</h3><p>{text}</p></div><ArrowUpRight /></article>)}</div></section> }
function Leadership() {
  return <section className="section leadership-section" aria-labelledby="leadership-title">
    <div className="section-header">
      <span className="eyebrow">Leadership</span>
      <h2 id="leadership-title">Our Leadership</h2>
      <p>The People Behind SynSphere Technologies and SynKode Academy</p>
    </div>
    {leadershipGroups.map(({ company: groupCompany, members }) => <div className="leadership-group" key={groupCompany}>
      <h3 className="leadership-company">{groupCompany}</h3>
      <div className="leadership-grid">
        {members.map(({ name, designation, photo, linkedin }) => <article className="leadership-card glass-surface glass-card" key={name}>
          <img className="leadership-photo" src={photo} alt={`Portrait of ${name}`} />
          <div className="leadership-details">
            <h4>{name}</h4>
            <p className="leadership-designation">{designation}</p>
            <p className="leadership-company-name">{groupCompany}</p>
            <p className="leadership-education">Bachelor of Engineering (B.E.) in Artificial Intelligence and Machine Learning (AI &amp; ML)</p>
            <a className="button ghost leadership-link" href={linkedin} target="_blank" rel="noopener noreferrer">View LinkedIn Profile <ArrowUpRight size={16} aria-hidden="true" /></a>
          </div>
        </article>)}
      </div>
    </div>)}
  </section>
}
function About() {
  return (
    <>
      <PageIntro
        title="About SynSphere"
        text="Building technology that creates impact."
      />
      <section className="section about-split">
        <div>
          <span className="eyebrow">Our mission</span>
          <h2>Make advanced technology accessible, practical and valuable.</h2>
        </div>
        <div>
          <p>Synsphere Technologies Pvt Ltd works alongside startups, SMEs, IT companies, manufacturers and international businesses to make hard problems feel manageable.</p>
          <p>Our vision is to become a trusted global technology and data solutions partner.</p>
        </div>
      </section>
      <Leadership />
      <section className="section muted-section">
        <SectionHeader eyebrow="How we work" title="A clear path from question to capability" />
        <div className="approach-grid">
          {['Understand', 'Design', 'Develop', 'Test', 'Deploy', 'Support'].map((step, index) => (
            <div className="glass-surface glass-card" key={step}>
              <span>0{index + 1}</span>
              <h3>{step}</h3>
              <div className="approach-line" />
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
function QuoteForm() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const value = (name) => String(form.get(name) ?? '').trim()
    const name = value('name')
    const email = value('email')
    const service = value('service')
    const description = value('description')

    if (!name || !email || !service || !description) {
      setError('Please complete the required fields so we can understand your request.')
      return
    }

    setSending(true)
    setError('')
    try {
      await createEnquiry({
        name,
        company_name: value('company'),
        email,
        phone: value('phone'),
        country: value('country'),
        service,
        budget: value('budget'),
        timeline: value('timeline'),
        project_description: description,
        source: value('source'),
      })
      setSent(true)
      formElement.reset()
    } catch (submissionError) {
      console.error('Synsphere enquiry submission failed:', submissionError)
      setError('We could not send your enquiry right now. Please try again or email us directly.')
    } finally {
      setSending(false)
    }
  }

  if (sent) return <div className="success"><Check size={24} /><h3>Thank you. Your enquiry has been submitted successfully.</h3><p>Our team will review your requirement and contact you shortly.</p><Button to="/">Back to home</Button></div>

  return (
    <form className="quote-form" onSubmit={submit}>
      <div className="form-heading">
        <span className="eyebrow">Start a conversation</span>
        <h2>Tell us what you’re building.</h2>
        <p>Share a little context. We’ll bring the right questions and people to the first call.</p>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="form-grid">
        <label>Full name *<input name="name" autoComplete="name" placeholder="Your name" required /></label>
        <label>Company name<input name="company" placeholder="Company or organization" /></label>
        <label>Business email *<input name="email" type="email" autoComplete="email" placeholder="you@company.com" required /></label>
        <label>Phone number<input name="phone" type="tel" placeholder="Optional" /></label>
        <label>Country<input name="country" placeholder="Where are you based?" /></label>
        <label>Service required *<select name="service" defaultValue="" required><option value="" disabled>Select a service</option>{services.map(([name]) => <option key={name}>{name}</option>)}</select></label>
        <label>Estimated budget<select name="budget" defaultValue=""><option value="" disabled>Select a range</option><option>Below $1,000</option><option>$1,000-$5,000</option><option>$5,000-$10,000</option><option>$10,000+</option><option>Discuss with us</option></select></label>
        <label>Project timeline<select name="timeline" defaultValue=""><option value="" disabled>Select a timeline</option><option>ASAP</option><option>1 Month</option><option>1-3 Months</option><option>3-6 Months</option><option>Flexible</option></select></label>
        <label className="full">Project description *<textarea name="description" rows="5" placeholder="What would you like to make possible?" required /></label>
        <label className="full">How did you hear about us?<input name="source" placeholder="Search, referral, LinkedIn..." /></label>
      </div>
      <button className="button primary" type="submit" disabled={sending}>{sending ? 'Sending...' : 'Send project request'} <ArrowUpRight size={16} /></button>
      <small>By sending this form, you agree to be contacted about your enquiry.</small>
    </form>
  )
}
function Contact() {
  return (
    <>
      <PageIntro
        title="Contact Us"
        text="Let's discuss your next project."
      />
      <section className="section contact-layout">
        <div className="contact-info">
          <span className="eyebrow">{company.name}</span>
          <h2>Good work starts with a clear conversation.</h2>
          <div className="contact-detail"><span>Based in</span><b>{company.location}</b></div>
          <div className="contact-detail"><span>Email</span><b>{company.email}</b></div>
          <div className="contact-links">
            <a href={`mailto:${company.email}`} aria-label="Email Synsphere Technologies">Email us <ArrowUpRight size={15} /></a>
            <a href={company.instagram} target="_blank" rel="noopener noreferrer" aria-label="Synsphere Technologies Instagram"><Camera size={15} /> Instagram</a>
            <a href={company.linkedin} target="_blank" rel="noopener noreferrer" aria-label="Synsphere Technologies LinkedIn"><BriefcaseBusiness size={15} /> LinkedIn</a>
          </div>
        </div>
        <QuoteForm />
      </section>
    </>
  )
}
function Legal({ terms = false }) {
  const sections = terms
    ? [
      ['Company and effective date', '[Company to confirm the contracting legal entity, registered address, effective date, and contact details before publication.]'],
      ['Website use', '[Company and legal reviewer to define permitted use, user responsibilities, and any restrictions that apply to this website.]'],
      ['Enquiries and services', '[Confirm whether website enquiries, estimates, proposals, or other communications create any commitment, and describe the applicable process.]'],
      ['Intellectual property', '[Legal reviewer to confirm ownership and permitted use of website text, designs, trademarks, software, and user-submitted materials.]'],
      ['Third-party services and links', '[Confirm the third-party services and external links used on this website and the terms that apply to them.]'],
      ['Availability, warranties, and liability', '[Qualified legal reviewer to draft language appropriate to the company and applicable law; no terms are asserted in this draft.]'],
      ['Governing law and disputes', '[Qualified legal reviewer to specify the applicable jurisdiction and dispute process after company confirmation.]'],
      ['Changes and contact', '[Company to confirm how updates will be communicated and provide an approved contact channel.]'],
    ]
    : [
      ['Information this website may collect', 'This website includes enquiry and contact forms, account registration and sign-in, and job application forms. Depending on the feature used, information may include contact details, account information, enquiry content, application details, and uploaded files. [Company to confirm the exact data collected and stored.]'],
      ['Purposes and legal basis', '[Company and legal reviewer to specify why each category of information is collected and the applicable legal basis, if any.]'],
      ['Service providers and sharing', 'The code integrates Supabase for website data and account features, and Cloudflare Turnstile for application verification. [Company to confirm which providers are active in production, what information they process, and any other recipients or disclosures.]'],
      ['Retention and deletion', '[Company to define retention periods, deletion practices, and any exceptions that apply to enquiries, accounts, applications, and uploaded files.]'],
      ['Cookies and technical data', '[Company to confirm whether cookies, analytics, logs, or other device information are used and describe the actual behavior.]'],
      ['Security and international processing', '[Company to describe only verified safeguards, hosting locations, and any applicable international data transfers after technical and legal review.]'],
      ['Individual requests and contact', '[Qualified legal reviewer to confirm applicable individual rights, request procedures, and the approved privacy contact details.]'],
      ['Updates', '[Company to confirm how changes to this notice will be dated and communicated.]'],
    ]

  return (
    <>
      <PageIntro
        eyebrow="Draft for review"
        title={terms ? 'Terms of service draft' : 'Privacy policy draft'}
        text="DRAFT - FOR COMPANY AND QUALIFIED LEGAL REVIEW - NOT APPROVED FOR PUBLICATION"
      />
      <section className="section legal-copy">
        <div className="legal-draft-notice" role="note">
          <strong>Draft only - not approved.</strong>
          <p>Confirm every bracketed item with the company and qualified legal counsel before publication. This page does not claim legal approval or compliance.</p>
        </div>
        {sections.map(([heading, content], index) => (
          <div key={heading}>
            <h2>{index + 1}. {heading}</h2>
            <p>{content}</p>
          </div>
        ))}
      </section>
    </>
  )
}
function App() {
  return <BrandIntro><BrowserRouter><MotionConfig reducedMotion="user"><Navbar /><main><Routes>
    <Route path="/" element={<Home />} />
    <Route path="/services" element={<StandardPage type="services" />} />
    <Route path="/industries" element={<StandardPage type="industries" />} />
    <Route path="/solutions" element={<StandardPage type="solutions" />} />
    <Route path="/projects" element={<StandardPage type="projects" />} />
    <Route path="/partners" element={<PartnersPage />} />
    <Route path="/about" element={<About />} />
    <Route path="/careers" element={<Careers />} />
    <Route path="/contact" element={<ContactPage />} />
    <Route path="/contact-demo" element={<Contact />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/signup" element={<SignupPage />} />
    <Route path="/dashboard" element={<UserDashboard />} />
    <Route path="/privacy-policy" element={<Legal />} />
    <Route path="/terms" element={<Legal terms />} />
    <Route path="/admin/login" element={<AdminWorkspace />} />
    <Route path="/admin/dashboard" element={<AdminWorkspace />} />
    <Route path="*" element={<PageIntro eyebrow="404" title="This page moved." text="The page you were looking for is not here, but the next useful conversation might be." />} />
  </Routes></main><Footer /></MotionConfig></BrowserRouter></BrandIntro>
}

export default App

function Careers() {
  return <>
    <PageIntro eyebrow="Careers" title="Build what comes next." text="Interested in working with SynSphere Technologies? Share your profile with our HR team for current and future opportunities." />
    <CareersVacancies />
    <section className="section careers-contact">
      <div className="careers-panel glass-surface">
        <span className="eyebrow">HR &amp; Careers</span>
        <h2>Start a conversation with our team.</h2>
        <p>Send your resume and a short introduction. Our team can share information about current openings and future opportunities.</p>
        <a className="button primary" href={`mailto:${contactEmails.careers}?subject=Careers%20at%20SynSphere`}>Email HR &amp; Careers <Mail size={16} aria-hidden="true" /></a>
      </div>
    </section>
  </>
}
