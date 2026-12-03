import { useEffect, useState } from 'react'
import { ArrowUpRight, BriefcaseBusiness, CalendarDays, MapPin, X } from 'lucide-react'
import { fetchPublishedJobVacancies } from '../lib/jobVacancies'
import JobApplicationForm from './JobApplicationForm'

function formatDate(value) {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}

function JobDetails({ vacancy, onClose, onApply }) {
  const applicationInstructions = vacancy.application_instructions?.trim()

  return (
    <div className="modal-backdrop job-details-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section
        className="job-details-modal glass-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby="job-details-title"
        tabIndex="-1"
      >
        <button className="modal-close" type="button" aria-label="Close job details" onClick={onClose}>
          <X aria-hidden="true" />
        </button>
        <span className="eyebrow">{vacancy.department}</span>
        <h2 id="job-details-title">{vacancy.title}</h2>
        <div className="job-details-meta">
          <span><MapPin size={15} aria-hidden="true" /> {vacancy.work_location} · {vacancy.work_mode}</span>
          <span><BriefcaseBusiness size={15} aria-hidden="true" /> {vacancy.employment_type} · {vacancy.experience_required}</span>
          {vacancy.application_deadline && (
            <span><CalendarDays size={15} aria-hidden="true" /> Apply by {formatDate(vacancy.application_deadline)}</span>
          )}
        </div>
        {vacancy.salary_range && <p className="job-salary">{vacancy.salary_range}</p>}
        <div className="job-details-copy">
          <h3>Job description</h3>
          <p>{vacancy.job_description}</p>
          <h3>Required qualifications</h3>
          <p>{vacancy.required_qualifications}</p>
          <h3>Required skills</h3>
          <p>{vacancy.required_skills}</p>
          {applicationInstructions && (
            <>
              <h3>Application instructions</h3>
              <p>{applicationInstructions}</p>
            </>
          )}
        </div>
        <button className="button primary" type="button" onClick={onApply}>
          Apply Now <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </section>
    </div>
  )
}

export default function CareersVacancies() {
  const [vacancies, setVacancies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedVacancy, setSelectedVacancy] = useState(null)
  const [applicationVacancy, setApplicationVacancy] = useState(null)

  useEffect(() => {
    let active = true

    fetchPublishedJobVacancies()
      .then((data) => {
        if (active) setVacancies(data)
      })
      .catch((loadError) => {
        if (!active) return
        console.error('Published job vacancies could not be loaded:', loadError)
        setError(loadError.message || 'Job vacancies could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!selectedVacancy && !applicationVacancy) return undefined

    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setSelectedVacancy(null)
        setApplicationVacancy(null)
      }
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [selectedVacancy, applicationVacancy])

  return (
    <>
      <section className="section careers-vacancies">
        <div className="section-header">
          <span className="eyebrow">Current openings</span>
          <h2>Explore career opportunities</h2>
        </div>
        {loading && <p className="job-vacancy-feedback" role="status">Loading current openings...</p>}
        {!loading && error && <p className="job-vacancy-feedback job-vacancy-error" role="alert">{error}</p>}
        {!loading && !error && !vacancies.length && (
          <p className="job-vacancy-feedback">No current openings. Please check back later.</p>
        )}
        {!loading && !error && vacancies.length > 0 && (
          <div className="job-vacancy-grid">
            {vacancies.map((vacancy) => {
              return (
                <article className="job-vacancy-card glass-surface glass-card" key={vacancy.id}>
                  <div className="job-vacancy-heading">
                    <div>
                      <span className="job-department">{vacancy.department}</span>
                      <h3>{vacancy.title}</h3>
                    </div>
                    {vacancy.application_deadline && (
                      <span className="job-deadline">
                        <CalendarDays size={14} aria-hidden="true" />
                        {formatDate(vacancy.application_deadline)}
                      </span>
                    )}
                  </div>
                  <div className="job-vacancy-meta">
                    <span><MapPin size={15} aria-hidden="true" /> {vacancy.work_location} · {vacancy.work_mode}</span>
                    <span><BriefcaseBusiness size={15} aria-hidden="true" /> {vacancy.employment_type}</span>
                    <span>{vacancy.experience_required}</span>
                  </div>
                  <div className="job-vacancy-actions">
                    <button className="button ghost" type="button" onClick={() => setSelectedVacancy(vacancy)}>
                      View Details
                    </button>
                    <button className="button primary" type="button" onClick={() => setApplicationVacancy(vacancy)}>
                      Apply Now <ArrowUpRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
      {selectedVacancy && (
        <JobDetails
          vacancy={selectedVacancy}
          onClose={() => setSelectedVacancy(null)}
          onApply={() => {
            setSelectedVacancy(null)
            setApplicationVacancy(selectedVacancy)
          }}
        />
      )}
      {applicationVacancy && <JobApplicationForm vacancy={applicationVacancy} onClose={() => setApplicationVacancy(null)} />}
    </>
  )
}
