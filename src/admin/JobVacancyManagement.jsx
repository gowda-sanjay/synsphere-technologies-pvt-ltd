import { useEffect, useRef, useState } from 'react'
import { Edit3, Eye, EyeOff, Plus, Save, Trash2, X } from 'lucide-react'
import { deleteJobVacancy, fetchAllJobVacancies, saveJobVacancy, updateJobVacancyStatus } from '../lib/jobVacancies'

const employmentTypes = ['Full-time', 'Part-time', 'Internship', 'Contract']
const workModes = ['On-site', 'Remote', 'Hybrid']
const vacancyStatuses = ['Draft', 'Published', 'Closed']

const emptyVacancy = {
  title: '',
  department: '',
  employment_type: 'Full-time',
  work_location: '',
  work_mode: 'On-site',
  salary_range: '',
  openings: '1',
  job_description: '',
  required_qualifications: '',
  required_skills: '',
  experience_required: '',
  application_deadline: '',
  application_instructions: '',
  status: 'Draft',
}

function getVacancyForm(vacancy = emptyVacancy) {
  return {
    ...emptyVacancy,
    ...vacancy,
    salary_range: vacancy.salary_range || '',
    openings: String(vacancy.openings ?? 1),
    application_deadline: vacancy.application_deadline || '',
    application_instructions: vacancy.application_instructions || '',
  }
}

function JobVacancyManagement({ onMessage }) {
  const [vacancies, setVacancies] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyAction, setBusyAction] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [reloadId, setReloadId] = useState(0)
  const activeRef = useRef(true)

  useEffect(() => {
    activeRef.current = true
    return () => {
      activeRef.current = false
    }
  }, [])

  useEffect(() => {
    let active = true

    fetchAllJobVacancies()
      .then((data) => {
        if (active) setVacancies(data)
      })
      .catch((loadError) => {
        if (!active) return
        console.error('Job vacancy management could not be loaded:', loadError)
        setError(loadError.message || 'Job vacancies could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [reloadId])

  function updateField(event) {
    const { name, value } = event.target
    setEditing((current) => ({ ...current, [name]: value }))
  }

  function openVacancyForm(vacancy = null) {
    setError('')
    setEditing(vacancy ? getVacancyForm(vacancy) : getVacancyForm())
  }

  function closeVacancyForm() {
    if (saving) return
    setEditing(null)
    setError('')
  }

  function reloadVacancies() {
    setLoading(true)
    setError('')
    setReloadId((current) => current + 1)
  }

  async function submitVacancy(event) {
    event.preventDefault()
    if (saving || !editing) return

    const requiredFields = [
      'title',
      'department',
      'work_location',
      'job_description',
      'required_qualifications',
      'required_skills',
      'experience_required',
      'application_instructions',
    ]
    if (requiredFields.some((field) => !String(editing[field] || '').trim())) {
      setError('Complete all required fields before saving.')
      return
    }

    const openings = Number(editing.openings)
    if (!Number.isInteger(openings) || openings < 1) {
      setError('Number of openings must be a whole number greater than zero.')
      return
    }

    const payload = {
      title: editing.title.trim(),
      department: editing.department.trim(),
      employment_type: editing.employment_type,
      work_location: editing.work_location.trim(),
      work_mode: editing.work_mode,
      salary_range: editing.salary_range.trim() || null,
      openings,
      job_description: editing.job_description.trim(),
      required_qualifications: editing.required_qualifications.trim(),
      required_skills: editing.required_skills.trim(),
      experience_required: editing.experience_required.trim(),
      application_deadline: editing.application_deadline || null,
      application_instructions: editing.application_instructions.trim() || null,
      status: editing.status,
    }

    setSaving(true)
    setError('')
    try {
      const saved = await saveJobVacancy(editing.id, payload)
      if (!activeRef.current) return
      setVacancies((current) => editing.id
        ? current.map((vacancy) => vacancy.id === saved.id ? saved : vacancy)
        : [saved, ...current])
      setEditing(null)
      onMessage(editing.id ? 'Job vacancy updated.' : 'Job vacancy created.')
    } catch (saveError) {
      if (!activeRef.current) return
      console.error('Job vacancy could not be saved:', saveError)
      setError(saveError.message || 'Job vacancy could not be saved.')
    } finally {
      if (activeRef.current) setSaving(false)
    }
  }

  async function togglePublished(vacancy) {
    if (busyAction) return
    const status = vacancy.status === 'Published' ? 'Draft' : 'Published'
    setBusyAction({ id: vacancy.id, type: 'status' })
    setError('')
    try {
      const updated = await updateJobVacancyStatus(vacancy.id, status)
      if (!activeRef.current) return
      setVacancies((current) => current.map((item) => item.id === updated.id ? updated : item))
      onMessage(status === 'Published' ? 'Job vacancy published.' : 'Job vacancy unpublished.')
    } catch (statusError) {
      if (!activeRef.current) return
      console.error('Job vacancy status could not be updated:', statusError)
      setError(statusError.message || 'Job vacancy status could not be updated.')
    } finally {
      if (activeRef.current) setBusyAction(null)
    }
  }

  async function removeVacancy(vacancy) {
    if (busyAction) return
    if (!window.confirm(`Delete "${vacancy.title}"? This cannot be undone.`)) return

    setBusyAction({ id: vacancy.id, type: 'delete' })
    setError('')
    try {
      await deleteJobVacancy(vacancy.id)
      if (!activeRef.current) return
      setVacancies((current) => current.filter((item) => item.id !== vacancy.id))
      onMessage('Job vacancy deleted.')
    } catch (deleteError) {
      if (!activeRef.current) return
      console.error('Job vacancy could not be deleted:', deleteError)
      setError(deleteError.message || 'Job vacancy could not be deleted.')
    } finally {
      if (activeRef.current) setBusyAction(null)
    }
  }

  return (
    <section className="dashboard-table job-vacancy-management">
      <div className="table-heading">
        <div>
          <span className="eyebrow">Careers</span>
          <h2>Job Vacancies</h2>
        </div>
        <div className="job-vacancy-heading-actions">
          <button className="button ghost" type="button" onClick={reloadVacancies} disabled={loading || Boolean(busyAction)}>
            Refresh
          </button>
          <button className="button primary" type="button" onClick={() => openVacancyForm()} disabled={saving || Boolean(busyAction)}>
            <Plus size={15} aria-hidden="true" /> Add vacancy
          </button>
        </div>
      </div>
      {error && <div className="form-error job-vacancy-admin-error" role="alert">{error}</div>}
      {loading && <p className="empty-state" role="status">Loading vacancies...</p>}
      {!loading && !vacancies.length && !error && <p className="empty-state">No vacancies have been created.</p>}
      {!loading && vacancies.length > 0 && (
        <div className="job-vacancy-admin-list">
          {vacancies.map((vacancy) => (
            <article className="job-vacancy-admin-card" key={vacancy.id}>
              <div className="job-vacancy-admin-info">
                <span className={`tag job-status-${vacancy.status.toLowerCase()}`}>{vacancy.status}</span>
                <h3>{vacancy.title}</h3>
                <p>{vacancy.department} · {vacancy.employment_type} · {vacancy.work_location}</p>
              </div>
              <div className="job-vacancy-admin-actions">
                <button className="button ghost" type="button" onClick={() => openVacancyForm(vacancy)} disabled={saving || Boolean(busyAction)}>
                  <Edit3 size={14} aria-hidden="true" /> Edit
                </button>
                <button className="button ghost" type="button" onClick={() => togglePublished(vacancy)} disabled={saving || Boolean(busyAction)}>
                  {busyAction?.id === vacancy.id && busyAction.type === 'status'
                    ? 'Updating...'
                    : vacancy.status === 'Published'
                    ? <><EyeOff size={14} aria-hidden="true" /> Unpublish</>
                    : <><Eye size={14} aria-hidden="true" /> Publish</>}
                </button>
                <button className="button ghost job-vacancy-delete" type="button" onClick={() => removeVacancy(vacancy)} disabled={saving || Boolean(busyAction)}>
                  {busyAction?.id === vacancy.id && busyAction.type === 'delete'
                    ? 'Deleting...'
                    : <><Trash2 size={14} aria-hidden="true" /> Delete</>}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {editing && (
        <form className="job-vacancy-form" onSubmit={submitVacancy}>
          <div className="job-vacancy-form-heading">
            <h3>{editing.id ? 'Edit vacancy' : 'Create vacancy'}</h3>
            <button type="button" className="modal-close" aria-label="Close vacancy form" onClick={closeVacancyForm} disabled={saving}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="job-vacancy-form-grid">
            <label>Job title
              <input name="title" value={editing.title} onChange={updateField} required maxLength={160} disabled={saving} />
            </label>
            <label>Department
              <input name="department" value={editing.department} onChange={updateField} required maxLength={120} disabled={saving} />
            </label>
            <label>Employment type
              <select name="employment_type" value={editing.employment_type} onChange={updateField} disabled={saving}>
                {employmentTypes.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label>Work location
              <input name="work_location" value={editing.work_location} onChange={updateField} required maxLength={160} disabled={saving} />
            </label>
            <label>Work mode
              <select name="work_mode" value={editing.work_mode} onChange={updateField} disabled={saving}>
                {workModes.map((mode) => <option key={mode}>{mode}</option>)}
              </select>
            </label>
            <label>Salary range <span>(optional)</span>
              <input name="salary_range" value={editing.salary_range} onChange={updateField} maxLength={120} disabled={saving} />
            </label>
            <label>Number of openings
              <input name="openings" type="number" min="1" step="1" value={editing.openings} onChange={updateField} required disabled={saving} />
            </label>
            <label>Experience required
              <input name="experience_required" value={editing.experience_required} onChange={updateField} required maxLength={160} disabled={saving} />
            </label>
            <label>Application deadline <span>(optional)</span>
              <input name="application_deadline" type="date" value={editing.application_deadline} onChange={updateField} disabled={saving} />
            </label>
            <label>Vacancy status
              <select name="status" value={editing.status} onChange={updateField} disabled={saving}>
                {vacancyStatuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
            <label className="job-vacancy-field-wide">Job description
              <textarea name="job_description" rows="4" value={editing.job_description} onChange={updateField} required disabled={saving} />
            </label>
            <label className="job-vacancy-field-wide">Required qualifications
              <textarea name="required_qualifications" rows="3" value={editing.required_qualifications} onChange={updateField} required disabled={saving} />
            </label>
            <label className="job-vacancy-field-wide">Required skills
              <textarea name="required_skills" rows="3" value={editing.required_skills} onChange={updateField} required disabled={saving} />
            </label>
            <label className="job-vacancy-field-wide">Application instructions or application link
              <textarea name="application_instructions" rows="2" value={editing.application_instructions} onChange={updateField} required disabled={saving} />
            </label>
          </div>
          <div className="job-vacancy-form-actions">
            <button className="button ghost" type="button" onClick={closeVacancyForm} disabled={saving}>Cancel</button>
            <button className="button primary" type="submit" disabled={saving}>
              {saving ? 'Saving...' : <><Save size={15} aria-hidden="true" /> Save vacancy</>}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

export default JobVacancyManagement
