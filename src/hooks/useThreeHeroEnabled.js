import { useEffect, useState, useSyncExternalStore } from 'react'

const smallScreenQuery = '(max-width: 640px)'

function subscribeToViewport(callback) {
  const mediaQuery = window.matchMedia(smallScreenQuery)
  mediaQuery.addEventListener('change', callback)
  return () => mediaQuery.removeEventListener('change', callback)
}

function getIsSmallScreen() {
  return typeof window !== 'undefined' && window.matchMedia(smallScreenQuery).matches
}

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas')
    const context = window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    if (!context) return false
    context.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch (error) {
    console.warn('Synsphere 3D hero could not check WebGL support:', error)
    return false
  }
}

export default function useThreeHeroEnabled(prefersReducedMotion) {
  const isSmallScreen = useSyncExternalStore(subscribeToViewport, getIsSmallScreen, () => false)
  const [webGLAvailable, setWebGLAvailable] = useState(false)
  const shouldCheckWebGL = !prefersReducedMotion && !isSmallScreen

  useEffect(() => {
    if (!shouldCheckWebGL) return undefined

    const frame = window.requestAnimationFrame(() => setWebGLAvailable(supportsWebGL()))
    return () => window.cancelAnimationFrame(frame)
  }, [shouldCheckWebGL])

  return shouldCheckWebGL && webGLAvailable
}
