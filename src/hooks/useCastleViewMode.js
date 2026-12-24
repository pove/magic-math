import { useCallback, useEffect, useState } from 'react'

const LS_KEY = 'magic_school_castle_view'

// Browsers only allow a handful of live WebGL contexts per page and kill the
// oldest ones past that limit, so this probes once per page load and frees its
// context right away instead of leaving one behind on every screen change.
let webGLSupport = null
function detectWebGLSupport() {
  if (webGLSupport !== null) return webGLSupport
  try {
    const canvas = document.createElement('canvas')
    const gl = window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    webGLSupport = !!gl
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    webGLSupport = false
  }
  return webGLSupport
}

/**
 * Resolves whether the castle should render as the classic 2D screen or the
 * 3D tower, and lets the user force either mode regardless of device support.
 * preference: 'auto' | '2d' | '3d', persisted per browser.
 */
export default function useCastleViewMode() {
  const supports3D = detectWebGLSupport()
  const [preference, setPreferenceState] = useState(() => localStorage.getItem(LS_KEY) || 'auto')

  useEffect(() => {
    localStorage.setItem(LS_KEY, preference)
  }, [preference])

  const setPreference = useCallback((value) => setPreferenceState(value), [])

  const mode = preference === 'auto' ? (supports3D ? '3d' : '2d') : preference

  return { mode, preference, setPreference, supports3D }
}
