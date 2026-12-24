import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from './store.jsx'
import { api, eur, price } from './api.js'
import { Bottle, Icon, Logo, Title } from './ui.jsx'
import Intro from './Intro.jsx'
import { full, setMotion, startMotion } from './motion.js'

// *texto* no aviso aparece destacado a dourado.
const Announce = ({ text }) => text.split('*').map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))

export function QtyBox({ line, setQty }) {
  const { p, qty } = line
  return (
    <span className="qty">
      <button aria-label={`Menos um: ${p.name}`} onClick={() => setQty(p.id, qty - 1)}>−</button>
      <span aria-live="polite">{qty}</span>
      <button aria-label={`Mais um: ${p.name}`} disabled={qty >= (p.max_qty ?? 999)} onClick={() => setQty(p.id, qty + 1)}>+</button>
    </span>
  )
}

function Drawer() {
  const { lines, subtotal, setQty, drawer, setDrawer, settings } = useStore()
  const left = settings.free_shipping_from_cents - subtotal
  const ref = useRef(null)
  useEffect(() => { const d = ref.current; if (drawer && !d.open) d.showModal(); else if (!drawer && d.open) d.close() }, [drawer])
  const close = () => setDrawer(false)
  return (
    <dialog ref={ref} className="drawer" aria-label="Carrinho" onClose={close} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="drawer-in">
        <header><Title a="O seu" b="carrinho" /><button className="ico" aria-label="Fechar carrinho" onClick={close}><Icon n="close" /></button></header>
        <div className="drawer-list">
          {!lines.length && <p className="muted">O carrinho está vazio.</p>}
          {lines.map((l, i) => (
            <div className="mini" key={l.p.id} style={{ '--i': i }}>
              <img src={l.p.image} alt="" />
              <div><Link to={`/vinho/${l.p.slug}`} onClick={close}>{l.p.name}</Link>{l.p.status === 'on_order' && <small>Por encomenda</small>}<QtyBox line={l} setQty={setQty} /></div>
              <strong>{eur(l.p.price_cents * l.qty)}</strong>
            </div>
          ))}
        </div>
        {lines.length > 0 && <footer><div className="ship">{left > 0 ? <>Faltam <b>{eur(left)}</b> para o envio grátis</> : <b>Tem envio grátis</b>}<span><i style={{ '--w': Math.min(1, subtotal / (settings.free_shipping_from_cents || 1)) }} /></span></div><p><span>Subtotal</span><strong>{eur(subtotal)}</strong></p>
          <Link className="btn dark" to="/finalizar" onClick={close}>Finalizar compra</Link><Link className="btn line" to="/carrinho" onClick={close}>Ver carrinho</Link></footer>}
      </div>
    </dialog>
  )
}

const norm = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Painel que abre por cima da página; fecha com Esc, ao clicar fora ou ao seguir uma ligação.
function Sheet({ open, close, className, label, children }) {
  const ref = useRef(null)
  useEffect(() => { const d = ref.current; if (open && !d.open) d.showModal(); else if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} className={`sheet ${className}`} aria-label={label} onClose={close} onClick={(e) => (e.target === e.currentTarget || e.target.closest('a')) && close()}>{children}</dialog>
}

function Find({ open, close }) {
  const { products } = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const words = norm(q).split(/\s+/).filter(Boolean)
  const hits = (words.length ? products.filter((p) => words.every((w) => norm(`${p.name} ${p.producer} ${p.region} ${p.year} ${p.category}`).includes(w))) : products).slice(0, 6)
  const submit = (e) => { e.preventDefault(); close(); nav(`/loja?q=${encodeURIComponent(q.trim())}`) }
  return (
    <Sheet open={open} close={close} className="find" label="Pesquisar">
      <div className="wrap">
        <form role="search" onSubmit={submit}><Icon n="search" size={26} /><input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Que garrafa procura?" aria-label="Pesquisar vinhos" autoFocus /><button type="button" className="ico" aria-label="Fechar pesquisa" onClick={close}><Icon n="close" /></button></form>
        <p className="find-h" role="status">{words.length ? (hits.length ? 'Resultados' : 'Nenhuma garrafa corresponde. Tente outro nome, produtor ou ano.') : 'Sugestões'}</p>
        <div className="find-l">{hits.map((p, i) => <Link key={p.id} to={`/vinho/${p.slug}`} style={{ '--i': i }}><Bottle src={p.image} /><span>{p.name}</span><small>{price(p)}</small></Link>)}</div>
      </div>
    </Sheet>
  )
}

function Header() {
  const { categories, settings, count, wish, setDrawer } = useStore()
  const { pathname } = useLocation()
  const [open, setOpen] = useState('')
  const close = () => setOpen('')
  useEffect(close, [pathname])
  return (
    <>
      {settings.announcement && <p className="announce"><Announce text={settings.announcement} /></p>}
      <div className={`bar ${pathname === '/' ? 'over' : ''}`}><header className="head wrap">
        <button className="ico burger" aria-label="Menu" aria-expanded={open === 'menu'} onClick={() => setOpen('menu')}><Icon n="menu" /></button>
        <nav className="nav" aria-label="Principal">
          <div className="drop" onClick={(e) => { e.currentTarget.dataset.shut = "" }} onMouseLeave={(e) => { delete e.currentTarget.dataset.shut }}><NavLink to="/loja">Loja</NavLink><div>{categories.map((c) => <Link key={c.id} to={`/loja?categoria=${c.slug}`}>{c.name}</Link>)}<Link to="/loja">Todas as garrafas</Link></div></div>
          <NavLink to="/sobre">A casa</NavLink><NavLink to="/blog">Blog</NavLink><NavLink to="/contacto">Contacto</NavLink>
        </nav>
        <Link to="/" className="home" aria-label="Cave Royal, página inicial"><Logo /></Link>
        <div className="head-icons">
          <button className="ico" aria-label="Pesquisar" onClick={() => setOpen('find')}><Icon n="search" /></button>
          <Link className="ico acc" to="/favoritos" aria-label={`Favoritos (${wish.length})`}><Icon n="heart" />{wish.length > 0 && <i>{wish.length}</i>}</Link>
          <button className="ico" data-cart aria-label={`Carrinho (${count})`} onClick={() => setDrawer(true)}><Icon n="cart" />{count > 0 && <i>{count}</i>}</button>
        </div>
      </header></div>
      <Find open={open === 'find'} close={close} />
      <Sheet open={open === 'menu'} close={close} className="menu" label="Menu">
        <header><Logo /><button className="ico" aria-label="Fechar menu" onClick={close}><Icon n="close" /></button></header>
        <nav aria-label="Menu">{[['/', 'Início'], ['/loja', 'Loja'], ['/sobre', 'A casa'], ['/blog', 'Blog'], ['/contacto', 'Contacto']].map(([to, l], i) => <Link key={to} to={to} style={{ '--i': i }}>{l}</Link>)}</nav>
        <div className="menu-c">{categories.map((c) => <Link key={c.id} to={`/loja?categoria=${c.slug}`}>{c.name}</Link>)}<Link to="/favoritos">Favoritos ({wish.length})</Link></div>
      </Sheet>
    </>
  )
}

function Footer() {
  const { settings, categories } = useStore()
  const [msg, setMsg] = useState('')
  const [fx, setFx] = useState(full)
  const submit = async (e) => {
    e.preventDefault()
    const f = e.currentTarget
    try { await api('POST', '/subscribe', { email: new FormData(f).get('email') }); f.reset(); setMsg('Obrigado! Subscrição registada.') } catch (er) { setMsg(er.message) }
  }
  return (
    <footer className="foot"><div className="wrap">
      <div className="news">
        <h2 className="title">Saiba primeiro quando chega uma garrafa rara</h2>
        <div className="news-row">
          <form onSubmit={submit}><input name="email" type="email" required placeholder="O seu email" aria-label="O seu email" /><button className="btn gold">Subscrever</button></form>
          <address>{settings.address}</address>
          <p><a className="tan" href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a><a href={`mailto:${settings.email}`}><b>{settings.email}</b></a></p>
        </div>
        <p role="status" className="form-msg">{msg}</p>
      </div>
      <div className="foot-cols">
        <Logo />
        <div><h3>Apoio</h3><Link to="/contacto">Centro de ajuda</Link><Link to="/envios">Envios</Link><Link to="/envios">Devoluções</Link><Link to="/favoritos">Favoritos</Link></div>
        <div><h3>Sobre nós</h3><Link to="/sobre">A casa</Link><Link to="/blog">Blog</Link><Link to="/contacto">Contacto</Link></div>
        <div><h3>Loja</h3>{categories.map((c) => <Link key={c.id} to={`/loja?categoria=${c.slug}`}>{c.name}</Link>)}</div>
        <div><h3>Informação</h3><Link to="/termos">Termos e condições</Link><a href="https://www.livroreclamacoes.pt" target="_blank" rel="noreferrer">Livro de Reclamações</a><Link to="/loja">Todos os vinhos</Link>{import.meta.env.MODE === 'preview' && <Link to="/admin"><b>Área de administração</b></Link>}</div>
      </div>
      <div className="foot-end"><span>© {new Date().getFullYear()} Cave Royal. Todos os direitos reservados. Seja responsável, beba com moderação. Venda proibida a menores de 18 anos.</span><button className="motion-btn" aria-pressed={fx} onClick={() => { setMotion(!fx); setFx(!fx) }}>Animações: {fx ? 'ligadas' : 'reduzidas'}</button><span className="pays"><i>MB WAY</i><i>Transferência</i><i>Na entrega</i></span></div>
    </div></footer>
  )
}

// Copo que enche de vinho à medida que se desce a página; ao clicar, volta ao topo.
const TopGlass = () => (
  <button className="topglass" aria-label="Voltar ao topo" onClick={() => window.scrollTo({ top: 0, behavior: full() ? 'smooth' : 'auto' })}>
    <svg width="28" height="34" viewBox="0 0 24 30" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <clipPath id="copo"><path d="M6 2h12c2 7 0 13-6 13.500C6 15 4 9 6 2z" /></clipPath>
      <g clipPath="url(#copo)" stroke="none"><g className="wine"><path className="wave" d="M0 4q3-2 6 0t6 0 6 0 6 0 6 0 6 0V20H0z" /></g></g>
      <path d="M6 2h12c2 7 0 13-6 13.500C6 15 4 9 6 2zM12 15.500V27M7.500 27.500h9" />
    </svg>
  </button>
)

export default function Layout() {
  const { pathname } = useLocation()
  const nav = useNavigate(), go = useRef(nav), at = useRef(pathname)
  go.current = nav; at.current = pathname
  useEffect(() => startMotion((to) => go.current(to), () => at.current), [])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return <><Intro /><Header /><main><div className="pg" key={pathname}><Outlet /></div></main><Footer /><Drawer /><TopGlass /></>
}
