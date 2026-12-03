import { useEffect, useMemo, useState } from 'react'
import { Download, LoaderCircle, Search, Trash2, X } from 'lucide-react'
import {
  createJobResumeDownloadUrl,
  deleteJobApplication,
  deleteJobResumeIfUnreferenced,
  fetchJobApplications,
  updateJobApplication,
} from '../lib/jobApplications'

const APPLICATION_STATUSES = [
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Rejected',
  'Hired',
]

function getVacancy(application) {
  return Array.isArray(application.job_vacancies)
    ? application.job_vacancies[0]
    : application.job_vacancies
}

function formatApplicationDate(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function JobApplicationsManagement({ onMessage }) {
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [vacancyFilter, setVacancyFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selected, setSelected] = useState(null)
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [downloadUrl, setDownloadUrl] = useState('')
  const [downloadLoading, setDownloadLoading] = useState(false)

  useEffect(() => {
    let active = true
    fetchJobApplications()
      .then((data) => {
        if (active) setApplications(data)
      })
      .catch((loadError) => {
        if (!active) return
        console.error('Job applications could not be loaded:', loadError)
        setError(loadError.message || 'Job applications could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const vacancies = useMemo(() => {
    const unique = new Map()
    applications.forEach((application) => {
      const vacancy = getVacancy(application)
      if (vacancy?.id) unique.set(vacancy.id, vacancy)
    })
    return [...unique.values()].sort((first, second) => first.title.localeCompare(second.title))
  }, [applications])

  const filteredApplications = useMemo(() => {
    const query = search.trim().toLowerCase()
    return applications.filter((application) => {
      const vacancy = getVacancy(application)
      const matchesQuery = !query
        || [application.applicant_name, application.email, vacancy?.title]
          .some((value) => value?.toLowerCase().includes(query))
      const matchesVacancy = vacancyFilter === 'All' || application.job_vacancy_id === vacancyFilter
      const matchesStatus = statusFilter === 'All' || application.application_status === statusFilter
      return matchesQuery && matchesVacancy && matchesStatus
    })
  }, [applications, search, statusFilter, vacancyFilter])

  function openApplication(application) {
    setSelected(application)
    setDraft({
      application_status: application.application_status,
      interview_date: application.interview_date || '',
      admin_notes: application.admin_notes || '',
    })
    setDownloadUrl('')
    setError('')
  }

  function closeApplication() {
    if (saving) return
    setSelected(null)
    setDraft(null)
    setDownloadUrl('')
  }

  async function saveApplication(event) {
    event.preventDefault()
    if (!selected || !draft) return
    setSaving(true)
    setError('')
    try {
      const updated = await updateJobApplication(selected.id, {
        application_status: draft.application_status,
        interview_date: draft.interview_date || null,
        admin_notes: draft.admin_notes.trim() || null,
      })
      const next = { ...selected, ...updated }
      setApplications((items) => items.map((item) => item.id === selected.id ? next : item))
      setSelected(next)
      setDraft({
        application_status: updated.application_status,
        interview_date: updated.interview_date || '',
        admin_notes: updated.admin_notes || '',
      })
      onMessage('Job application updated successfully.')
    } catch (saveError) {
      console.error('Job application could not be updated:', saveError)
      setError(saveError.message || 'Job application could not be updated.')
    } finally {
      setSaving(false)
    }
  }

  async function downloadResume() {
    if (!selected?.resume_path) return
    setDownloadLoading(true)
    setError('')
    try {
      const url = await createJobResumeDownloadUrl(selected.resume_path)
      setDownloadUrl(url)
    } catch (downloadError) {
      console.error('Secure resume download link could not be created:', downloadError)
      setError(downloadError.message || 'Resume download is unavailable.')
    } finally {
      setDownloadLoading(false)
    }
  }

  async function removeApplication(application) {
    const confirmed = window.confirm(`Delete the application from ${application.applicant_name}? This cannot be undone.`)
    if (!confirmed) return

    try {
      await deleteJobApplication(application.id)
      setApplications((items) => items.filter((item) => item.id !== application.id))
      if (selected?.id === application.id) closeApplication()
      if (application.resume_path) {
        try {
          const resumeRemoved = await deleteJobResumeIfUnreferenced(application.resume_path)
          if (!resumeRemoved) {
            onMessage('Application deleted; its resume was retained because another application still references it.')
            return
          }
        } catch (resumeError) {
          console.error('Application was deleted but its resume could not be removed:', resumeError)
          onMessage('Application deleted, but its resume file could not be removed. Please review Storage cleanup.')
          return
        }
      }
      onMessage('Job application and resume deleted.')
    } catch (deleteError) {
      console.error('Job application could not be deleted:', deleteError)
      setError(deleteError.message || 'Job application could not be deleted.')
    }
  }

  return (
    <>
      <section className="dashboard-table job-applications-management">
        <div className="table-heading">
          <div>
            <span className="eyebrow">Recruitment</span>
            <h2>Job Applications</h2>
          </div>
          <span className="job-application-count">{applications.length} total</span>
        </div>
        <div className="job-application-filters">
          <label className="job-application-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search applicant, email or job title"
              aria-label="Search job applications"
            />
          </label>
          <select aria-label="Filter by vacancy" value={vacancyFilter} onChange={(event) => setVacancyFilter(event.target.value)}>
            <option value="All">All vacancies</option>
            {vacancies.map((vacancy) => <option value={vacancy.id} key={vacancy.id}>{vacancy.title}</option>)}
          </select>
          <select aria-label="Filter by application status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="All">All statuses</option>
            {APPLICATION_STATUSES.map((status) => <option value={status} key={status}>{status}</option>)}
          </select>
        </div>
        {error && !selected && <p className="job-vacancy-feedback job-vacancy-error" role="alert">{error}</p>}
        {loading && <p className="job-vacancy-feedback" role="status">Loading applications...</p>}
        {!loading && !error && !filteredApplications.length && (
          <p className="job-vacancy-feedback">No applications match these filters.</p>
        )}
        {!loading && filteredApplications.length > 0 && (
          <div className="job-applications-list">
            {filteredApplications.map((application) => {
              const vacancy = getVacancy(application)
              return (
                <article className="job-application-admin-card" key={application.id}>
                  <button className="job-application-admin-summary" type="button" onClick={() => openApplication(application)}>
                    <span className="job-application-admin-name">
                      <strong>{application.applicant_name}</strong>
                      <span>{application.email}</span>
                    </span>
                    <span className="job-application-admin-role">
                      <strong>{vacancy?.title || 'Vacancy unavailable'}</strong>
                      <span>{application.application_status}</span>
                    </span>
                    <span className="job-application-admin-date">{formatApplicationDate(application.applied_at)}</span>
                  </button>
                  <button
                    className="button ghost job-application-delete"
                    type="button"
                    aria-label={`Delete application from ${application.applicant_name}`}
                    onClick={() => removeApplication(application)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {selected && draft && (
        <div
          className="modal-backdrop job-application-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeApplication()
          }}
        >
          <section className="job-application-modal glass-surface job-application-admin-modal" role="dialog" aria-modal="true" aria-labelledby="job-application-admin-title">
            <button className="modal-close" type="button" aria-label="Close application details" onClick={closeApplication} disabled={saving}>
              <X aria-hidden="true" />
            </button>
            <span className="eyebrow">{selected.application_reference}</span>
            <h2 id="job-application-admin-title">{selected.applicant_name}</h2>
            <p className="job-application-admin-job">
              {getVacancy(selected)?.title || 'Vacancy unavailable'} · Applied {formatApplicationDate(selected.applied_at)}
            </p>
            <div className="job-application-candidate-details">
              <p><strong>Email</strong><a href={`mailto:${selected.email}`}>{selected.email}</a></p>
              <p><strong>Mobile</strong><a href={`tel:${selected.mobile}`}>{selected.mobile}</a></p>
              <p><strong>Location</strong><span>{selected.location}</span></p>
              <p><strong>Experience</strong><span>{selected.experience}</span></p>
              <p><strong>Qualification</strong><span>{selected.qualification}</span></p>
              <p><strong>Skills</strong><span>{selected.skills}</span></p>
              {selected.cover_letter && <p className="job-application-candidate-wide"><strong>Cover letter</strong><span>{selected.cover_letter}</span></p>}
            </div>
            <div className="job-application-resume">
              {downloadUrl
                ? <a className="button ghost" href={downloadUrl}><Download size={15} aria-hidden="true" /> Download resume</a>
                : (
                  <button className="button ghost" type="button" onClick={downloadResume} disabled={downloadLoading}>
                    {downloadLoading ? <LoaderCircle className="job-application-spinner" size={15} aria-hidden="true" /> : <Download size={15} aria-hidden="true" />}
                    Prepare secure resume download
                  </button>
                )}
              {downloadUrl && <span className="job-application-link-expiry">Private link expires in 60 seconds.</span>}
            </div>
            <form className="job-application-admin-form" onSubmit={saveApplication}>
              <label>
                Application status
                <select value={draft.application_status} onChange={(event) => setDraft((current) => ({ ...current, application_status: event.target.value }))}>
                  {APPLICATION_STATUSES.map((status) => <option value={status} key={status}>{status}</option>)}
                </select>
              </label>
              <label>
                Interview date
                <input type="date" value={draft.interview_date} onChange={(event) => setDraft((current) => ({ ...current, interview_date: event.target.value }))} />
              </label>
              <label className="job-application-field-wide">
                Admin notes
                <textarea rows="3" maxLength={5000} value={draft.admin_notes} onChange={(event) => setDraft((current) => ({ ...current, admin_notes: event.target.value }))} />
              </label>
              {error && <p className="job-application-error job-application-field-wide" role="alert">{error}</p>}
              <div className="job-application-actions job-application-field-wide">
                <button className="button ghost job-application-delete" type="button" onClick={() => removeApplication(selected)} disabled={saving}>
                  <Trash2 size={15} aria-hidden="true" /> Delete application
                </button>
                <button className="button primary" type="submit" disabled={saving}>
                  {saving && <LoaderCircle className="job-application-spinner" size={15} aria-hidden="true" />}
                  {saving ? 'Saving...' : 'Save updates'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  )
}

export default JobApplicationsManagement
