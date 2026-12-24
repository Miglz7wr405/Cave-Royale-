import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { eur, price } from '../api.js'
import { Bottle, Card, Icon, Price, Title } from '../ui.jsx'
import { full, onReady } from '../motion.js'

// Cada destaque só aparece enquanto o vinho estiver ativo na loja. Sem fotografia, usa a garrafa sobre fundo escuro.
const SLIDES = [
  { slug: 'taylor-s-vvop-very-very-old-port', img: '/img/f/vvop.webp', m: '/img/f/vvop-m.webp', t: ['Very Very', 'Old Port'], s: 'Reservas que repousam em casco desde antes da Segunda Guerra Mundial.' },
  { slug: 'pera-manca-tinto-2019', t: ['Pêra-Manca', 'Tinto 2019'], s: 'O vinho que a Adega Cartuxa reserva às colheitas de exceção.' },
  { slug: 'taylor-s-golden-age-50-anos', img: '/img/f/golden.webp', m: '/img/f/golden-m.webp', t: ['Golden Age', '50 Anos'], s: 'Meio século em carvalho, para brindar a meio século de vida.' },
  { slug: 'taylor-s-vvop-white-very-very-old-white-port', img: '/img/f/white.webp', m: '/img/f/white-m.webp', t: ['VVOP', 'White'], s: 'O primeiro Porto branco muito, muito velho da Taylor’s. Mais de 80 anos.' },
]
const TIME = 7500

// Pó dourado a pairar sobre o destaque; para quando não está à vista.
function Dust() {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current, g = c.getContext('2d')
    let raf = 0, w, h, on = false
    const size = () => { const k = Math.min(2, devicePixelRatio); w = c.clientWidth; h = c.clientHeight; c.width = w * k; c.height = h * k; g.setTransform(k, 0, 0, k, 0, 0) }
    size()
    const dots = Array.from({ length: w < 860 ? 18 : 38 }, () => ({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.6, v: 0.01 + Math.random() * 0.025, a: Math.random() * 6.3 }))
    let prev = 0
    const draw = (t) => {
      const dt = Math.min(0.05, (t - prev) / 1000); prev = t
      g.clearRect(0, 0, w, h)
      if (full()) for (const d of dots) {
        d.y -= d.v * dt; if (d.y < -0.03) { d.y = 1.03; d.x = Math.random() }
        g.globalAlpha = 0.12 + 0.28 * (1 + Math.sin(t / 900 + d.a))
        g.fillStyle = '#f0d9a6'
        g.beginPath(); g.arc(d.x * w + Math.sin(t / 2600 + d.a) * 16, d.y * h, d.r, 0, 6.3); g.fill()
      }
      raf = on ? requestAnimationFrame(draw) : 0
    }
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) raf = requestAnimationFrame(draw) })
    io.observe(c)
    addEventListener('resize', size)
    return () => { on = false; io.disconnect(); cancelAnimationFrame(raf); removeEventListener('resize', size) }
  }, [])
  return <canvas ref={ref} className="dust" aria-hidden="true" />
}

const Photo = ({ s }) => <picture><source media="(max-width: 860px)" srcSet={s.m || s.img} /><img src={s.img} alt="" /></picture>

function Hero({ slides }) {
  const [[i, prev], set] = useState([0, -1])
  const [hold, setHold] = useState(false)
  const [live, setLive] = useState(false) // só conta o tempo depois do vídeo de entrada
  const [warm, setWarm] = useState(false) // as outras imagens só se carregam depois da primeira
  const left = useRef(TIME), x0 = useRef(null), many = slides.length > 1
  const to = (n) => { left.current = TIME; set(([c, p]) => (n === c ? [c, p] : [n, c])) }
  useEffect(() => onReady(() => setLive(true)), [])
  useEffect(() => { if (live) { const t = setTimeout(() => setWarm(true), 1800); return () => clearTimeout(t) } }, [live])
  useEffect(() => {
    if (hold || !live || !many) return
    const t0 = Date.now(), t = setTimeout(() => to((i + 1) % slides.length), left.current)
    return () => { clearTimeout(t); left.current = Math.max(400, left.current - (Date.now() - t0)) }
  }, [i, hold, live, many, slides.length])
  const swipe = (e) => {
    const d = e.changedTouches[0].clientX - (x0.current ?? e.changedTouches[0].clientX)
    if (many && Math.abs(d) > 50) to((i + (d < 0 ? 1 : slides.length - 1)) % slides.length)
  }
  return (
    <section className={`hero ${hold ? 'hold' : ''}`} data-px aria-label="Destaques" onFocus={(e) => e.target.matches(':focus-visible') && setHold(true)} onBlur={() => setHold(false)} onTouchStart={(e) => { x0.current = e.touches[0].clientX }} onTouchEnd={swipe}>
      {slides.map((s, n) => (
        <div key={s.t[0]} className={`slide ${n === i ? 'on' : n === prev ? 'prev' : ''} ${n === i && prev >= 0 ? 'swap' : ''} ${s.img ? '' : 'solo'}`} inert={n !== i}>
          {(n === i || warm) && <div className="ph">{s.img ? <Photo s={s} /> : <Bottle src={s.p.image} eager />}</div>}
          <div className="wrap hero-t">
            <h1>{s.t.map((t) => <span key={t}><span>{t}</span></span>)}</h1>
            <p className="hero-s">{s.s}</p>
            <p className="hero-b">{s.p ? <><Link className="btn gold" to={`/vinho/${s.p.slug}`}>Ver garrafa</Link><span>{price(s.p)}</span></> : <Link className="btn gold" to="/loja">Entrar na loja</Link>}</p>
          </div>
        </div>
      ))}
      <Dust />
      {many && <div className="hero-n wrap">{slides.map((s, n) => <button key={n} aria-label={s.t.join(' ')} aria-current={n === i} onClick={() => to(n)}><i>{n === i && <b />}</i><span>{s.t[0]}</span></button>)}</div>}
    </section>
  )
}

// Frase cujas palavras se acendem à medida que se desce a página.
const Words = ({ children }) => { const w = children.split(' '); return <p className="words" data-prog aria-label={children} style={{ '--n': w.length }}>{w.map((x, i) => <span key={i} aria-hidden="true" style={{ '--i': i }}>{x} </span>)}</p> }

const mark = (p) => p.name.match(/VVOP White/) ? 'White' : p.name.match(/VVOP/) ? 'VVOP' : p.year || p.name.match(/(\d+) Anos/)?.[1] || ''

// A coleção: no computador a fila anda para o lado com o scroll; no telemóvel desliza-se com o dedo.
const Reel = ({ items }) => (
  <section className="reel" data-reel aria-label="A coleção"><div className="reel-s"><div className="reel-t">
    <div className="reel-h"><Title a="A" b="coleção" /><p>{items.length} garrafas escolhidas uma a uma. Quando acabam, podem não voltar.</p><Link className="more" to="/loja">Ver toda a loja</Link></div>
    {items.map((p) => (
      <Link key={p.id} to={`/vinho/${p.slug}`} className="rp">
        <span className="rp-m" aria-hidden="true">{mark(p)}</span>
        <Bottle src={p.image} />
        <span className="rp-b"><small>{p.producer}</small><strong>{p.name}</strong><span>{p.status === 'sold_out' ? 'Esgotado' : price(p)}</span></span>
      </Link>
    ))}
  </div></div></section>
)

const pick = (products, key, n) => { const own = products.filter((p) => p[key]); return (own.length ? own : products.filter((p) => !p.featured)).slice(0, n) }

function Cats() {
  const { products, categories } = useStore()
  const [on, setOn] = useState(-1)
  return (
    <section className={`cats wrap ${on >= 0 ? 'hot' : ''}`} onPointerLeave={() => setOn(-1)}>
      <Title a="Por" b="categoria" />
      <div className="cats-l">{categories.map((c, i) => {
        const l = products.filter((p) => p.category_id === c.id)
        return <Link key={c.id} to={`/loja?categoria=${c.slug}`} className={on === i ? 'on' : ''} onPointerEnter={(e) => e.pointerType === 'mouse' && setOn(i)}><b>{c.name}</b><small>{l.length} {l.length === 1 ? 'garrafa' : 'garrafas'}</small><Icon n="arrow" size={26} /></Link>
      })}</div>
      <div className="cats-p" aria-hidden="true">{categories.map((c, i) => <span key={c.id} className={on === i ? 'on' : ''}><Bottle src={products.find((p) => p.category_id === c.id).image} /></span>)}</div>
    </section>
  )
}

export default function Home() {
  const { products, settings } = useStore()
  const by = (slug) => products.find((p) => p.slug === slug)
  let slides = SLIDES.map((s) => ({ ...s, p: by(s.slug) })).filter((s) => s.p)
  if (!slides.length) slides = [{ img: '/img/cellar.jpg', t: ['Cave', 'Royal'], s: 'Vinhos raros, Portos com décadas de casco e garrafas de coleção.' }]
  const vvop = by('taylor-s-vvop-very-very-old-port'), golden = by('taylor-s-golden-age-50-anos')
  const reel = products.filter((p) => p.featured)
  return (
    <>
      <Hero slides={slides} />
      <section className="oath"><div className="wrap"><Words>Uma garrafeira pequena, por escolha. Vinhos raros, Portos com décadas de casco e garrafas que se abrem uma vez na vida.</Words></div></section>
      {reel.length > 0 && <Reel items={reel} />}

      {vvop && <section className="tale" data-px>
        <picture><source media="(max-width: 860px)" srcSet="/img/f/vvop-mesa-m.webp" /><img src="/img/f/vvop-mesa.webp" alt="Decanter do Taylor’s Very Very Old Port ao lado de um copo servido" loading="lazy" /></picture>
        <div className="wrap"><div className="tale-t"><Title a="O tempo," b="em decanter" />
          <p>O VVOP junta lotes raros que a Taylor’s guardou em casco durante gerações. Chega num decanter próprio, dentro de uma caixa de madeira.</p>
          <dl><div><dt>Cor</dt><dd>Castanho profundo, com o bordo âmbar</dd></div><div><dt>Nariz</dt><dd>Caramelo, figo seco e café acabado de moer</dd></div><div><dt>Boca</dt><dd>Leve e viva, com um final muito longo</dd></div></dl>
          <Link className="btn gold" to={`/vinho/${vvop.slug}`}>Conhecer o VVOP</Link></div></div>
      </section>}

      <section className="wrap picks"><header><Title a="Escolhas" b="da casa" /><Link to="/loja" className="more">Ver as {products.length} garrafas</Link></header>
        <div className="cards">{pick(products, 'staff', 8).map((p) => <Card key={p.id} p={p} />)}</div>
      </section>

      <section className="gift">
        {golden && <div className="bloom" data-prog><img src="/img/f/golden.webp" alt="Taylor’s Golden Age 50 Anos com o seu estojo de madeira" loading="lazy" /></div>}
        <div className="wrap gift-g"><div><Title a="Para" b="oferecer" /><p>Um aniversário redondo, um negócio fechado, um obrigado que tem de durar. Diga-nos a ocasião e ajudamos a escolher.</p><Link className="btn line" to="/contacto">Pedir conselho</Link></div>
          <div className="list">{[...(golden ? [golden] : []), ...pick(products, 'gift', 4)].slice(0, 5).map((p) => <Link key={p.id} to={`/vinho/${p.slug}`} className="li"><Bottle src={p.image} /><span className="li-n"><b>{p.name}</b><small>{p.producer || p.category}</small></span><Price p={p} /></Link>)}</div></div>
      </section>

      <Cats />

      <section className="wrap perks" aria-label="Vantagens">
        <div><Icon n="truck" size={34} /><p><b>Entrega gratuita</b>Em encomendas acima de {eur(settings.free_shipping_from_cents)}</p></div>
        <div><Icon n="bottle" size={34} /><p><b>Garantia de autenticidade</b>Compre com toda a confiança</p></div>
        <div><Icon n="card" size={34} /><p><b>Compra segura</b>Confirmamos cada encomenda consigo</p></div>
        <div><Icon n="head" size={34} /><p><b>Atendimento pessoal</b>Fala sempre com alguém da casa</p></div>
      </section>

      <section className="seek" data-px><img src="/img/cellar.jpg" alt="" loading="lazy" /><div className="wrap"><Title a="Procura uma garrafa" b="que não está aqui?" /><p>Diga-nos o nome e o ano. Procuramos por si e respondemos com preço e prazo.</p><Link className="btn gold" to="/contacto">Pedir uma garrafa</Link></div></section>
    </>
  )
}
