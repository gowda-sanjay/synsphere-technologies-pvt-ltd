import { useEffect, useRef, useState } from 'react'

const TURNSTILE_SCRIPT_ID = 'synsphere-cloudflare-turnstile'
let turnstileScriptPromise

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (!turnstileScriptPromise) {
    turnstileScriptPromise = new Promise((resolve, reject) => {
      let script = document.getElementById(TURNSTILE_SCRIPT_ID)
      const created = !script
      if (!script) {
        script = document.createElement('script')
        script.id = TURNSTILE_SCRIPT_ID
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
        script.async = true
        script.defer = true
      }

      script.addEventListener('load', () => {
        if (window.turnstile) resolve(window.turnstile)
        else reject(new Error('Turnstile did not initialize.'))
      }, { once: true })
      script.addEventListener('error', () => {
        script.remove()
        reject(new Error('Turnstile could not be loaded.'))
      }, { once: true })
      if (created) document.head.appendChild(script)
    }).catch((error) => {
      turnstileScriptPromise = undefined
      throw error
    })
  }
  return turnstileScriptPromise
}

export default function TurnstileWidget({ siteKey, resetSignal, onToken, onError }) {
  const containerRef = useRef(null)
  const widgetIdRef = useRef(null)
  const callbacksRef = useRef({ onToken, onError })
  const previousResetRef = useRef(resetSignal)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    callbacksRef.current = { onToken, onError }
  }, [onError, onToken])

  useEffect(() => {
    if (!siteKey) return undefined
    let active = true

    loadTurnstile()
      .then((turnstile) => {
        if (!active || !containerRef.current) return
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action: 'job_application',
          theme: 'light',
          callback: (token) => {
            callbacksRef.current.onToken(token)
            setLoadError('')
          },
          'expired-callback': () => {
            const message = 'Verification expired. Please complete it again.'
            callbacksRef.current.onToken('')
            setLoadError(message)
            callbacksRef.current.onError(message)
          },
          'timeout-callback': () => {
            const message = 'Verification timed out. Please complete it again.'
            callbacksRef.current.onToken('')
            setLoadError(message)
            callbacksRef.current.onError(message)
          },
          'error-callback': () => {
            callbacksRef.current.onToken('')
            setLoadError('Verification could not be completed. Please try again.')
            callbacksRef.current.onError('Verification could not be completed. Please try again.')
          },
        })
      })
      .catch(() => {
        if (!active) return
        setLoadError('Verification could not be loaded. Check your connection and try again.')
        callbacksRef.current.onToken('')
        callbacksRef.current.onError('Verification is unavailable.')
      })

    return () => {
      active = false
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current)
        widgetIdRef.current = null
      }
    }
  }, [siteKey])

  useEffect(() => {
    if (previousResetRef.current === resetSignal) return
    previousResetRef.current = resetSignal
    callbacksRef.current.onToken('')
    if (widgetIdRef.current && window.turnstile) window.turnstile.reset(widgetIdRef.current)
  }, [resetSignal])

  if (!siteKey) {
    return <p className="job-application-error" role="alert">Application verification is not configured.</p>
  }

  return (
    <div className="job-application-captcha">
      <div ref={containerRef} />
      {loadError && <p className="job-application-error" role="alert">{loadError}</p>}
    </div>
  )
}
