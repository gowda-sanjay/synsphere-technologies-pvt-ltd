import { useState } from 'react'
import { ArrowUpRight, BriefcaseBusiness, Camera, Check, Mail } from 'lucide-react'
import { company, contactEmails } from '../data/site'
import { createContact, createEnquiry, isSupabaseConfigured, uploadEnquiryAttachment } from '../lib/supabase'
import FormattedText from '../components/FormattedText'

const serviceOptions = ['Software Development', 'Web Development', 'Mobile Development', 'Data Collection', 'Data Processing', 'Data Annotation', 'Data Analytics', 'AI/ML', 'Generative AI', 'Automation', 'API Integration', 'Technical Support', 'Other']
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
const attachmentMimeTypes = new Map([
  ['pdf', 'application/pdf'],
  ['doc', 'application/msword'],
  ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['png', 'image/png'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
])

function validateAttachment(file) {
  if (!file || !file.name) return ''
  if (file.size === 0) return 'The selected file is empty. Choose a valid attachment.'
  if (file.size > MAX_ATTACHMENT_BYTES) return 'Attachments must be 10 MB or smaller.'

  const extension = file.name.split('.').pop()?.toLowerCase()
  const expectedMimeType = extension ? attachmentMimeTypes.get(extension) : null
  if (!expectedMimeType || file.type.toLowerCase() !== expectedMimeType) {
    return 'Unsupported file. Choose a PDF, DOC, DOCX, PNG, JPG, or JPEG file with a matching file type.'
  }

  return ''
}

function OfficialEmailContacts() {
  return <div className="official-email-list" aria-label="Official email contacts">
    <a href={`mailto:${contactEmails.enquiries}`}>
      <Mail size={17} aria-hidden="true" />
      <span><small>General Enquiries</small><strong>{contactEmails.enquiries}</strong></span>
    </a>
    <a href={`mailto:${contactEmails.careers}?subject=Careers%20and%20Job%20Openings`}>
      <BriefcaseBusiness size={17} aria-hidden="true" />
      <span><small>HR &amp; Careers · Job Openings</small><strong>{contactEmails.careers}</strong></span>
    </a>
  </div>
}

function ContactPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [attachmentError, setAttachmentError] = useState('')
  const [sending, setSending] = useState(false)

  function handleAttachmentChange(event) {
    setAttachmentError(validateAttachment(event.currentTarget.files?.[0]))
  }

  async function submit(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const value = (name) => String(form.get(name) ?? '').trim()
    const attachment = form.get('attachment')
    const name = value('name')
    const email = value('email')
    const service = value('service')
    const description = value('description')
    const attachmentValidationError = validateAttachment(attachment)
    if (attachmentValidationError) {
      setAttachmentError(attachmentValidationError)
      return
    }
    setAttachmentError('')
    if (!name || !email || !service || !description) {
      setError('Please complete the required fields so we can understand your request.')
      return
    }
    setSending(true); setError('')
    try {
      let attachmentUrl = null
      try {
        attachmentUrl = await uploadEnquiryAttachment(attachment)
      } catch (attachmentError) {
        console.warn('Synsphere attachment upload failed; continuing without attachment:', attachmentError)
      }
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
        attachment_url: attachmentUrl,
        source: value('source'),
      })
      try {
        await createContact({ name, email, phone: value('phone'), message: description })
      } catch (contactError) {
        console.warn('Synsphere contact mirror insert failed after enquiry was stored:', contactError)
      }
      setSent(true); formElement.reset()
    } catch (submissionError) {
      console.error('Synsphere enquiry submission failed:', submissionError)
      const details = [submissionError.message, submissionError.code, submissionError.details, submissionError.hint].filter(Boolean).join(' | ')
      setError(`We could not send your enquiry: ${details || 'Supabase returned an unknown error.'}`)
    } finally { setSending(false) }
  }
  return (
    <>
      <section className="page-intro">
        <h1><FormattedText>Contact Us</FormattedText></h1>
        <p><FormattedText>Let's discuss your next project.</FormattedText></p>
      </section>
      <section className="section contact-layout">
        <div className="contact-info">
          <span className="eyebrow"><FormattedText>{company.name}</FormattedText></span>
          <h2>Good work starts with a clear conversation.</h2>
          <div className="contact-detail"><span>Based in</span><b><FormattedText>{company.location}</FormattedText></b></div>
          <div className="contact-detail"><span>Email</span><b><FormattedText>{company.email}</FormattedText></b></div>
          <OfficialEmailContacts />
          <div className="contact-links">
            <a href={`mailto:${company.email}`} aria-label="Email Synsphere Technologies">Email us <ArrowUpRight size={15} /></a>
            <a href={company.instagram} target="_blank" rel="noopener noreferrer" aria-label="Synsphere Technologies Instagram"><Camera size={15} /> Instagram</a>
            <a href={company.linkedin} target="_blank" rel="noopener noreferrer" aria-label="Synsphere Technologies LinkedIn"><BriefcaseBusiness size={15} /> LinkedIn</a>
          </div>
        </div>
        {sent ? (
          <div className="success">
            <Check size={24} />
            <h3>Thank you! Your enquiry has been submitted successfully.</h3>
            <p>Our team will review your requirement and contact you shortly.</p>
          </div>
        ) : (
          <form className="quote-form" onSubmit={submit}>
            <div className="form-heading">
              <span className="eyebrow">Start a conversation</span>
              <h2>Tell us what you’re building.</h2>
              <p>Share a little context. We’ll bring the right questions and people to the first call.</p>
            </div>
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="form-grid">
              <label>Full name *<input name="name" placeholder="Your name" required /></label>
              <label>Company name<input name="company" placeholder="Company or organization" /></label>
              <label>Business email *<input name="email" type="email" placeholder="you@company.com" required /></label>
              <label>Phone number<input name="phone" placeholder="Optional" /></label>
              <label>Country<input name="country" placeholder="Where are you based?" /></label>
              <label>Service required *
                <select name="service" defaultValue="" required>
                  <option value="" disabled>Select a service</option>
                  {serviceOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>Estimated budget
                <select name="budget" defaultValue="">
                  <option value="">Select a range</option>
                  <option>Below $1,000</option>
                  <option>$1,000-$5,000</option>
                  <option>$5,000-$10,000</option>
                  <option>$10,000+</option>
                  <option>Discuss with us</option>
                </select>
              </label>
              <label>Project timeline
                <select name="timeline" defaultValue="">
                  <option value="">Select a timeline</option>
                  <option>ASAP</option>
                  <option>1 Month</option>
                  <option>1-3 Months</option>
                  <option>3-6 Months</option>
                  <option>Flexible</option>
                </select>
              </label>
              <label className="full">Project description *<textarea name="description" rows="5" placeholder="What would you like to make possible?" required /></label>
              <label className="full">File upload
                <input
                  name="attachment"
                  type="file"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                  onChange={handleAttachmentChange}
                  aria-invalid={Boolean(attachmentError)}
                  aria-describedby={attachmentError ? 'contact-attachment-error' : undefined}
                />
                <small>PDF, DOC, DOCX, PNG, JPG, or JPEG. Maximum file size: 10 MB.</small>
                {attachmentError && <small id="contact-attachment-error" className="form-error" role="alert">{attachmentError}</small>}
              </label>
              <label className="full">How did you hear about us?<input name="source" placeholder="Search, referral, LinkedIn..." /></label>
            </div>
            <button className="button primary" type="submit" disabled={sending}>
              {sending ? 'Sending...' : 'Send project request'} <ArrowUpRight size={16} />
            </button>
            <small>{isSupabaseConfigured ? 'Your enquiry will be stored securely in Supabase.' : 'Demo mode is active. Configure Supabase before launch.'}</small>
          </form>
        )}
      </section>
    </>
  )
}

export default ContactPage
