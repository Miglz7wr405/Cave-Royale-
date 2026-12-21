import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { api, eur } from '../api.js'
import { Title } from '../ui.jsx'
import { QtyBox } from '../Layout.jsx'

const Totals = ({ subtotal, shipping, total }) => (
  <dl className="totals"><div><dt>Subtotal</dt><dd>{eur(subtotal)}</dd></div><div><dt>Envio</dt><dd>{shipping ? eur(shipping) : 'Grátis'}</dd></div><div className="t"><dt>Total</dt><dd>{eur(total)}</dd></div></dl>
)
const Empty = () => <div className="wrap page"><Title as="h1" a="O carrinho está" b="vazio" /><p className="muted">Ainda não escolheu nenhum vinho.</p><Link className="btn" to="/loja">Ir para a loja</Link></div>

export function Cart() {
  const s = useStore()
  if (!s.lines.length) return <Empty />
  return (
    <div className="wrap page"><Title as="h1" a="O seu" b="carrinho" />
      <div className="split">
        <div>{s.lines.map((l) => (
          <div className="cline" key={l.p.id}><img src={l.p.image} alt="" /><div><Link to={`/vinho/${l.p.slug}`}><b>{l.p.name}</b></Link><span className="muted">{eur(l.p.price_cents)}{l.p.status === 'on_order' && ' · Por encomenda'}</span></div>
            <QtyBox line={l} setQty={s.setQty} /><strong>{eur(l.p.price_cents * l.qty)}</strong><button className="link" onClick={() => s.setQty(l.p.id, 0)}>Remover</button></div>
        ))}</div>
        <aside className="sum"><h2>Resumo</h2><Totals {...s} />{s.shipping > 0 && <p className="muted">Faltam {eur(s.settings.free_shipping_from_cents - s.subtotal)} para envio gratuito.</p>}<Link className="btn dark" to="/finalizar">Finalizar compra</Link></aside>
      </div>
    </div>
  )
}

const PAY = { mbway: 'MB WAY', transferencia: 'Transferência bancária', entrega: 'Pagamento na entrega' }
const F = ({ l, n, ...r }) => <label className="f">{l}<input name={n} required {...r} /></label>

export function Checkout() {
  const s = useStore()
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(null)
  if (done) return (
    <div className="wrap page narrow"><Title as="h1" a="Obrigado pela sua" b="encomenda" />
      <p>A encomenda <b>{done.code}</b> ficou registada. Vamos contactá-lo para confirmar o pagamento ({PAY[done.payment]}) e a entrega.</p>
      {done.items.map((i, n) => <p className="oline" key={n}><span>{i.qty} × {i.name}{i.on_order && <small> (por encomenda)</small>}</span><b>{eur(i.price_cents * i.qty)}</b></p>)}
      <Totals subtotal={done.subtotal_cents} shipping={done.shipping_cents} total={done.total_cents} /><Link className="btn" to="/loja">Continuar a comprar</Link></div>
  )
  if (!s.lines.length) return <Empty />
  const submit = async (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true); setErr('')
    try {
      const o = await api('POST', '/orders', { ...f, adult: f.adult === 'on', items: s.lines.map((l) => ({ id: l.p.id, qty: l.qty })) })
      setDone(o); s.clear(); s.reload(); window.scrollTo(0, 0)
    } catch (x) { setErr(x.message); if (x.status === 409) s.reload() } finally { setBusy(false) }
  }
  return (
    <div className="wrap page"><Title as="h1" a="Finalizar" b="compra" />
      <form className="split" onSubmit={submit}>
        <div className="fields">
          <F l="Nome completo" n="name" autoComplete="name" /><F l="Email" n="email" type="email" autoComplete="email" /><F l="Telefone" n="phone" type="tel" autoComplete="tel" />
          <label className="f">NIF (opcional)<input name="nif" inputMode="numeric" pattern="\d{9}" title="9 dígitos" /></label>
          <label className="f w">Morada<input name="address" required autoComplete="street-address" /></label>
          <F l="Código postal" n="postal" pattern="\d{4}-\d{3}" title="Formato 0000-000" placeholder="0000-000" autoComplete="postal-code" /><F l="Localidade" n="city" autoComplete="address-level2" />
          <label className="f w">Notas (opcional)<textarea name="notes" rows="3" maxLength="1000" /></label>
          <fieldset className="w"><legend>Pagamento</legend>{Object.entries(PAY).map(([k, v], i) => <label className="r" key={k}><input type="radio" name="payment" value={k} defaultChecked={!i} />{v}</label>)}</fieldset>
          <label className="r w"><input type="checkbox" name="adult" required />Confirmo que tenho 18 anos ou mais e aceito os termos e condições.</label>
        </div>
        <aside className="sum"><h2>A sua encomenda</h2>{s.lines.map((l) => <p className="oline" key={l.p.id}><span>{l.qty} × {l.p.name}</span><b>{eur(l.p.price_cents * l.qty)}</b></p>)}<Totals {...s} />
          <p role="alert" className="err">{err}</p><button className="btn dark" disabled={busy}>{busy ? 'A enviar…' : 'Confirmar encomenda'}</button></aside>
      </form>
    </div>
  )
}
