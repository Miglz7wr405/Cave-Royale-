import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { api, STATUS } from '../api.js'
import { Bottle, BuyButton, Card, Icon, Price, Stars, Title } from '../ui.jsx'
import { NotFound } from './Static.jsx'

export default function Product() {
  const { slug } = useParams()
  const { products } = useStore()
  const p = products.find((x) => x.slug === slug)
  return p ? <View key={p.id} p={p} /> : <NotFound />
}
function View({ p }) {
  const { products, wish, toggleWish } = useStore()
  const [qty, setQty] = useState(1)
  const [zoom, setZoom] = useState(false)
  const [desc, setDesc] = useState('')
  useEffect(() => { let on = true; api('GET', `/products/${p.slug}`).then((r) => on && setDesc(r.description)).catch(() => {}); return () => { on = false } }, [p.slug])
  const max = p.max_qty ?? 999, on = wish.includes(p.id)
  const rel = products.filter((x) => x.id !== p.id && x.category_id === p.category_id).slice(0, 4)
  const facts = [['Produtor', p.producer], ['Região', p.region], ['Ano', p.year], ['Capacidade', p.volume], ['Castas', p.grapes], ['Teor alcoólico', p.alcohol], ['Categoria', p.category]].filter((f) => f[1])
  return (
    <div className="pdpage"><div className="wrap">
      <p className="crumbs"><Link to="/">Início</Link> / <Link to="/loja">Loja</Link>{p.category && <> / <Link to={`/loja?categoria=${p.category_slug}`}>{p.category}</Link></>}</p>
      <div className="pdp" data-slug={p.slug}>
        <div className="pdp-l"><div className={`pdp-img ${zoom ? 'zoom' : ''}`} onClick={() => setZoom(!zoom)} onPointerLeave={() => setZoom(false)}>{p.year && <span className="pdp-y" aria-hidden="true">{p.year}</span>}<Bottle src={p.image} alt={p.name} eager /></div></div>
        <div className="pdp-t">
          <span className="cat">{p.producer || p.category}</span><h1>{p.name}</h1>{p.rating != null && <Stars value={p.rating} />}
          <div className="pdp-price"><Price p={p} /></div>
          <p className={`avail ${p.status}`}>{STATUS[p.status]}</p>
          {p.status === 'on_order' && <p className="muted">Este vinho é encomendado de propósito para si. Entramos em contacto para confirmar o prazo de entrega.</p>}
          {p.status === 'sold_out' && <p className="muted">De momento não temos esta garrafa. <Link to="/contacto">Fale connosco</Link> para saber quando volta.</p>}
          <div className="pdp-buy">
            {p.status !== 'sold_out' && p.price_cents > 0 && <span className="qty"><button aria-label="Menos" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button><span>{qty}</span><button aria-label="Mais" disabled={qty >= max} onClick={() => setQty(qty + 1)}>+</button></span>}
            <BuyButton p={p} qty={qty} /><button className={`ico box ${on ? 'on' : ''}`} aria-pressed={on} aria-label="Favorito" onClick={() => toggleWish(p.id)}><Icon n="heart" /></button>
          </div>
          {desc && <p className="desc">{desc}</p>}
          <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </div>
      {rel.length > 0 && <section className="related"><Title a="Também" b="pode gostar" /><div className="cards">{rel.map((x) => <Card key={x.id} p={x} />)}</div></section>}
    </div></div>
  )
}
