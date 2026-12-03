import { useState } from 'react'
import { CheckCircle2, LoaderCircle, X } from 'lucide-react'
import { createJobApplication } from '../lib/jobApplications'
import TurnstileWidget from '../components/TurnstileWidget'

const MAX_RESUME_BYTES = 5 * 1024 * 1024

const initialForm = {
  applicant_name: '',
  email: '',
  mobile: '',
  location: '',
  experience: '',
  qualification: '',
  skills: '',
  cover_letter: '',
}

function isValidMobile(value) {
  const digits = value.replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 15
}

export default function JobApplicationForm({ vacancy, onClose }) {
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || ''
  const [form, setForm] = useState(initialForm)
  const [resume, setResume] = useState(null)
  const [error, setError] = useState('')
  const [captchaError, setCaptchaError] = useState('')
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaResetSignal, setCaptchaResetSignal] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [reference, setReference] = useState('')

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function selectResume(event) {
    const file = event.target.files?.[0] || null
    setResume(null)
    setError('')
    if (!file) return

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Upload your resume as a PDF file.')
      event.target.value = ''
      return
    }

    if (file.size === 0 || file.size > MAX_RESUME_BYTES) {
      setError('Your PDF resume must be no larger than 5 MB.')
      event.target.value = ''
      return
    }

    const signature = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer())
    if (signature !== '%PDF-') {
      setError('The selected file is not a valid PDF document.')
      event.target.value = ''
      return
    }

    setResume(file)
  }

  async function submitApplication(event) {
    event.preventDefault()
    setError('')

    if (!resume) {
      setError('Please attach your PDF resume.')
      return
    }
    if (!isValidMobile(form.mobile)) {
      setError('Enter a valid mobile number with 7 to 15 digits.')
      return
    }
    if (!captchaToken) {
      setError(captchaError || 'Complete the verification before submitting.')
      return
    }

    setSubmitting(true)
    try {
      const result = await createJobApplication({
        ...form,
        job_vacancy_id: vacancy.id,
        captcha_token: captchaToken,
        email: form.email.trim().toLowerCase(),
        mobile: form.mobile.trim(),
        applicant_name: form.applicant_name.trim(),
        location: form.location.trim(),
        experience: form.experience.trim(),
        qualification: form.qualification.trim(),
        skills: form.skills.trim(),
        cover_letter: form.cover_letter.trim(),
      }, resume)
      setReference(result.application_reference)
    } catch (submissionError) {
      console.error('Job application submission failed:', submissionError)
      setError(submissionError.message || 'Your application could not be submitted. Please try again.')
      setCaptchaToken('')
      setCaptchaResetSignal((current) => current + 1)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="modal-backdrop job-application-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose()
      }}
    >
      <section
        className="job-application-modal glass-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby="job-application-title"
      >
        <button className="modal-close" type="button" aria-label="Close application form" onClick={onClose} disabled={submitting}>
          <X aria-hidden="true" />
        </button>
        {reference ? (
          <div className="job-application-success" role="status">
            <CheckCircle2 size={42} aria-hidden="true" />
            <span className="eyebrow">Application received</span>
            <h2 id="job-application-title">Thank you for applying</h2>
            <p>Your application for <strong>{vacancy.title}</strong> has been submitted successfully.</p>
            <p className="job-application-reference">Reference: <strong>{reference}</strong></p>
            <button className="button primary" type="button" onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <span className="eyebrow">{vacancy.department}</span>
            <h2 id="job-application-title">Apply for {vacancy.title}</h2>
            <p className="job-application-intro">Complete the form below. Required fields are marked.</p>
            <form className="job-application-form" onSubmit={submitApplication}>
              <div className="job-application-form-grid">
                <label>
                  Full name <span aria-hidden="true">*</span>
                  <input name="applicant_name" autoComplete="name" value={form.applicant_name} onChange={updateField} required maxLength={160} />
                </label>
                <label>
                  Email address <span aria-hidden="true">*</span>
                  <input name="email" type="email" autoComplete="email" value={form.email} onChange={updateField} required maxLength={254} />
                </label>
                <label>
                  Mobile number <span aria-hidden="true">*</span>
                  <input name="mobile" type="tel" autoComplete="tel" value={form.mobile} onChange={updateField} required maxLength={30} />
                </label>
                <label>
                  Current location <span aria-hidden="true">*</span>
                  <input name="location" autoComplete="address-level2" value={form.location} onChange={updateField} required maxLength={160} />
                </label>
                <label>
                  Experience level <span aria-hidden="true">*</span>
                  <input name="experience" value={form.experience} onChange={updateField} required maxLength={120} />
                </label>
                <label>
                  Highest qualification <span aria-hidden="true">*</span>
                  <input name="qualification" value={form.qualification} onChange={updateField} required maxLength={160} />
                </label>
                <label className="job-application-field-wide">
                  Skills <span aria-hidden="true">*</span>
                  <textarea name="skills" rows="3" value={form.skills} onChange={updateField} required maxLength={3000} />
                </label>
                <label className="job-application-field-wide">
                  Cover letter <span>(optional)</span>
                  <textarea name="cover_letter" rows="4" value={form.cover_letter} onChange={updateField} maxLength={8000} />
                </label>
                <label className="job-application-field-wide">
                  Resume (PDF, max 5 MB) <span aria-hidden="true">*</span>
                  <input name="resume" type="file" accept=".pdf,application/pdf" onChange={selectResume} required />
                  {resume && <span className="job-resume-selected">{resume.name}</span>}
                </label>
              </div>
              <TurnstileWidget
                siteKey={turnstileSiteKey}
                resetSignal={captchaResetSignal}
                onToken={(token) => {
                  setCaptchaToken(token)
                  if (token) setCaptchaError('')
                }}
                onError={setCaptchaError}
              />
              {captchaError && <p className="job-application-error" role="alert">{captchaError}</p>}
              {error && <p className="job-application-error" role="alert">{error}</p>}
              <div className="job-application-actions">
                <button className="button ghost" type="button" onClick={onClose} disabled={submitting}>Cancel</button>
                <button className="button primary" type="submit" disabled={submitting || !turnstileSiteKey || !captchaToken}>
                  {submitting ? <><LoaderCircle className="job-application-spinner" size={16} aria-hidden="true" /> Submitting...</> : 'Submit application'}
                </button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
