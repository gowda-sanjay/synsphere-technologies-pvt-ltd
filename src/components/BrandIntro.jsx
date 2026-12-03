import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import './BrandIntro.css'

const INTRO_STORAGE_KEY = 'synsphere_intro_seen_v1'
const INTRO_REVEAL_DELAY = 3000
const INTRO_FADE_DURATION = 600
const LOGO_ANIMATION_DURATION = 3.6

function shouldPlayIntro() {
  if (typeof window === 'undefined') return false

  try {
    if (window.localStorage.getItem(INTRO_STORAGE_KEY)) return false
  } catch {
    return false
  }

  try {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return true
  }
}

export default function BrandIntro({ children }) {
  const [phase, setPhase] = useState(() => shouldPlayIntro() ? 'playing' : 'complete')
  const [logoReady, setLogoReady] = useState(false)
  const finishedRef = useRef(false)
  const prefersReducedMotion = useReducedMotion()

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return
    finishedRef.current = true

    try {
      window.localStorage.setItem(INTRO_STORAGE_KEY, '1')
    } catch {
      // Continue to the site even when storage is disabled.
    }

    setPhase('fading')
  }, [])

  useEffect(() => {
    if (phase !== 'playing' || !logoReady) return undefined

    const timer = window.setTimeout(
      finishIntro,
      prefersReducedMotion ? 0 : INTRO_REVEAL_DELAY,
    )
    return () => window.clearTimeout(timer)
  }, [finishIntro, logoReady, phase, prefersReducedMotion])

  useEffect(() => {
    if (phase !== 'fading') return undefined

    const timer = window.setTimeout(() => setPhase('complete'), INTRO_FADE_DURATION)
    return () => window.clearTimeout(timer)
  }, [phase])

  const logoAnimation = prefersReducedMotion
    ? { opacity: 1, scale: 1, rotateY: 0 }
    : {
        opacity: [0, 1, 1, 1, 0],
        scale: [.88, 1, 1, 1, .84],
        rotateY: [0, 0, 360, 360, 360],
      }
  const logoTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: LOGO_ANIMATION_DURATION, times: [0, .14, .76, .84, 1], ease: 'easeInOut' }

  return (
    <>
      {phase !== 'playing' && children}
      {phase !== 'complete' && (
        <div className={`brand-intro${logoReady ? ' is-ready' : ''}${phase === 'fading' ? ' is-fading' : ''}`}>
          <div className="brand-intro__stage">
            <div className="brand-intro__glow" aria-hidden="true" />
            <div className="brand-intro__logo-wrap">
              <motion.img
                className="brand-intro__logo"
                src="/images/synsphere-full-logo.png"
                alt="SynSphere Technologies Pvt Ltd"
                initial={{ opacity: 0, scale: .88, rotateY: 0 }}
                animate={logoReady ? logoAnimation : { opacity: 0, scale: .88, rotateY: 0 }}
                transition={logoTransition}
                onLoad={() => setLogoReady(true)}
                onError={finishIntro}
              />
              <span className="brand-intro__reflection" aria-hidden="true" />
            </div>
          </div>
          <button className="brand-intro__skip" type="button" onClick={finishIntro}>
            Skip Intro
          </button>
        </div>
      )}
    </>
  )
}
