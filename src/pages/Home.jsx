import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { eur } from '../api.js'
import { Card, Icon, Price, Stars, Title } from '../ui.jsx'
import { SketchGlass, SketchBottle } from '../Sketch.jsx'

const SLIDES = [
  { img: '/img/hero-1.jpg', m: '/img/hero-1m.jpg', bg: '#e8961a', k: 'Edição limitada', t: ['Momentos', 'Memoráveis'], s: 'Uma seleção das garrafas mais procuradas da nossa cave.' },
  { img: '/img/hero-2.jpg', m: '/img/hero-2m.jpg', bg: '#4a0f1c', k: 'Seleção da casa', t: ['Vinhos', 'Exclusivos'], s: 'Tintos de carácter, escolhidos garrafa a garrafa.' },
  { img: '/img/hero-3.jpg', bg: '#0f0a0c', k: 'Da vinha ao copo', t: ['Colheitas', 'Especiais'], s: 'Produtores portugueses que contam uma história.', side: true },
]

function Hero() {
  const [i, set] = useState(0)
  const [hold, setHold] = useState(false)
  useEffect(() => {
    if (hold || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => set((i + 1) % SLIDES.length), 7000)
    return () => clearTimeout(t)
  }, [i, hold])
  return (
    <section className="hero" aria-label="Destaques" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      {SLIDES.map((s, n) => (
        <div key={s.img} className={`slide ${n === i ? 'on' : ''} ${s.side ? 'side' : ''}`} inert={n !== i} style={{ backgroundColor: s.bg, '--d': `url(${s.img})`, '--m': `url(${s.m || s.img})` }}>
          <div className="wrap"><p className="hero-k">{s.k}</p><h1>{s.t[0]}<br />{s.t[1]}</h1><p className="hero-s">{s.s}</p><Link className="btn white" to="/loja">Ver coleção</Link></div>
        </div>
      ))}
      <div className="dots">{SLIDES.map((s, n) => <button key={n} aria-label={`Destaque ${n + 1}`} aria-current={n === i} onClick={() => set(n)} />)}</div>
    </section>
  )
}

// Se ainda não houver vinhos marcados para uma secção, usa os primeiros disponíveis.
const pick = (products, key, n, skip = 0) => {
  const own = products.filter((p) => p[key])
  return (own.length ? own : products.slice(skip).concat(products.slice(0, skip))).slice(0, n)
}

const Banner = ({ cls, img, tag, tagc, k, title, sub, from, to = '/loja', btn }) => (
  <Link to={to} className={`banner ${cls}`} style={{ backgroundImage: `url(${img})` }}>
    {tag && <span className={`tag ${tagc}`}>{tag}</span>}{k && <span className="bk">{k}</span>}
    <strong>{title}</strong>
    {sub && <span className="bs">{sub}</span>}{from != null && <span className="bs">desde <em>{eur(from)}</em></span>}
    {btn && <span className="btn white">Comprar</span>}
  </Link>
)

const Row = ({ img, a, b, items, to }) => (
  <section className="wrap rowsec">
    <div className="rowhead"><img src={img} alt="" loading="lazy" /><div><h2 className="title">{a}<br /><b>{b}</b></h2><Link to={to} className="more">Ver todos</Link></div></div>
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
        <div className="feat-b" style={{ backgroundImage: 'url(/img/featured.jpg)' }}><span className="bk">Explorar</span><Title a="Vinhos em" b="destaque" /><p>{products.length.toLocaleString('pt-PT')} referências para entrega em todo o país.</p><Link to="/loja" className="btn">Ver mais</Link></div>
        {feat.map((p) => <Card key={p.id} p={p} />)}
      </section>

      <section className="wrap offers">
        <Title a="Ofertas &" b="Destaques" />
        <div className="offers-g">
          <Banner cls="o1" img="/img/exclusive.jpg" tag="Edição limitada" tagc="amber" title={<>Seleção<br />exclusiva</>} from={from('top')} to="/loja?seccao=top" />
          <Banner cls="o2" img="/img/winesale.jpg" tag="Esta semana" tagc="green" title="Vinhos" sub="Para todas as ocasiões" to="/loja?seccao=trending" />
          <Banner cls="o3" img="/img/craft.jpg" tag="Ultra premium" tagc="rust" title={<>Feitos com<br />paixão</>} from={from('staff')} to="/loja?seccao=staff" btn />
          <Banner cls="o4" img="/img/month.jpg" k="Destaques de hoje" title={<>Garrafas<br />do mês</>} from={from('featured')} to="/loja?seccao=featured" btn />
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
        {categories.slice(0, 5).map((c, i) => <Link key={c.id} to={`/loja?categoria=${c.slug}`} style={{ backgroundImage: `url(${c.image})` }}><small className={`tc${i}`}>{products.filter((p) => p.category_id === c.id).length} garrafas</small><b>{c.name}</b></Link>)}
      </section>

      <section className="wrap trio">
        <div><Icon n="collect" size={42} /><b>Por encomenda</b><p>Não temos em stock? Mandamos vir a garrafa que procura.</p><Link className="btn line" to="/loja?estado=on_order">Ver vinhos</Link></div>
        <div><Icon n="market" size={42} /><b>Garrafeira de confiança</b><p>Garrafas selecionadas e guardadas nas melhores condições.</p><Link className="btn line" to="/loja">Explorar a loja</Link></div>
        <div><Icon n="club" size={42} /><b>Fale connosco</b><p>Ajudamos a escolher o vinho certo para cada momento.</p><Link className="btn line" to="/contacto">Contactar</Link></div>
      </section>
    </>
  )
}
