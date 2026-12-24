import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { api, eur, SECTIONS, STATUS } from '../api.js'
import { Logo } from '../ui.jsx'
import './admin.css'

const toEuro = (c) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','))
function toCents(v) {
  const s = String(v).trim().replace(/[€\s]/g, '')
  if (!s) return null
  if (!/^\d+([.,]\d{1,2})?$/.test(s)) throw new Error('Escreva o preço no formato 12,50.')
  return Math.round(Number(s.replace(',', '.')) * 100)
}
const date = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })

export default function Admin() {
  const [ok, setOk] = useState(null)
  const [toast, setToast] = useState(null)
  useEffect(() => { document.title = 'Administração — Cave Royal'; api('GET', '/admin/me').then((r) => setOk(r.admin)).catch(() => setOk(false)) }, [])
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(null), 3000); return () => clearTimeout(t) } }, [toast])
  // Executa um pedido, mostra o resultado e volta ao login se a sessão expirou.
  const run = useCallback(async (fn, msg) => {
    try { const r = await fn(); if (msg) setToast({ msg }); return r }
    catch (e) { if (e.status === 401) setOk(false); setToast({ msg: e.message, bad: true }); return null }
  }, [])
  if (ok === null) return null
  if (!ok) return <Login done={() => { setToast(null); setOk(true) }} />
  return (
    <div className="adm">
      <header className="adm-top"><div className="wrap"><Logo />
        <nav><NavLink to="/admin" end>Vinhos</NavLink><NavLink to="/admin/blog">Blog</NavLink><NavLink to="/admin/encomendas">Encomendas</NavLink><NavLink to="/admin/mensagens">Mensagens</NavLink><NavLink to="/admin/definicoes">Definições</NavLink></nav>
        <Link to="/" className="link">Ver loja</Link><button className="link" onClick={() => run(() => api('POST', '/admin/logout')).then(() => setOk(false))}>Sair</button></div></header>
      <main className="wrap adm-main"><Routes>
        <Route index element={<Wines run={run} />} /><Route path="blog" element={<Posts run={run} />} /><Route path="encomendas" element={<Orders run={run} />} />
        <Route path="mensagens" element={<Messages run={run} />} /><Route path="definicoes" element={<Settings run={run} />} />
      </Routes></main>
      {toast && <p className={`toast ${toast.bad ? 'bad' : ''}`} role="status">{toast.msg}</p>}
    </div>
  )
}

function Login({ done }) {
  const [err, setErr] = useState(''), [show, setShow] = useState(false)
  const submit = async (e) => { e.preventDefault(); setErr(''); try { await api('POST', '/admin/login', { password: new FormData(e.currentTarget).get('password').trim() }); done() } catch (x) { setErr(x.message) } }
  return <div className="login"><Logo /><form onSubmit={submit}><div className="pw"><input type={show ? 'text' : 'password'} name="password" required autoFocus placeholder="Palavra-passe" aria-label="Palavra-passe" autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} /><button type="button" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Esconder' : 'Mostrar'}</button></div><button className="btn">Entrar</button><p className="err" role="alert">{err}</p></form></div>
}

// Campo que grava ao sair ou com Enter, e repõe o valor se for inválido.
function Quick({ label, value, save, ...r }) {
  const [v, set] = useState(value)
  useEffect(() => set(value), [value])
  return <label className="n">{label}<input value={v} onChange={(e) => set(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} onBlur={async () => { if (v !== value && !(await save(v))) set(value) }} {...r} /></label>
}

function Wines({ run }) {
  const [list, setList] = useState(null), [cats, setCats] = useState([]), [q, setQ] = useState(''), [cat, setCat] = useState(''), [f, setF] = useState(''), [edit, setEdit] = useState(null), [n, setN] = useState(50)
  useEffect(() => setN(50), [q, cat, f])
  useEffect(() => { run(() => Promise.all([api('GET', '/admin/products'), api('GET', '/store')])).then((r) => { if (r) { setList(r[0]); setCats(r[1].categories) } }) }, [run])
  if (!list) return null
  const patch = async (p, make, msg = 'Guardado') => {
    const r = await run(async () => api('PATCH', `/admin/products/${p.id}`, typeof make === 'function' ? make() : make), msg)
    if (r) setList((l) => l.map((x) => (x.id === r.id ? r : x)))
    return r
  }
  const test = { '': () => true, in_stock: (p) => p.active && p.status === 'in_stock', sold_out: (p) => p.active && p.status === 'sold_out', on_order: (p) => p.active && p.status === 'on_order', off: (p) => !p.active }
  const shown = list.filter((p) => test[f](p) && (!cat || String(p.category_id) === cat) && `${p.name} ${p.producer} ${p.region}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <div className="adm-head"><h1>Vinhos</h1><input type="search" placeholder="Procurar vinho" aria-label="Procurar vinho" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Categoria" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Todas as categorias</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <button className="btn" onClick={() => setEdit({})}>Novo vinho</button></div>
      <div className="stats">{[['in_stock', 'Em stock'], ['sold_out', 'Esgotados'], ['on_order', 'Por encomenda'], ['off', 'Desativados']].map(([k, l]) => <button key={k} aria-pressed={f === k} onClick={() => setF(f === k ? '' : k)}><b>{list.filter(test[k]).length}</b><span>{l}</span></button>)}</div>
      {!shown.length && <p className="empty">Nenhum vinho encontrado.</p>}
      {shown.slice(0, n).map((p) => (
        <div className={`arow ${p.active ? '' : 'off'}`} key={p.id}>
          {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span className="noimg" />}
          <div className="an"><b>{p.name}</b><small>{p.category || 'Sem categoria'}</small></div>
          <Quick label="Preço (€)" title="0 = preço sob consulta" inputMode="decimal" value={toEuro(p.price_cents)} save={(v) => patch(p, () => { const c = toCents(v); if (c == null) throw new Error('Indique o preço.'); return { price_cents: c } })} />
          <Quick label="Unidades" inputMode="numeric" placeholder="—" value={p.stock_qty ?? ''} save={(v) => patch(p, { stock_qty: String(v).trim() === '' ? null : Number(v) })} />
          <div className="seg" role="group" aria-label={`Disponibilidade de ${p.name}`}>{Object.entries(STATUS).map(([k, l]) => <button key={k} className={k} aria-pressed={p.status === k} onClick={() => p.status !== k && patch(p, { status: k }, `${p.name}: ${l.toLowerCase()}`)}>{l}</button>)}</div>
          <button className="sw" role="switch" aria-checked={!!p.active} aria-label={`Ativo na loja: ${p.name}`} onClick={() => patch(p, { active: !p.active }, p.active ? 'Desativado: já não aparece na loja' : 'Ativado na loja')}>{p.active ? 'Ativo' : 'Inativo'}</button>
          <button className="link" onClick={() => setEdit(p)}>Editar</button>
        </div>
      ))}
      {shown.length > n && <p style={{ textAlign: 'center', marginTop: 20 }}><button className="btn line" onClick={() => setN(n + 50)}>Mostrar mais ({shown.length - n})</button></p>}
      {edit && <Editor p={edit} cats={cats} run={run} close={() => setEdit(null)} saved={(n) => { setList((l) => (l.some((x) => x.id === n.id) ? l.map((x) => (x.id === n.id ? n : x)) : [...l, n])); setEdit(null) }} removed={(id) => { setList((l) => l.filter((x) => x.id !== id)); setEdit(null) }} />}
    </>
  )
}

// Reduz a fotografia antes de a enviar: as do telemóvel passam facilmente dos 4 MB aceites.
async function shrink(file) {
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('Não foi possível abrir a imagem. Use JPG, PNG ou WebP.') })
  const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  // O Safari antigo não cria WebP e devolve PNG, que também é aceite.
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Não foi possível preparar a imagem.'))), 'image/webp', 0.88))
}

const sendPhoto = async (file) => { const u = await api('POST', '/admin/upload', await shrink(file)); if (u.kind !== 'image') throw new Error('Escolha uma imagem.'); return u }

function Editor({ p, cats, run, close, saved, removed }) {
  const ref = useRef(null), [img, setImg] = useState(p.image || ''), [busy, setBusy] = useState(false)
  useEffect(() => { ref.current.showModal() }, [])
  const upload = async (e) => { const file = e.target.files[0]; if (!file) return; setBusy(true); const r = await run(() => sendPhoto(file)); setBusy(false); if (r) setImg(r.url) }
  const submit = async (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const n = await run(async () => {
      const b = { image: img }
      for (const k of ['name', 'producer', 'region', 'year', 'volume', 'grapes', 'alcohol', 'description', 'status']) b[k] = f.get(k)
      b.price_cents = toCents(f.get('price')); b.old_price_cents = toCents(f.get('old'))
      if (b.price_cents == null) throw new Error('Indique o preço.')
      b.stock_qty = f.get('qty') === '' ? null : Number(f.get('qty')); b.rating = f.get('rating') === '' ? null : Number(f.get('rating')); b.category_id = f.get('cat') ? Number(f.get('cat')) : null
      for (const k of ['active', ...Object.keys(SECTIONS)]) b[k] = f.has(k)
      return api(p.id ? 'PATCH' : 'POST', '/admin/products' + (p.id ? `/${p.id}` : ''), b)
    }, 'Vinho guardado')
    if (n) saved(n)
  }
  const T = (l, n, v, r = {}) => <label className="f">{l}<input name={n} defaultValue={v ?? ''} {...r} /></label>
  return (
    <dialog ref={ref} className="ed" onClose={close} aria-label={p.id ? 'Editar vinho' : 'Novo vinho'}><form onSubmit={submit}><h2>{p.id ? 'Editar vinho' : 'Novo vinho'}</h2>
      <div className="fields">
        <div className="w up">{img && <img src={img} alt="" />}<label className="f">Fotografia (JPG, PNG ou WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} /></label></div>
        {T('Nome', 'name', p.name, { required: true })}<label className="f">Categoria<select name="cat" defaultValue={p.category_id ?? ''}><option value="">Sem categoria</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        {T('Preço (€) — 0 mostra “sob consulta”', 'price', toEuro(p.price_cents), { required: true, inputMode: 'decimal' })}{T('Preço anterior (€), se estiver em promoção', 'old', toEuro(p.old_price_cents), { inputMode: 'decimal' })}
        <label className="f">Disponibilidade<select name="status" defaultValue={p.status || 'in_stock'}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>{T('Unidades (vazio = não controlar)', 'qty', p.stock_qty, { type: 'number', min: 0, step: 1 })}
        {T('Produtor', 'producer', p.producer)}{T('Região', 'region', p.region)}{T('Ano', 'year', p.year)}{T('Capacidade', 'volume', p.volume)}{T('Castas', 'grapes', p.grapes)}{T('Teor alcoólico', 'alcohol', p.alcohol)}
        {T('Avaliação de 0 a 5 (vazio = sem avaliações)', 'rating', p.rating, { type: 'number', min: 0, max: 5, step: 0.1 })}
        <label className="f w">Descrição<textarea name="description" rows="4" defaultValue={p.description} /></label>
        <fieldset className="w"><legend>Onde aparece</legend><div className="chk"><label className="r"><input type="checkbox" name="active" defaultChecked={p.id ? !!p.active : true} />Ativo na loja</label>{Object.entries(SECTIONS).map(([k, l]) => <label className="r" key={k}><input type="checkbox" name={k} defaultChecked={!!p[k]} />{l}</label>)}</div></fieldset>
      </div>
      <div className="end">{p.id && <button type="button" className="link" onClick={async () => { if (confirm(`Apagar "${p.name}" de vez? Para o esconder da loja, basta desativá-lo.`) && await run(() => api('DELETE', `/admin/products/${p.id}`), 'Vinho apagado')) removed(p.id) }}>Apagar vinho</button>}<button type="button" className="btn line" onClick={() => ref.current.close()}>Cancelar</button><button className="btn" disabled={busy}>{busy ? 'A enviar imagem…' : 'Guardar'}</button></div>
    </form></dialog>
  )
}

function Posts({ run }) {
  const [l, set] = useState(null), [edit, setEdit] = useState(null)
  useEffect(() => { run(() => api('GET', '/admin/posts')).then((r) => r && set(r)) }, [run])
  if (!l) return null
  const put = (p) => set((l) => (l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? p : x)) : [p, ...l]))
  return <><div className="adm-head"><h1>Blog</h1><button className="btn" onClick={() => setEdit({})}>Novo artigo</button></div>{!l.length && <p className="empty">Ainda não há artigos.</p>}
    {l.map((p) => <div className={`arow post ${p.active ? '' : 'off'}`} key={p.id}>{p.image ? <img src={p.image} alt="" loading="lazy" /> : <span className="noimg" />}<div className="an"><b>{p.title}</b><small>{date(p.created_at)}</small></div>
      <button className="sw" role="switch" aria-checked={!!p.active} aria-label={`Visível no blog: ${p.title}`} onClick={async () => { const r = await run(() => api('PATCH', `/admin/posts/${p.id}`, { active: !p.active }), p.active ? 'Escondido do blog' : 'Visível no blog'); if (r) put(r) }}>{p.active ? 'Visível' : 'Escondido'}</button><button className="link" onClick={() => setEdit(p)}>Editar</button></div>)}
    {edit && <PostEditor p={edit} run={run} close={() => setEdit(null)} saved={(p) => { put(p); setEdit(null) }} removed={(id) => { set((l) => l.filter((x) => x.id !== id)); setEdit(null) }} />}</>
}

function PostEditor({ p, run, close, saved, removed }) {
  const ref = useRef(null), [img, setImg] = useState(p.image || ''), [busy, setBusy] = useState(false)
  useEffect(() => { ref.current.showModal() }, [])
  const upload = async (e) => { const file = e.target.files[0]; if (!file) return; setBusy(true); const r = await run(() => sendPhoto(file)); setBusy(false); if (r) setImg(r.url) }
  const submit = async (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const r = await run(() => api(p.id ? 'PATCH' : 'POST', '/admin/posts' + (p.id ? `/${p.id}` : ''), { title: f.get('title'), body: f.get('body'), image: img, active: f.has('active') }), 'Artigo guardado')
    if (r) saved(r)
  }
  return <dialog ref={ref} className="ed" onClose={close} aria-label={p.id ? 'Editar artigo' : 'Novo artigo'}><form onSubmit={submit}><h2>{p.id ? 'Editar artigo' : 'Novo artigo'}</h2>
    <div className="fields"><label className="f w">Título<input name="title" defaultValue={p.title ?? ''} required maxLength="200" /></label>
      <div className="w up">{img && <img src={img} alt="" />}<label className="f">Fotografia (JPG, PNG ou WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} /></label></div>
      <label className="f w">Texto<textarea name="body" rows="14" defaultValue={p.body ?? ''} required maxLength="50000" /><small className="muted">Deixe uma linha em branco entre parágrafos. Para um subtítulo, comece a linha com “# ”.</small></label>
      <label className="r w"><input type="checkbox" name="active" defaultChecked={p.id ? !!p.active : true} />Visível no blog</label></div>
    <div className="end">{p.id && <button type="button" className="link" onClick={async () => { if (confirm(`Apagar "${p.title}" de vez? Para o esconder, basta desligar “Visível”.`) && await run(() => api('DELETE', `/admin/posts/${p.id}`), 'Artigo apagado')) removed(p.id) }}>Apagar artigo</button>}<button type="button" className="btn line" onClick={() => ref.current.close()}>Cancelar</button><button className="btn" disabled={busy}>{busy ? 'A enviar imagem…' : 'Guardar'}</button></div></form></dialog>
}

const OS = ['nova', 'confirmada', 'enviada', 'entregue', 'cancelada']
const PAY = { mbway: 'MB WAY', transferencia: 'Transferência', entrega: 'Na entrega' }
function Orders({ run }) {
  const [l, set] = useState(null)
  const load = useCallback(() => run(() => api('GET', '/admin/orders')).then((r) => r && set(r)), [run])
  useEffect(() => { load() }, [load])
  if (!l) return null
  const change = async (o, status) => { if (status === 'cancelada' && !confirm(`Cancelar a encomenda ${o.code}? Não pode ser reaberta.`)) return; await run(() => api('PATCH', `/admin/orders/${o.id}`, { status }), 'Encomenda atualizada'); load() }
  return <><div className="adm-head"><h1>Encomendas</h1></div>{!l.length && <p className="empty">Ainda não há encomendas.</p>}{l.map((o) => (
    <section className="ord" key={o.id}><header><b>{o.code}</b><span className="muted">{date(o.created_at)}</span><b>{eur(o.total_cents)}</b><span>{PAY[o.payment]}</span><select aria-label={`Estado de ${o.code}`} value={o.status} disabled={o.status === 'cancelada'} onChange={(e) => change(o, e.target.value)}>{OS.map((s) => <option key={s}>{s}</option>)}</select></header>
      <div><div>{o.items.map((i) => <p className="oline" key={i.id}><span>{i.qty} × {i.name}{!!i.on_order && <b className="tan"> (por encomenda)</b>}</span><b>{eur(i.price_cents * i.qty)}</b></p>)}<p className="oline muted"><span>Envio</span><span>{eur(o.shipping_cents)}</span></p></div>
        <p><b>{o.name}</b><br />{o.phone} · {o.email}<br />{o.address}, {o.postal} {o.city}{o.nif && <><br />NIF {o.nif}</>}{o.notes && <><br /><em>{o.notes}</em></>}</p></div></section>))}</>
}
function Messages({ run }) {
  const [d, set] = useState(null)
  useEffect(() => { run(() => api('GET', '/admin/messages')).then((r) => r && set(r)) }, [run])
  if (!d) return null
  return <><div className="adm-head"><h1>Mensagens</h1></div>{!d.messages.length && <p className="empty">Ainda não há mensagens.</p>}{d.messages.map((m) => <section className="ord" key={m.id}><header><b>{m.name}</b><a href={`mailto:${m.email}`}>{m.email}</a><span className="muted">{date(m.created_at)}</span></header><p style={{ whiteSpace: 'pre-line' }}>{m.body}</p></section>)}
    <div className="panel"><h2>Newsletter ({d.subscribers.length})</h2>{d.subscribers.map((s) => <p key={s.email}>{s.email}</p>)}</div></>
}
function Settings({ run }) {
  const [s, set] = useState(null), [busy, setBusy] = useState(false)
  useEffect(() => { run(() => api('GET', '/store')).then((r) => r && set(r.settings)) }, [run])
  if (!s) return null
  const save = (b) => run(async () => api('PUT', '/admin/settings', typeof b === 'function' ? b() : b), 'Definições guardadas').then((r) => r && set(r))
  const submit = (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save(() => ({ announcement: f.get('announcement'), phone: f.get('phone'), email: f.get('email'), address: f.get('address'), shipping_cents: toCents(f.get('ship')) ?? 0, free_shipping_from_cents: toCents(f.get('free')) ?? 0 })) }
  const video = async (e) => { const file = e.target.files[0]; if (!file) return; setBusy(true); const u = await run(async () => { if (file.size > 4e6) throw new Error('O vídeo tem de ter menos de 4 MB.'); const r = await api('POST', '/admin/upload', file); if (r.kind !== 'video') throw new Error('Escolha um vídeo MP4 ou WebM.'); return r }); if (u) await save({ intro_video: u.url, intro_enabled: 1 }); setBusy(false) }
  const T = (l, n, v, c = '') => <label className={`f ${c}`}>{l}<input name={n} defaultValue={v} /></label>
  return <><div className="adm-head"><h1>Definições</h1></div>
    <form className="panel" onSubmit={submit}><h2>Loja</h2><div className="fields">{T('Aviso no topo (*texto* fica a dourado)', 'announcement', s.announcement, 'w')}{T('Telefone', 'phone', s.phone)}{T('Email', 'email', s.email)}{T('Morada', 'address', s.address, 'w')}{T('Custo de envio (€)', 'ship', toEuro(s.shipping_cents))}{T('Envio grátis a partir de (€)', 'free', toEuro(s.free_shipping_from_cents))}</div><p style={{ marginTop: 20 }}><button className="btn">Guardar</button></p></form>
    <section className="panel"><h2>Vídeo de entrada</h2><button className="sw" role="switch" aria-checked={!!s.intro_enabled} onClick={() => save({ intro_enabled: s.intro_enabled ? 0 : 1 })}>Mostrar o vídeo ao entrar no site</button>{s.intro_video ? <video src={s.intro_video} controls muted playsInline /> : <p className="muted">Ainda não há vídeo.</p>}<label className="f">Trocar vídeo (MP4 ou WebM, até 4 MB)<input type="file" accept="video/mp4,video/webm" disabled={busy} onChange={video} /></label></section></>
}
