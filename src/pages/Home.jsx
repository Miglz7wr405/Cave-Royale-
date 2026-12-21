import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { asset, eur } from '../api.js'
import { Card, Count, Icon, Price, Stars, Title } from '../ui.jsx'
import { full, onReady } from '../motion.js'
import { SketchGlass, SketchBottle } from '../Sketch.jsx'

const l = (n) => `url(${asset(`/img/l/${n}.webp`)})`
// Cada camada: [desktop, telemóvel, profundidade, classe, de onde entra x, y]
const SLIDES = [
  { bg: '#e8961a', k: 'Edição limitada', t: ['Momentos', 'Memoráveis'], s: 'Uma seleção das garrafas mais procuradas da nossa cave.',
    ly: [['h1-bg', 'h1m-bg', 4, 'bg'], ['h1-v', 'h1m-v', 8, 'v'], ['h1-a', 'h1m-a', 14, 'b float', '80px', '-110px'], ['h1-b', null, 22, 'b float', '-90px', '110px']] },
  { bg: '#4a0f1c', k: 'Seleção da casa', t: ['Vinhos', 'Exclusivos'], s: 'Tintos de carácter, escolhidos garrafa a garrafa.',
    ly: [['h2-bg', 'h2m-bg', 3, 'bg'], ['h2-a', 'h2m-a', 5, 'b'], ['h2-b', 'h2m-b', 7, 'b'], ['h2-c', 'h2m-c', 9, 'b']] },
  { bg: '#0f0a0c', k: 'Da vinha ao copo', t: ['Colheitas', 'Especiais'], s: 'Produtores portugueses que contam uma história.', side: true, img: `url(${asset('/img/hero-3.jpg')})` },
]
const TIME = 7000

// Pó dourado a pairar sobre o destaque; para quando não está à vista.
function Dust() {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current, g = c.getContext('2d')
    let raf = 0, w, h, on = false
    const size = () => { const k = Math.min(2, devicePixelRatio); w = c.clientWidth; h = c.clientHeight; c.width = w * k; c.height = h * k; g.setTransform(k, 0, 0, k, 0, 0) }
    size()
    const dots = Array.from({ length: w < 860 ? 22 : 46 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2, v: 0.012 + Math.random() * 0.03, a: Math.random() * 6.3 }))
    let prev = 0
    const draw = (t) => {
      const dt = Math.min(0.05, (t - prev) / 1000); prev = t
      g.clearRect(0, 0, w, h)
      if (full()) for (const d of dots) {
        d.y -= d.v * dt; if (d.y < -0.03) { d.y = 1.03; d.x = Math.random() }
        g.globalAlpha = 0.18 + 0.32 * (1 + Math.sin(t / 900 + d.a))
        g.fillStyle = '#ffe2a8'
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

function Hero() {
  const [[i, prev], set] = useState([0, -1])
  const [hold, setHold] = useState(false)
  const [live, setLive] = useState(false) // só conta o tempo depois do vídeo de entrada
  const [warm, setWarm] = useState(false) // as outras imagens só se carregam depois da primeira
  const left = useRef(TIME), x0 = useRef(null)
  const to = (n) => { left.current = TIME; set(([c, p]) => (n === c ? [c, p] : [n, c])) }
  useEffect(() => onReady(() => setLive(true)), [])
  useEffect(() => { if (live) { const t = setTimeout(() => setWarm(true), 1800); return () => clearTimeout(t) } }, [live])
  useEffect(() => {
    if (hold || !live) return
    const t0 = Date.now(), t = setTimeout(() => to((i + 1) % SLIDES.length), left.current)
    return () => { clearTimeout(t); left.current = Math.max(400, left.current - (Date.now() - t0)) }
  }, [i, hold, live])
  const swipe = (e) => {
    const d = e.changedTouches[0].clientX - (x0.current ?? e.changedTouches[0].clientX)
    if (Math.abs(d) > 50) to((i + (d < 0 ? 1 : SLIDES.length - 1)) % SLIDES.length)
  }
  return (
    <section className={`hero ${hold ? 'hold' : ''}`} data-px aria-label="Destaques" onPointerEnter={(e) => e.pointerType === 'mouse' && setHold(true)} onPointerLeave={() => setHold(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && setHold(true)} onBlur={() => setHold(false)} onTouchStart={(e) => { x0.current = e.touches[0].clientX }} onTouchEnd={swipe}>
      {SLIDES.map((s, n) => (
        <div key={s.k} className={`slide ${n === i ? 'on' : n === prev ? 'prev' : ''} ${n === i && prev >= 0 ? 'swap' : ''} ${s.side ? 'side' : ''}`} inert={n !== i} style={{ backgroundColor: s.bg }}>
          {(n === i || warm) && (s.img ? <div className="ly bg" style={{ '--d': s.img, '--m': s.img }}><i /></div>
            : s.ly.map(([d, m, z, c, fx, fy], j) => <div key={d} className={`ly ${c}`} style={{ '--d': l(d), '--m': m ? l(m) : 'none', '--z': z, '--n': j, '--fx': fx, '--fy': fy }}><i /></div>))}
          <div className="wrap"><p className="hero-k">{s.k}</p><h1>{s.t.map((t) => <span key={t}><span>{t}</span></span>)}</h1><p className="hero-s">{s.s}</p><Link className="btn white" to="/loja">Ver coleção</Link></div>
        </div>
      ))}
      <Dust />
      <div className="dots">{SLIDES.map((s, n) => <button key={n} aria-label={`Destaque ${n + 1}`} aria-current={n === i} onClick={() => to(n)}>{n === i && <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7.5" /><circle cx="9" cy="9" r="7.5" pathLength="1" /></svg>}</button>)}</div>
    </section>
  )
}

// Se ainda não houver vinhos marcados para uma secção, usa os primeiros disponíveis.
const pick = (products, key, n, skip = 0) => {
  const own = products.filter((p) => p[key])
  return (own.length ? own : products.slice(skip).concat(products.slice(0, skip))).slice(0, n)
}

const Banner = ({ cls, img, ly, tag, tagc, k, title, sub, from, to = '/loja', btn }) => (
  <Link to={to} className={`banner ${cls}`} data-px>
    {img ? <i className="bimg" style={{ backgroundImage: `url(${img})` }} /> : <><i className="bimg" style={{ backgroundImage: l(`${ly}-bg`) }} /><i className="bimg top" style={{ backgroundImage: l(`${ly}-a`) }} /></>}
    {tag && <span className={`tag ${tagc}`}>{tag}</span>}{k && <span className="bk">{k}</span>}
    <strong>{title}</strong>
    {sub && <span className="bs">{sub}</span>}{from != null && <span className="bs">desde <em>{eur(from)}</em></span>}
    {btn && <span className="btn white">Comprar</span>}
  </Link>
)

const Row = ({ img, a, b, items, to }) => (
  <section className="wrap rowsec">
    <div className="rowhead"><span className="rowimg"><img src={img} alt="" loading="lazy" /></span><div><h2 className="title">{a}<br /><b>{b}</b></h2><Link to={to} className="more">Ver todos</Link></div></div>
    <div className="cards four">{items.map((p) => <Card key={p.id} p={p} />)}</div>
  </section>
)

const List = ({ a, b, items }) => (
  <div className="list"><Title a={a} b={b} />
    {items.map((p) => (
      <Link key={p.id} to={`/vinho/${p.slug}`} className="li"><img src={p.image} alt="" loading="lazy" /><span className="li-n"><small>{p.category}</small><b>{p.name}</b></span><span className="li-p"><Stars value={p.rating} /><Price p={p} /></span></Link>
    ))}
  </div>
)

export default function Home() {
  const { products, categories, settings } = useStore()
  // "desde" mostra sempre o preço mais baixo da seleção para onde o banner leva.
  const from = (key) => { const l = products.filter((p) => p[key]).map((p) => p.price_cents); return l.length ? Math.min(...l) : null }
  const feat = pick(products, 'featured', 8)
  return (
    <>
      <Hero />
      <section className="wrap perks" aria-label="Vantagens">
        <div><Icon n="truck" size={38} /><p><b>Entrega gratuita</b>Em encomendas acima de {eur(settings.free_shipping_from_cents)}</p></div>
        <div><Icon n="bottle" size={38} /><p><b>Garantia de autenticidade</b>Compre com toda a confiança</p></div>
        <div><Icon n="card" size={38} /><p><b>Compra segura</b>Confirmamos cada encomenda consigo</p></div>
        <div><Icon n="head" size={38} /><p><b>Apoio ao cliente dedicado</b>Respostas rápidas e soluções</p></div>
      </section>

      <section className="wrap featured">
        <div className="feat-b" data-px><i className="bimg" style={{ backgroundImage: 'url(/img/featured.jpg)', '--z': 34 }} /><span className="bk">Explorar</span><Title a="Vinhos em" b="destaque" /><p><Count to={products.length} /> referências para entrega em todo o país.</p><Link to="/loja" className="btn">Ver mais</Link></div>
        {feat.map((p) => <Card key={p.id} p={p} />)}
      </section>

      <section className="wrap offers">
        <Title a="Ofertas &" b="Destaques" />
        <div className="offers-g">
          <Banner cls="o1" ly="exclusive" tag="Edição limitada" tagc="amber" title={<>Seleção<br />exclusiva</>} from={from('top')} to="/loja?seccao=top" />
          <Banner cls="o2" ly="winesale" tag="Esta semana" tagc="green" title="Vinhos" sub="Para todas as ocasiões" to="/loja?seccao=trending" />
          <Banner cls="o3" ly="craft" tag="Ultra premium" tagc="rust" title={<>Feitos com<br />paixão</>} from={from('staff')} to="/loja?seccao=staff" btn />
          <Banner cls="o4" ly="month" k="Destaques de hoje" title={<>Garrafas<br />do mês</>} from={from('featured')} to="/loja?seccao=featured" btn />
        </div>
      </section>

      <section className="wrap about">
        <SketchGlass />
        <div><span className="kick">Quem somos</span><Title a="A sua garrafeira" b="online" /><p className="tan"><b>Vinhos exclusivos à distância de um clique</b></p>
          <p>Na Cave Royal escolhemos vinhos com identidade, de produtores em quem confiamos. A nossa missão é dar-lhe uma excelente experiência de compra, com atendimento dedicado e garrafas entregues em segurança à sua porta.</p>
          <Link to="/sobre" className="btn line">Saber mais</Link></div>
        <SketchBottle />
      </section>

      <Row img="/img/trending.jpg" a="Mais" b="procurados" to="/loja?seccao=trending" items={pick(products, 'trending', 4, 2)} />
      <Row img="/img/staff.jpg" a="Escolhas" b="da casa" to="/loja?seccao=staff" items={pick(products, 'staff', 4, 5)} />

      <section className="wrap says">
        <span className="kick">Testemunhos</span><Title a="O que dizem" b="os clientes" />
        <div>{[1, 2, 3].map((n) => <blockquote key={n}><Stars value={null} /><b>Título da opinião</b><p>Espaço reservado para a opinião de um cliente real. Este texto é provisório e será substituído.</p><cite>Nome do cliente</cite></blockquote>)}</div>
      </section>

      <div className="strip" aria-hidden="true"><div className="marquee">{[0, 1].map((k) => <div key={k}>{[0, 1, 2].map((i) => <span key={i}><i>Cave Royal</i><u>•</u><b>Vinhos exclusivos</b><u>•</u></span>)}</div>)}</div></div>

      <section className="cream"><div className="wrap duo">
        <List a="Ideias para" b="oferecer" items={pick(products, 'gift', 4, 1)} />
        <List a="Os mais" b="apreciados" items={pick(products, 'top', 4, 6)} />
        <Banner cls="o5" img="/img/drink.jpg" tag="Novidades" tagc="red" title={<>Venha brindar<br />connosco</>} to="/loja?seccao=gift" btn />
      </div></section>

      <section className="wrap tiles" aria-label="Categorias">
        {categories.slice(0, 5).map((c, i) => <Link key={c.id} to={`/loja?categoria=${c.slug}`} data-px><i className="bimg" style={{ backgroundImage: `url(${c.image})`, '--z': 22 }} /><small className={`tc${i}`}><Count to={products.filter((p) => p.category_id === c.id).length} /> garrafas</small><b>{c.name}</b></Link>)}
      </section>

      <section className="wrap trio">
        <div><Icon n="collect" size={42} /><b>Por encomenda</b><p>Não temos em stock? Mandamos vir a garrafa que procura.</p><Link className="btn line" to="/loja?estado=on_order">Ver vinhos</Link></div>
        <div><Icon n="market" size={42} /><b>Garrafeira de confiança</b><p>Garrafas selecionadas e guardadas nas melhores condições.</p><Link className="btn line" to="/loja">Explorar a loja</Link></div>
        <div><Icon n="club" size={42} /><b>Fale connosco</b><p>Ajudamos a escolher o vinho certo para cada momento.</p><Link className="btn line" to="/contacto">Contactar</Link></div>
      </section>
    </>
  )
}
