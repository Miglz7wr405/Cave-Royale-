import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from './store.jsx'
import { api, eur } from './api.js'
import { Icon, Logo, Title } from './ui.jsx'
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

function Header() {
  const { categories, settings, count, wish, setDrawer } = useStore()
  const nav = useNavigate()
  const { pathname, search } = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname, search])
  const submit = (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget), q = new URLSearchParams()
    for (const k of ['categoria', 'q']) if (f.get(k)?.trim()) q.set(k, f.get(k).trim())
    nav(`/loja?${q}`)
  }
  const item = <span className="ann-item"><Announce text={settings.announcement} /> <Link to="/loja">Saber mais</Link></span>
  return (
    <>
      <div className="announce"><div className="marquee">{[0, 1].map((k) => <div key={k} aria-hidden={k === 1} inert={k === 1}>{[0, 1, 2, 3].map((i) => <span key={i} inert={i > 0}>{item}</span>)}</div>)}</div></div>
      <div className="bar"><header className="head wrap">
        <button className="ico burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon n={open ? 'close' : 'menu'} /></button>
        <Link to="/" aria-label="Cave Royal, página inicial"><Logo /></Link>
        <form className="search" role="search" onSubmit={submit}>
          <span className="sel"><select name="categoria" aria-label="Categoria"><option value="">Todas as categorias</option>{categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select><Icon n="down" size={14} /></span>
          <input name="q" type="search" placeholder="Pesquisar" aria-label="Pesquisar vinhos" />
          <button aria-label="Pesquisar"><Icon n="search" size={24} /></button>
        </form>
        <div className="head-icons">
          <Link className="ico acc" to="/contacto" aria-label="Apoio ao cliente"><Icon n="user" /></Link>
          <Link className="ico" to="/favoritos" aria-label={`Favoritos (${wish.length})`}><Icon n="heart" /><i>{wish.length}</i></Link>
          <button className="ico" data-cart aria-label={`Carrinho (${count})`} onClick={() => setDrawer(true)}><Icon n="cart" /><i>{count}</i></button>
        </div>
      </header>
      <div className={`navbar wrap ${open ? 'open' : ''}`}>
        <nav aria-label="Principal">
          <NavLink to="/" end>Início</NavLink>
          <div className="drop"><span tabIndex={0}>Páginas <Icon n="down" size={12} /></span><div><Link to="/sobre">Sobre nós</Link><Link to="/favoritos">Favoritos</Link><Link to="/envios">Envios e devoluções</Link><Link to="/termos">Termos e condições</Link></div></div>
          <div className="drop"><NavLink to="/loja">Loja <Icon n="down" size={12} /></NavLink><div>{categories.map((c) => <Link key={c.id} to={`/loja?categoria=${c.slug}`}>{c.name}</Link>)}</div></div>
          <NavLink to="/blog">Blog</NavLink>
          <NavLink to="/contacto">Contacto</NavLink>
        </nav>
        <span className="support">Precisa de ajuda? <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a></span>
      </div></div>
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
    <footer className="foot wrap">
      <div className="news">
        <h2 className="title">Subscreva hoje e receba <b>as novidades<br />em primeira mão</b></h2>
        <div className="news-row">
          <form onSubmit={submit}><input name="email" type="email" required placeholder="O seu email" aria-label="O seu email" /><button className="btn">Subscrever</button></form>
          <address>{settings.address}</address>
          <p><a className="tan" href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a><a href={`mailto:${settings.email}`}><b>{settings.email}</b></a></p>
        </div>
        <p role="status" className="form-msg">{msg}</p>
      </div>
      <div className="foot-cols">
        <Logo />
        <div><h3>Apoio</h3><Link to="/contacto">Centro de ajuda</Link><Link to="/envios">Envios</Link><Link to="/envios">Devoluções</Link><Link to="/favoritos">Favoritos</Link></div>
        <div><h3>Sobre nós</h3><Link to="/sobre">A Cave Royal</Link><Link to="/blog">Blog</Link><Link to="/contacto">Contacto</Link></div>
        <div><h3>Loja</h3>{categories.slice(0, 5).map((c) => <Link key={c.id} to={`/loja?categoria=${c.slug}`}>{c.name}</Link>)}</div>
        <div><h3>Informação</h3><Link to="/termos">Termos e condições</Link><a href="https://www.livroreclamacoes.pt" target="_blank" rel="noreferrer">Livro de Reclamações</a><Link to="/loja">Todos os vinhos</Link>{import.meta.env.MODE === 'preview' && <Link to="/admin"><b>Área de administração</b></Link>}</div>
      </div>
      <div className="foot-end"><span>© {new Date().getFullYear()} Cave Royal. Todos os direitos reservados. Seja responsável, beba com moderação. Venda proibida a menores de 18 anos.</span><button className="motion-btn" aria-pressed={fx} onClick={() => { setMotion(!fx); setFx(!fx) }}>Animações: {fx ? 'ligadas' : 'reduzidas'}</button><span className="pays"><i>MB WAY</i><i>Transferência</i><i>Na entrega</i></span></div>
    </footer>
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
  const nav = useNavigate(), go = useRef(nav)
  go.current = nav
  useEffect(() => startMotion((to) => go.current(to)), [])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return <><Intro /><Header /><main><div className="pg" key={pathname}><Outlet /></div></main><Footer /><Drawer /><TopGlass /></>
}
