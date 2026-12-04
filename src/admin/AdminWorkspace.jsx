import { useEffect, useState } from 'react'
import { ArrowUpRight, Check, Image, LoaderCircle, LogOut, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { getManagedProjectImagePath, removeProjectImage, uploadProjectImage, validateProjectImage } from '../lib/projectImages'
import { Logo } from '../components/SiteChrome'
import WebsiteStatistics from './WebsiteStatistics'
import PartnerManagement from './PartnerManagement'
import JobVacancyManagement from './JobVacancyManagement'
import JobApplicationsManagement from './JobApplicationsManagement'

const statuses = ['New', 'Contacted', 'In Discussion', 'Proposal Sent', 'Won', 'Lost']
const emptyProject = { title: '', description: '', category: '', technologies: '', image_url: '', featured: false }
const ADMIN_EMAIL = 'sanjaygowdaca5@gmail.com'
const dashboardSections = [
  { id: 'overview', label: 'Overview' },
  { id: 'enquiries', label: 'Enquiries' },
  { id: 'contact-messages', label: 'Contact Messages' },
  { id: 'projects', label: 'Projects' },
  { id: 'partners', label: 'Partners' },
  { id: 'careers-vacancies', label: 'Careers / Vacancies' },
  { id: 'job-applications', label: 'Job Applications' },
  { id: 'website-statistics', label: 'Website Statistics' },
]

function AdminWorkspace() {
  const [session, setSession] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [activeSection, setActiveSection] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [authError, setAuthError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [enquiries, setEnquiries] = useState([])
  const [contacts, setContacts] = useState([])
  const [projects, setProjects] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [project, setProject] = useState(null)
  const [selectedImage, setSelectedImage] = useState(null)
  const [selectedImagePreview, setSelectedImagePreview] = useState('')
  const [projectError, setProjectError] = useState('')
  const [projectSaveStage, setProjectSaveStage] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const savingProject = Boolean(projectSaveStage)

  useEffect(() => {
    if (!supabase) return undefined
    function acceptSession(nextSession) {
      const nextEmail = nextSession?.user?.email?.toLowerCase()
      if (nextSession && nextEmail !== ADMIN_EMAIL) {
        setAuthError('This account is not authorized to access the Synsphere admin workspace.')
        console.error('Synsphere admin authorization rejected:', { email: nextSession.user.email })
        void supabase.auth.signOut()
        setSession(null)
        setAuthChecked(true)
        navigate('/admin/login', { replace: true })
        return
      }
      setAuthError('')
      setSession(nextSession)
      setAuthChecked(true)
      if (nextSession && location.pathname === '/admin/login') navigate('/admin/dashboard', { replace: true })
      if (!nextSession && location.pathname === '/admin/dashboard') navigate('/admin/login', { replace: true })
    }
    supabase.auth.getSession().then(({ data }) => acceptSession(data.session)).catch((error) => {
      console.error('Synsphere admin session restore failed:', error)
      setAuthError('Unable to restore the admin session. Please sign in again.')
      setAuthChecked(true)
      navigate('/admin/login', { replace: true })
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => acceptSession(nextSession))
    return () => listener.subscription.unsubscribe()
  }, [location.pathname, navigate])

  useEffect(() => {
    if (session) loadWorkspace()
  }, [session])

  async function loadWorkspace() {
    setLoading(true)
    const [enquiryResult, contactResult, projectResult] = await Promise.all([
      supabase.from('enquiries').select('*').order('created_at', { ascending: false }),
      supabase.from('contacts').select('*').order('created_at', { ascending: false }),
      supabase.from('projects').select('*').order('created_at', { ascending: false }),
    ])
    if (enquiryResult.error || contactResult.error || projectResult.error) {
      console.error('Synsphere admin data load failed:', { enquiries: enquiryResult.error, contacts: contactResult.error, projects: projectResult.error })
      setAuthError('Your account is signed in, but it is not authorized to read the admin workspace.')
    }
    setEnquiries(enquiryResult.data || [])
    setContacts(contactResult.data || [])
    setProjects(projectResult.data || [])
    setLoading(false)
  }

  async function signIn(event) {
    event.preventDefault()
    setAuthError('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
    if (error) {
      console.error('Synsphere admin sign-in failed:', error)
      setAuthError(error.message || 'Supabase could not sign you in.')
    }
  }

  async function updateStatus(id, status) {
    const { error } = await supabase.from('enquiries').update({ status }).eq('id', id)
    if (error) {
      setMessage('Status could not be updated.')
      return
    }
    setEnquiries((items) => items.map((item) => item.id === id ? { ...item, status } : item))
  }

  function clearSelectedImage() {
    if (selectedImagePreview.startsWith('blob:')) URL.revokeObjectURL(selectedImagePreview)
    setSelectedImage(null)
    setSelectedImagePreview('')
  }

  function openProjectEditor(nextProject) {
    clearSelectedImage()
    setProjectError('')
    setProject(nextProject)
  }

  function closeProjectEditor() {
    if (savingProject) return
    clearSelectedImage()
    setProjectError('')
    setProject(null)
  }

  function selectProjectImage(event) {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      validateProjectImage(file)
      clearSelectedImage()
      setSelectedImage(file)
      setSelectedImagePreview(URL.createObjectURL(file))
      setProjectError('')
    } catch (error) {
      event.target.value = ''
      setProjectError(error.message)
    }
  }

  async function saveProject(event) {
    event.preventDefault()
    if (savingProject) return

    const form = new FormData(event.currentTarget)
    let uploadedImage = null
    setProjectError('')

    try {
      let imageUrl = project?.image_url || null
      if (selectedImage) {
        setProjectSaveStage('uploading')
        uploadedImage = await uploadProjectImage(selectedImage)
        imageUrl = uploadedImage.publicUrl
      }

      setProjectSaveStage('saving')
      const payload = {
        title: form.get('title'), description: form.get('description'), category: form.get('category'),
        technologies: String(form.get('technologies') || '').split(',').map((value) => value.trim()).filter(Boolean),
        image_url: imageUrl, featured: form.get('featured') === 'on',
      }
      const query = project?.id ? supabase.from('projects').update(payload).eq('id', project.id).select().single() : supabase.from('projects').insert(payload).select().single()
      const { data, error } = await query
      if (error) throw new Error('Project could not be saved. Check your admin permissions.')

      let saveMessage = 'Project saved.'
      const previousImagePath = uploadedImage && project?.image_url ? getManagedProjectImagePath(project.image_url) : null
      if (previousImagePath && previousImagePath !== uploadedImage.path) {
        try {
          await removeProjectImage(previousImagePath)
        } catch (cleanupError) {
          console.error('Synsphere previous project image cleanup failed:', cleanupError)
          saveMessage = 'Project saved, but the previous image could not be removed.'
        }
      }

      setProjects((items) => project?.id ? items.map((item) => item.id === project.id ? data : item) : [data, ...items])
      setProject(null)
      clearSelectedImage()
      setMessage(saveMessage)
    } catch (error) {
      if (uploadedImage?.path) {
        try {
          await removeProjectImage(uploadedImage.path)
        } catch (cleanupError) {
          console.error('Synsphere uploaded project image cleanup failed:', cleanupError)
          setProjectError(`${error.message} The uploaded image could not be cleaned up; please contact an administrator.`)
          return
        }
      }
      setProjectError(error.message || 'Project could not be saved. Please try again.')
    } finally {
      setProjectSaveStage('')
    }
  }

  async function deleteProject(id) {
    if (!window.confirm('Delete this project?')) return
    const { error } = await supabase.from('projects').delete().eq('id', id)
    if (error) {
      setMessage('Project could not be deleted.')
      return
    }
    setProjects((items) => items.filter((item) => item.id !== id))
  }

  if (!isSupabaseConfigured) return <main className="admin-login"><div className="login-panel"><Logo /><span className="eyebrow">Supabase required</span><h1>Connect the workspace.</h1><p>Add Supabase environment variables before using admin authentication.</p><Link className="button primary" to="/">Return to website <ArrowUpRight size={16} /></Link></div></main>
  if (!authChecked) return <main className="admin-login"><div className="login-panel"><span className="eyebrow">Secure workspace</span><h1>Checking session...</h1></div></main>
  if (!session) return <main className="admin-login"><form className="login-panel" onSubmit={signIn}><Logo /><span className="eyebrow">Secure workspace</span><h1>Admin sign in</h1><p>Use the Supabase Auth account created for your authorized admin.</p>{authError && <div className="form-error" role="alert">{authError}</div>}<input aria-label="Email address" placeholder="Email address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /><input aria-label="Password" placeholder="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /><button className="button primary" type="submit">Continue <ArrowUpRight size={16} /></button></form></main>

  const visibleEnquiries = enquiries.filter((item) => (filter === 'All' || item.status === filter) && `${item.name} ${item.company_name} ${item.service}`.toLowerCase().includes(search.toLowerCase()))
  const newCount = enquiries.filter((item) => item.status === 'New').length
  const discussionCount = enquiries.filter((item) => item.status === 'In Discussion').length

  return (
    <main className="dashboard">
      <div className="dashboard-top">
        <div>
          <span className="eyebrow">Synsphere workspace</span>
          <h1>Good morning, team.</h1>
        </div>
        <div className="hero-actions">
          <button className="button ghost" onClick={loadWorkspace}><RefreshCw size={15} /> Refresh</button>
          <button className="button ghost" onClick={() => supabase.auth.signOut()}><LogOut size={15} /> Sign out</button>
        </div>
      </div>
      {authError && <div className="form-error" role="alert">{authError}</div>}
      {message && <div className="success"><Check size={16} /> {message}</div>}

      <nav className="dashboard-section-nav" aria-label="Admin dashboard sections">
        <div className="dashboard-section-nav__items">
          {dashboardSections.map(({ id, label }) => (
            <button
              type="button"
              className={`dashboard-section-nav__button${activeSection === id ? ' is-active' : ''}`}
              aria-current={activeSection === id ? 'page' : undefined}
              key={id}
              onClick={() => setActiveSection(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {activeSection === 'overview' && (
        <div className="dashboard-stats" id="overview">
          {[[enquiries.length, 'Total enquiries'], [newCount, 'New enquiries'], [discussionCount, 'In discussion'], [projects.length, 'Total projects'], [contacts.length, 'Contact messages']].map(([value, label]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{loading ? '...' : value}</strong>
              <small>Live from Supabase</small>
            </div>
          ))}
        </div>
      )}

      {activeSection === 'enquiries' && <section className="dashboard-table" id="enquiries">
        <div className="table-heading">
          <div><span className="eyebrow">Pipeline</span><h2>Recent enquiries</h2></div>
          <div className="table-tools">
            <div className="search">
              <input aria-label="Search enquiries" placeholder="Search enquiries" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <select aria-label="Filter status" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option>All</option>
              {statuses.map((status) => <option key={status}>{status}</option>)}
            </select>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Name</th><th>Company</th><th>Country</th><th>Service</th><th>Budget</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>
              {visibleEnquiries.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td><td>{item.company_name || '-'}</td><td>{item.country || '-'}</td>
                  <td>{item.service}</td><td>{item.budget || '-'}</td><td>{new Date(item.created_at).toLocaleDateString()}</td>
                  <td>
                    <select className="status-select" value={item.status} onChange={(event) => updateStatus(item.id, event.target.value)}>
                      {statuses.map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visibleEnquiries.length && <p className="empty-state">No enquiries match this view.</p>}
        </div>
      </section>}

      {activeSection === 'contact-messages' && <section className="dashboard-table" id="contact-messages">
        <div className="table-heading">
          <div><span className="eyebrow">Contacts</span><h2>Recent contact messages</h2></div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Message</th><th>Date</th></tr></thead>
            <tbody>
              {contacts.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td><td>{item.email}</td><td>{item.phone || '-'}</td>
                  <td>{item.message}</td><td>{new Date(item.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!contacts.length && <p className="empty-state">No contact messages yet.</p>}
        </div>
      </section>}

      {activeSection === 'projects' && <>
      <section className="dashboard-table project-manager" id="projects">
        <div className="table-heading">
          <div><span className="eyebrow">Portfolio</span><h2>Project management</h2></div>
          <button className="button primary" onClick={() => openProjectEditor(emptyProject)}><Plus size={15} /> Add project</button>
        </div>
        <div className="project-admin-list">
          {projects.map((item) => (
            <article key={item.id}>
              <div>
                <span className="tag">{item.category || 'Case study'}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
              <div className="project-admin-actions">
                <button aria-label={`Edit ${item.title}`} onClick={() => openProjectEditor({ ...item, technologies: (item.technologies || []).join(', ') })}><Save size={15} /></button>
                <button aria-label={`Delete ${item.title}`} onClick={() => deleteProject(item.id)}><Trash2 size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {project && (
        <div className="modal-backdrop">
          <form className="project-modal" onSubmit={saveProject}>
            <button type="button" className="modal-close" onClick={closeProjectEditor} disabled={savingProject} aria-label="Close project editor"><X /></button>
            <span className="eyebrow">{project.id ? 'Edit project' : 'New project'}</span>
            <h2>Project details</h2>
            <label>Title<input name="title" defaultValue={project.title} required disabled={savingProject} /></label>
            <label>Category<input name="category" defaultValue={project.category} disabled={savingProject} /></label>
            <label>Description<textarea name="description" defaultValue={project.description} rows="4" required disabled={savingProject} /></label>
            <label>Technologies<input name="technologies" defaultValue={project.technologies} placeholder="React, Python, Supabase" disabled={savingProject} /></label>
            <div className="project-image-field">
              <label htmlFor="project-image-file">Project image</label>
              <input id="project-image-file" className="project-image-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={selectProjectImage} disabled={savingProject} aria-describedby="project-image-help" />
              <small id="project-image-help">PNG, JPEG or WebP. Maximum file size: 5 MB.</small>
              {selectedImagePreview || project.image_url
                ? <img className="project-image-preview" src={selectedImagePreview || project.image_url} alt={`${project.title || 'Project'} preview`} />
                : <div className="project-image-empty"><Image size={24} /><span>No project image selected</span></div>}
            </div>
            {projectError && <div className="form-error" role="alert">{projectError}</div>}
            {projectSaveStage === 'uploading' && <p className="project-upload-status" role="status"><LoaderCircle size={16} className="project-upload-spinner" /> Uploading image…</p>}
            {projectSaveStage === 'saving' && <p className="project-upload-status" role="status"><LoaderCircle size={16} className="project-upload-spinner" /> Saving project…</p>}
            <label className="check-label"><input type="checkbox" name="featured" defaultChecked={project.featured} disabled={savingProject} /> Featured project</label>
            <button className="button primary" type="submit" disabled={savingProject}>
              {savingProject
                ? <><LoaderCircle size={15} className="project-upload-spinner" /> {projectSaveStage === 'uploading' ? 'Uploading image…' : 'Saving project…'}</>
                : <><Check size={15} /> Save project</>}
            </button>
          </form>
        </div>
      )}
      </>}

      {activeSection === 'partners' && <PartnerManagement />}
      {activeSection === 'careers-vacancies' && <JobVacancyManagement onMessage={setMessage} />}
      {activeSection === 'job-applications' && <JobApplicationsManagement onMessage={setMessage} />}
      {activeSection === 'website-statistics' && <WebsiteStatistics onMessage={setMessage} />}
    </main>
  )
}

export default AdminWorkspace
