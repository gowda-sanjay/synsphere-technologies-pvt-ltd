import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import PartnerCard, { PartnerLogo } from '../partners/PartnerCard'
import {
  createPartnerRecord,
  deletePartnerLogo,
  deletePartnerRecord,
  fetchPartnersForAdmin,
  getPartnerLogoUrl,
  PARTNER_LOGO_MAX_BYTES,
  PARTNER_LOGO_MIME_TYPES,
  updatePartnerRecord,
  uploadPartnerLogo,
} from '../lib/partners'

const emptyPartner = {
  company_name: '',
  website_url: '',
  category: '',
  description: '',
  partnership_date: '',
  published: false,
}

function PartnerManagement() {
  const [partners, setPartners] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingError, setLoadingError] = useState('')
  const [notice, setNotice] = useState('')
  const [editorError, setEditorError] = useState('')
  const [editing, setEditing] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [form, setForm] = useState(emptyPartner)
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyPartnerId, setBusyPartnerId] = useState('')
  const [reloadId, setReloadId] = useState(0)
  const requestRef = useRef(null)

  useEffect(() => {
    let active = true
    let request = requestRef.current

    if (!request) {
      request = fetchPartnersForAdmin()
      requestRef.current = request
    }

    request
      .then((data) => {
        if (active) setPartners(data)
      })
      .catch((loadError) => {
        if (!active) return
        console.error('Partner management data could not be loaded:', loadError)
        setLoadingError(loadError.message || 'Partner data could not be loaded.')
      })
      .finally(() => {
        if (requestRef.current === request) requestRef.current = null
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [reloadId])

  useEffect(() => () => {
    if (logoPreview.startsWith('blob:')) URL.revokeObjectURL(logoPreview)
  }, [logoPreview])

  function openCreate() {
    setEditing(null)
    setEditorOpen(true)
    setForm({ ...emptyPartner })
    setLogoFile(null)
    setLogoPreview('')
    setEditorError('')
    setNotice('')
  }

  function openEdit(partner) {
    setEditing(partner)
    setEditorOpen(true)
    setForm({
      company_name: partner.company_name,
      website_url: partner.website_url,
      category: partner.category,
      description: partner.description,
      partnership_date: partner.partnership_date || '',
      published: partner.published,
    })
    setLogoFile(null)
    setLogoPreview(getPartnerLogoUrl(partner.logo_path))
    setEditorError('')
    setNotice('')
  }

  function closeEditor() {
    setEditorOpen(false)
    setEditing(null)
    setForm({ ...emptyPartner })
    setLogoFile(null)
    setLogoPreview('')
    setEditorError('')
  }

  function reloadPartners() {
    setLoading(true)
    setLoadingError('')
    setReloadId((current) => current + 1)
  }

  function updateField(event) {
    const { name, value, checked, type } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  function selectLogo(event) {
    const file = event.target.files?.[0]
    if (!file) return

    if (!PARTNER_LOGO_MIME_TYPES.includes(file.type)) {
      setEditorError('Choose a PNG, JPEG, or WebP logo.')
      event.target.value = ''
      return
    }

    if (file.size === 0 || file.size > PARTNER_LOGO_MAX_BYTES) {
      setEditorError('The logo must be larger than 0 bytes and no larger than 3 MiB.')
      event.target.value = ''
      return
    }

    setEditorError('')
    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
  }

  async function savePartner(event) {
    event.preventDefault()
    setSaving(true)
    setEditorError('')
    setNotice('')

    let uploadedLogoPath = ''

    try {
      const logoPath = logoFile
        ? (uploadedLogoPath = await uploadPartnerLogo(logoFile))
        : editing?.logo_path

      if (!logoPath) {
        setEditorError('Upload a partner logo before saving.')
        return
      }

      const payload = {
        company_name: form.company_name.trim(),
        logo_path: logoPath,
        website_url: form.website_url.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
        partnership_date: form.partnership_date || null,
        published: form.published,
      }
      const savedPartner = editing
        ? await updatePartnerRecord(editing.id, payload)
        : await createPartnerRecord(payload)

      setPartners((current) => editing
        ? current.map((partner) => partner.id === editing.id ? savedPartner : partner)
        : [savedPartner, ...current])
      closeEditor()
      setNotice(editing ? 'Partner changes saved.' : 'Partner added.')

      if (uploadedLogoPath && editing?.logo_path) {
        try {
          await deletePartnerLogo(editing.logo_path)
        } catch (cleanupError) {
          console.error('The previous partner logo could not be removed:', cleanupError)
          setNotice('Partner saved, but its previous logo could not be removed. Please retry cleanup.')
        }
      }
    } catch (saveError) {
      console.error('Partner could not be saved:', saveError)
      let cleanupMessage = ''

      if (uploadedLogoPath) {
        try {
          await deletePartnerLogo(uploadedLogoPath)
        } catch (cleanupError) {
          console.error('An unused partner logo could not be removed:', cleanupError)
          cleanupMessage = ` The uploaded logo also could not be removed: ${cleanupError.message}`
        }
      }

      setEditorError(`${saveError.message || 'Partner could not be saved.'}${cleanupMessage}`)
    } finally {
      setSaving(false)
    }
  }

  async function togglePublished(partner) {
    setBusyPartnerId(partner.id)
    setNotice('')

    try {
      const updatedPartner = await updatePartnerRecord(partner.id, { published: !partner.published })
      setPartners((current) => current.map((item) => item.id === partner.id ? updatedPartner : item))
      setNotice(updatedPartner.published ? 'Partner published.' : 'Partner unpublished.')
    } catch (updateError) {
      console.error('Partner publication status could not be changed:', updateError)
      setNotice(updateError.message || 'Partner publication status could not be changed.')
    } finally {
      setBusyPartnerId('')
    }
  }

  async function removePartner(partner) {
    if (!window.confirm(`Delete ${partner.company_name}? This cannot be undone.`)) return

    setBusyPartnerId(partner.id)
    setNotice('')

    try {
      await deletePartnerRecord(partner.id)
      setPartners((current) => current.filter((item) => item.id !== partner.id))

      try {
        await deletePartnerLogo(partner.logo_path)
        setNotice('Partner deleted.')
      } catch (cleanupError) {
        console.error('Partner was deleted, but its logo could not be removed:', cleanupError)
        setNotice(`Partner deleted, but its logo could not be removed: ${cleanupError.message}`)
      }
    } catch (deleteError) {
      console.error('Partner could not be deleted:', deleteError)
      setNotice(deleteError.message || 'Partner could not be deleted.')
    } finally {
      setBusyPartnerId('')
    }
  }

  const previewPartner = {
    ...form,
    logo_path: editing?.logo_path || '',
  }

  return (
    <section className="dashboard-table partner-manager" aria-labelledby="partner-management-title">
      <div className="table-heading">
        <div>
          <span className="eyebrow">Partner directory</span>
          <h2 id="partner-management-title">Partner management</h2>
        </div>
        <div className="partner-manager-actions">
          <button className="button ghost" type="button" onClick={reloadPartners} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button className="button primary" type="button" onClick={openCreate}>
            <Plus size={15} /> Add partner
          </button>
        </div>
      </div>

      {notice && <p className="partner-notice" role="status">{notice}</p>}
      {loading && <p className="empty-state" role="status">Loading partners...</p>}
      {!loading && loadingError && (
        <div className="partner-feedback partner-error" role="alert">
          <p>{loadingError}</p>
          <button className="button ghost" type="button" onClick={reloadPartners}>Try again</button>
        </div>
      )}
      {!loading && !loadingError && !partners.length && (
        <p className="empty-state">No partners have been added. Add a real partner company to begin.</p>
      )}
      {!loading && !loadingError && partners.length > 0 && (
        <div className="partner-admin-list">
          {partners.map((partner) => (
            <article className="partner-admin-card" key={partner.id}>
              <PartnerLogo key={partner.logo_path} name={partner.company_name} url={getPartnerLogoUrl(partner.logo_path)} />
              <div className="partner-admin-info">
                <div className="partner-admin-heading">
                  <span className="tag">{partner.category}</span>
                  <span className={`partner-status${partner.published ? ' published' : ''}`}>
                    {partner.published ? 'Published' : 'Unpublished'}
                  </span>
                </div>
                <h3>{partner.company_name}</h3>
                <p>{partner.description}</p>
                <a href={partner.website_url} target="_blank" rel="noopener noreferrer">{partner.website_url}</a>
                {partner.partnership_date && <small>Partnership date: {partner.partnership_date}</small>}
              </div>
              <div className="partner-admin-controls">
                <button type="button" className="partner-icon-button" aria-label={`Edit ${partner.company_name}`} onClick={() => openEdit(partner)}>
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className="partner-icon-button"
                  aria-label={partner.published ? `Unpublish ${partner.company_name}` : `Publish ${partner.company_name}`}
                  aria-pressed={partner.published}
                  disabled={busyPartnerId === partner.id}
                  onClick={() => togglePublished(partner)}
                >
                  {partner.published ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
                <button
                  type="button"
                  className="partner-icon-button danger"
                  aria-label={`Delete ${partner.company_name}`}
                  disabled={busyPartnerId === partner.id}
                  onClick={() => removePartner(partner)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editorOpen && (
        <section className="partner-editor-panel glass-surface" aria-labelledby="partner-editor-title">
          <div className="partner-editor-heading">
            <div>
              <span className="eyebrow">{editing ? 'Edit partner' : 'New partner'}</span>
              <h2 id="partner-editor-title">{editing ? 'Partner details' : 'Add partner details'}</h2>
            </div>
            <button type="button" className="partner-icon-button" aria-label="Close partner editor" onClick={closeEditor} disabled={saving}>
              <X />
            </button>
          </div>
          <form
            className="partner-editor-form"
            onSubmit={savePartner}
          >
            {editorError && <div className="form-error" role="alert">{editorError}</div>}
            <div className="partner-form-layout">
              <div className="partner-form-fields">
                <label>Company name
                  <input name="company_name" value={form.company_name} onChange={updateField} required maxLength={160} />
                </label>
                <label>Logo (PNG, JPEG, or WebP; up to 3 MiB)
                  <input type="file" accept={PARTNER_LOGO_MIME_TYPES.join(',')} onChange={selectLogo} required={!editing?.logo_path} />
                </label>
                <label>Website URL
                  <input name="website_url" type="url" value={form.website_url} onChange={updateField} placeholder="https://example.com" required />
                </label>
                <label>Partnership category
                  <input name="category" value={form.category} onChange={updateField} required maxLength={100} />
                </label>
                <label>Partnership date
                  <input name="partnership_date" type="date" value={form.partnership_date} onChange={updateField} />
                </label>
                <label>Description
                  <textarea name="description" rows="4" value={form.description} onChange={updateField} required maxLength={2000} />
                </label>
                <label className="check-label partner-publish-label">
                  <input name="published" type="checkbox" checked={form.published} onChange={updateField} />
                  Publish partner on the public website
                </label>
              </div>
              <aside className="partner-preview glass-surface">
                <span className="eyebrow">Live preview</span>
                <p>Review the partner card before publishing.</p>
                <PartnerCard partner={previewPartner} logoUrl={logoPreview} preview />
              </aside>
            </div>
            <div className="partner-editor-actions">
              <button className="button ghost" type="button" onClick={closeEditor} disabled={saving}>Cancel</button>
              <button className="button primary" type="submit" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Save changes' : 'Add partner'}
              </button>
            </div>
          </form>
        </section>
      )}
    </section>
  )
}

export default PartnerManagement
