import { useEffect, useRef, useState } from 'react'
import { useStore } from './store.jsx'
import { Logo } from './ui.jsx'
import { DEFAULT_INTRO } from './api.js'
import { markReady } from './motion.js'

let played = false // já passou desde que a página foi aberta
const seen = () => { try { return sessionStorage.getItem('cr_intro') === '1' } catch { return false } }

/**
 * Vídeo de entrada: passa sempre que se abre a página inicial e, nas outras páginas, uma vez por visita.
 * Não tem som e pode ser saltado. Se o aparelho não deixar o vídeo arrancar sozinho (poupança de bateria,
 * rede lenta), mostra a mesma entrada com uma imagem animada, em vez de não mostrar nada.
 */
export default function Intro() {
  const { settings } = useStore()
  const [state, setState] = useState(() =>
    settings.intro_enabled && settings.intro_video && !played && (import.meta.env.MODE === 'preview' || location.pathname === '/' || !seen()) ? 'on' : 'off')
  const [mode, setMode] = useState('wait') // wait | film | still
  // O filme da casa tem uma versão deitada e outra ao alto; um vídeo enviado na administração serve para os dois.
  const own = settings.intro_video === DEFAULT_INTRO
  const [src] = useState(() => (own && innerHeight > innerWidth ? settings.intro_video.replace('.mp4', '-m.mp4') : settings.intro_video))
  const video = useRef(null), box = useRef(null)
  const end = () => setState((s) => (s === 'on' ? 'out' : s))

  useEffect(() => {
    if (state !== 'on') { played = true; markReady() }
    if (state === 'off') return
    if (state === 'out') { const t = setTimeout(() => setState('off'), 1300); return () => clearTimeout(t) }
    try { sessionStorage.setItem('cr_intro', '1') } catch { /* sem armazenamento */ }
    document.documentElement.style.overflow = 'hidden'
    box.current.focus() // o teclado começa aqui e não na página que está por baixo
    const v = video.current
    v.muted = true
    const still = () => setMode((m) => (m === 'wait' ? 'still' : m))
    v.play().catch((e) => { if (e.name !== 'AbortError') still() })
    const slow = setTimeout(still, 4000)
    const key = (e) => e.key === 'Escape' && end()
    addEventListener('keydown', key)
    return () => { clearTimeout(slow); removeEventListener('keydown', key); document.documentElement.style.overflow = '' }
  }, [state])
  useEffect(() => { if (mode === 'still') { const t = setTimeout(end, 4200); return () => clearTimeout(t) } }, [mode])

  if (state === 'off') return null
  return (
    <div ref={box} tabIndex={-1} className={`intro ${own ? 'own' : ''} ${state} ${mode}`} role="dialog" aria-label="Vídeo de entrada">
      <div className="intro-in">
        {own && <div className="intro-still" />}
        <video ref={video} src={src} muted playsInline preload="auto" onEnded={end}
          onPlaying={() => setMode('film')} onError={() => setMode((m) => (m === 'wait' ? 'still' : m))}
          onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration) v.parentElement.style.setProperty('--t', v.currentTime / v.duration) }} />
        <div className="intro-text"><Logo /><p>Vinhos exclusivos, escolhidos garrafa a garrafa</p></div>
        <button className="btn line" onClick={end}>Entrar na loja</button>
        <i className="intro-bar" />
      </div>
    </div>
  )
}
