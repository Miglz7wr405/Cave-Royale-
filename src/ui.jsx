import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from './store.jsx'
import { eur, price, STATUS } from './api.js'
import { flyToCart, full } from './motion.js'

const P = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2z" /></>,
  heart: <path d="M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.500 2c0 6-8.500 11-8.500 11z" />,
  cart: <><path d="M2 4h3l2.500 11h11L21 7H6" /><circle cx="9" cy="19" r="1.5" /><circle cx="17" cy="19" r="1.5" /></>,
  arrow: <path d="M3 12h17M14 6l6 6-6 6" />,
  down: <path d="m6 9 6 6 6-6" />, close: <path d="M5 5l14 14M19 5 5 19" />, menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  truck: <><path d="M9 6h12v11h-5M4 17H2v-4M9 17h3M16 9h4l2.500 4v4H21M2 6h5M1 9.500h6" /><circle cx="6.5" cy="17.5" r="2" /><circle cx="18.5" cy="17.5" r="2" /></>,
  bottle: <><path d="M10 2h4v4c0 1.500 5 3 5 8a7 7 0 0 1-3 6v2H8v-2a7 7 0 0 1-3-6c0-5 5-6.500 5-8zM10 5h4" /><circle cx="12" cy="14" r="3.200" /></>,
  card: <><path d="M14 17H2V5h19v6M2 9h19M5 13h4" /><path d="M18.500 12.500 22 14v3c0 2-1.500 3.500-3.500 4.500C16.500 20.500 15 19 15 17v-3zM17 17l1.200 1.200L20.300 16" /></>,
  head: <><path d="M4 14v-3a8 8 0 0 1 16 0v3M20 16c0 3-2 5-6 5" /><rect x="2.5" y="12" width="4" height="6" rx="1.5" /><rect x="17.5" y="12" width="4" height="6" rx="1.5" /><circle cx="13" cy="21" r="1" /></>,
  collect: <><path d="M4 9h16l-1.500 12h-13zM8 9V7a4 4 0 0 1 8 0v2" /><path d="m9 15 2 2 4-4" /></>,
  market: <><path d="M3 9 5 3h14l2 6M4 9v12h16V9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M10 21v-6h4v6" /></>,
  club: <><path d="M8 3h8c1 5 0 9-4 9S7 8 8 3zM12 12v8M8 21h8M8 7h8" /></>,
}
export const Icon = ({ n, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{P[n]}</svg>
)

export const Logo = () => (
  <span className="logo" role="img" aria-label="Cave Royal">
    <span className="logo-name" aria-hidden="true">CAVE<svg viewBox="0 0 10 34" className="logo-bottle"><path d="M3.300 0h3.400v9C6.700 12 10 13 10 18v16H0V18c0-5 3.300-6 3.300-9z" /></svg>ROYAL</span>
    <span className="logo-tag" aria-hidden="true">GARRAFEIRA</span>
  </span>
)

export const Stars = ({ value }) => (
  <span className="stars" role="img" aria-label={value == null ? 'Sem avaliações' : `${value} de 5 estrelas`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <svg key={i} viewBox="0 0 20 20" width="13" height="13" aria-hidden="true">
        <path d="m10 1.800 2.500 5.300 5.700.7-4.200 4 1.100 5.800L10 14.700l-5.100 2.900L6 11.800l-4.200-4 5.700-.7z" fill={value != null && i <= Math.round(value) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.3" />
      </svg>
    ))}
  </span>
)

export const Price = ({ p }) => (
  <span className={`price ${p.price_cents ? '' : 'ask'}`}>{p.old_price_cents > p.price_cents && <del>{eur(p.old_price_cents)}</del>}<span className={p.old_price_cents > p.price_cents ? 'sale' : ''}>{price(p)}</span></span>
)

export const Title = ({ a, b, as: T = 'h2', className = '' }) => <T className={`title ${className}`}>{a} {b}</T>

// Garrafa: com fundo transparente fica solta sobre qualquer cor; com fundo branco funde-se numa placa clara.
export function Bottle({ src, alt = '', eager }) {
  const [cut, setCut] = useState(() => /\/sel\//.test(src))
  const look = (e) => {
    if (cut) return
    try {
      const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      c.drawImage(e.currentTarget, 0, 0, 3, 3, 0, 0, 1, 1)
      if (c.getImageData(0, 0, 1, 1).data[3] < 30) setCut(true)
    } catch { /* imagem de outro sítio: fica com a placa */ }
  }
  return <span className="bt" data-cut={cut ? '' : undefined}><img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} onLoad={look} /></span>
}

export const BuyButton = ({ p, className = '', qty = 1 }) => {
  const { add, setDrawer } = useStore()
  const [ok, setOk] = useState(false)
  useEffect(() => { if (ok) { const t = setTimeout(() => setOk(false), 1600); return () => clearTimeout(t) } }, [ok])
  const click = async (e) => { add(p, qty); setOk(true); await flyToCart(e.currentTarget); setDrawer(true) }
  if (p.status === 'sold_out') return <button className={`buy ${className}`} disabled>Esgotado</button>
  if (!p.price_cents) return <Link className={`buy ${className}`} to={`/contacto?vinho=${p.slug}`}>Pedir preço</Link>
  return <button className={`buy ${ok ? 'ok' : ''} ${className}`} onClick={click}>{ok ? 'Adicionado ✓' : p.status === 'on_order' ? 'Encomendar' : 'Adicionar'}</button>
}

export function Card({ p }) {
  const { wish, toggleWish } = useStore()
  const on = wish.includes(p.id)
  return (
    <article className={`card ${p.status}`}>
      <Link to={`/vinho/${p.slug}`} className="card-img" tabIndex={-1} aria-hidden="true"><Bottle src={p.image} /></Link>
      {p.status !== 'in_stock' && <span className={`flag ${p.status}`}>{STATUS[p.status]}</span>}
      <button className={`wish ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`Favorito: ${p.name}`} onClick={() => toggleWish(p.id)}><Icon n="heart" size={18} /></button>
      <div className="card-body">
        <span className="cat">{p.producer || p.category || 'Vinhos'}</span>
        <h3><Link to={`/vinho/${p.slug}`}>{p.name}</Link></h3>
        {p.rating != null && <Stars value={p.rating} />}
        <Price p={p} />
      </div>
      <BuyButton p={p} />
    </article>
  )
}

/** Número que conta até ao valor quando aparece no ecrã. */
export function Count({ to }) {
  const ref = useRef(null), [n, set] = useState(to)
  useEffect(() => {
    set(to)
    if (!full()) return
    let raf
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now() + 300
      const step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 1500)); set(Math.round(to * (1 - (1 - k) ** 4))); if (k < 1) raf = requestAnimationFrame(step) }
      raf = requestAnimationFrame(step)
    })
    io.observe(ref.current)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [to])
  return <span ref={ref} style={{ fontVariantNumeric: 'tabular-nums' }}>{n.toLocaleString('pt-PT')}</span>
}
