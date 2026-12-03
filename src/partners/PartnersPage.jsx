import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '../components/SiteChrome'
import FormattedText from '../components/FormattedText'
import { fetchPublishedPartners } from '../lib/partners'
import PartnerCard from './PartnerCard'

export default function PartnersPage() {
  const [partners, setPartners] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadId, setReloadId] = useState(0)
  const requestRef = useRef(null)

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    let active = true
    let request = requestRef.current

    if (!request) {
      request = fetchPublishedPartners()
      requestRef.current = request
    }

    request
      .then((data) => {
        if (active) setPartners(data)
      })
      .catch((loadError) => {
        if (!active) return
        console.error('Published partners could not be loaded:', loadError)
        setError(loadError.message || 'Partner information could not be loaded.')
      })
      .finally(() => {
        if (requestRef.current === request) requestRef.current = null
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [reloadId])

  function retryLoading() {
    setLoading(true)
    setError('')
    setReloadId((current) => current + 1)
  }

  return (
    <div className="partners-page">
      <section className="page-intro partners-page-intro">
        <span className="eyebrow"><FormattedText>Partners</FormattedText></span>
        <h1><FormattedText>Partner directory</FormattedText></h1>
        <p><FormattedText>Published partner companies and their official websites.</FormattedText></p>
      </section>
      <section className="section partners-section">
        {loading && <p className="partner-feedback" role="status">Loading partner information...</p>}
        {!loading && error && (
          <div className="partner-feedback partner-error" role="alert">
            <p>{error}</p>
            <Button onClick={retryLoading}>Try again</Button>
          </div>
        )}
        {!loading && !error && !partners.length && (
          <p className="partner-feedback">No partners have been published yet.</p>
        )}
        {!loading && !error && partners.length > 0 && (
          <div className="partners-grid">
            {partners.map((partner) => <PartnerCard key={partner.id} partner={partner} />)}
          </div>
        )}
      </section>
    </div>
  )
}
