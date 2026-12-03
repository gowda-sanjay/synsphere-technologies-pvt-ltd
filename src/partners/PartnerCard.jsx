import { useState } from 'react'
import { ArrowUpRight, Building2 } from 'lucide-react'
import { getPartnerLogoUrl } from '../lib/partners'
import FormattedText from '../components/FormattedText'

const placeholderText = /^(?:nothing|none|null|undefined|n\/?a|not available|not provided|no (?:description|data|details)|description|placeholder|tbd|to be added|coming soon|the company description will appear here\.?)$/i

function getDisplayText(value) {
  if (typeof value !== 'string') return ''

  const text = value.trim()
  return text && !placeholderText.test(text) ? text : ''
}

export function PartnerLogo({ name, url }) {
  const [unavailable, setUnavailable] = useState(false)

  return (
    <div className="partner-logo">
      {url && !unavailable
        ? <img src={url} alt={`${name || 'Partner company'} logo`} loading="lazy" decoding="async" onError={() => setUnavailable(true)} />
        : <span className="partner-logo-fallback"><Building2 size={26} aria-hidden="true" /><small>Logo unavailable</small></span>}
    </div>
  )
}

export default function PartnerCard({ partner, logoUrl, preview = false }) {
  const imageUrl = logoUrl ?? getPartnerLogoUrl(partner.logo_path)
  const companyName = getDisplayText(partner.company_name)
  const category = getDisplayText(partner.category)
  const description = getDisplayText(partner.description)
  const rawWebsiteUrl = typeof partner.website_url === 'string' ? partner.website_url.trim() : ''
  const websiteUrl = /^https?:\/\/\S+$/i.test(rawWebsiteUrl) ? rawWebsiteUrl : ''
  const partnershipDateValue = partner.partnership_date
    ? new Date(`${partner.partnership_date}T00:00:00`)
    : null
  const partnershipDate = partnershipDateValue && !Number.isNaN(partnershipDateValue.getTime())
    ? partnershipDateValue.toLocaleDateString(undefined, { year: 'numeric', month: 'long' })
    : ''

  return (
    <article className={`partner-card glass-surface glass-card${preview ? ' partner-card-preview' : ''}`}>
      <PartnerLogo key={imageUrl} name={companyName} url={imageUrl} />
      <div className="partner-card-content">
        {category && <span className="tag"><FormattedText>{category}</FormattedText></span>}
        {companyName && <h2><FormattedText>{companyName}</FormattedText></h2>}
        {description && <p><FormattedText>{description}</FormattedText></p>}
        {partnershipDate && <small className="partner-date">Partner since {partnershipDate}</small>}
        {preview
          ? <span className="partner-preview-label">Preview only</span>
          : websiteUrl && (
            <a className="partner-website" href={websiteUrl} target="_blank" rel="noopener noreferrer">
              Visit Website <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          )}
      </div>
    </article>
  )
}
