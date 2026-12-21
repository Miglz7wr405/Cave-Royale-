import { useEffect, useRef, useState } from 'react'
import { useStore } from './store.jsx'
import { Logo } from './ui.jsx'

const seen = () => { try { return sessionStorage.getItem('cr_intro') === '1' } catch { return false } }

/** Vídeo de entrada: aparece uma vez por visita, sem som, e pode ser saltado. */
export default function Intro() {
  const { settings } = useStore()
  const [state, setState] = useState(() =>
    settings.intro_enabled && settings.intro_video && !seen() && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'on' : 'off')
  const video = useRef(null)
  const end = () => {
    try { sessionStorage.setItem('cr_intro', '1') } catch { /* sem armazenamento */ }
    setState((s) => (s === 'on' ? 'out' : s))
  }
  useEffect(() => {
    if (state === 'off') return
    if (state === 'out') { const t = setTimeout(() => setState('off'), 900); return () => clearTimeout(t) }
    const v = video.current
    document.documentElement.style.overflow = 'hidden'
    v.muted = true
    v.play().catch((e) => { if (e.name !== 'AbortError') end() })
    // Se a rede for lenta e o vídeo não arrancar, não prende o cliente à porta.
    const stall = setTimeout(() => { if (v.currentTime === 0) end() }, 6000)
    const key = (e) => e.key === 'Escape' && end()
    addEventListener('keydown', key)
    return () => { clearTimeout(stall); removeEventListener('keydown', key); document.documentElement.style.overflow = '' }
  }, [state])
  if (state === 'off') return null
  return (
    <div className={`intro ${state}`} role="dialog" aria-label="Vídeo de entrada">
      <video className="intro-bg" src={settings.intro_video} muted playsInline autoPlay aria-hidden="true" />
      <video ref={video} src={settings.intro_video} muted playsInline preload="auto" onEnded={end} onError={end} />
      <Logo />
      <button className="btn line" onClick={end} autoFocus>Entrar na loja</button>
    </div>
  )
}
