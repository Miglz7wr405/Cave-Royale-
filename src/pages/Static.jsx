import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { api, eur } from '../api.js'
import { Card, Title } from '../ui.jsx'

const Page = ({ a, b, children, img }) => <div className="wrap page narrow"><Title as="h1" a={a} b={b} />{img && <img className="cover" src={img} alt="" />}{children}</div>

export const NotFound = () => <Page a="Página não" b="encontrada"><p>O endereço não existe ou o vinho já não está disponível.</p><Link className="btn" to="/loja">Ver todos os vinhos</Link></Page>
export const About = () => <Page a="Sobre a" b="Cave Royal" img="/img/about.jpg"><p>A Cave Royal é uma garrafeira online dedicada a vinhos exclusivos. Escolhemos cada garrafa pela qualidade e pela história de quem a faz.</p><p>Se procura um vinho que não vê na loja, diga-nos: muitos rótulos estão disponíveis por encomenda.</p><Link className="btn" to="/loja">Conhecer os vinhos</Link></Page>
export const Shipping = () => { const { settings: s } = useStore(); return <Page a="Envios e" b="devoluções"><h2>Envios</h2><p>O envio custa {eur(s.shipping_cents)} e é gratuito em encomendas a partir de {eur(s.free_shipping_from_cents)}. Nos vinhos por encomenda, confirmamos consigo o prazo antes de avançar.</p><h2>Devoluções</h2><p>Nas compras online tem 14 dias após a receção para desistir da compra, com as garrafas fechadas e em bom estado. Se alguma chegar danificada, contacte-nos logo que possível.</p></Page> }
export const Terms = () => <Page a="Termos e" b="condições"><p>A venda de bebidas alcoólicas é proibida a menores de 18 anos. Ao encomendar, confirma que tem idade legal.</p><p>Os preços incluem IVA. A encomenda só fica fechada depois de confirmarmos consigo a disponibilidade, o pagamento e a entrega.</p><p>Os seus dados servem apenas para tratar da encomenda e responder aos seus contactos.</p></Page>
export const Wishlist = () => { const { products, wish } = useStore(); const l = products.filter((p) => wish.includes(p.id)); return <div className="wrap page"><Title as="h1" a="Os seus" b="favoritos" />{l.length ? <div className="cards">{l.map((p) => <Card key={p.id} p={p} />)}</div> : <p className="muted">Toque no coração de um vinho para o guardar aqui.</p>}</div> }

let cache // os artigos ficam em memória enquanto a loja está aberta
function usePosts() {
  const [l, set] = useState(cache), [err, setErr] = useState('')
  useEffect(() => { api('GET', '/posts').then((r) => set((cache = r))).catch((e) => setErr(e.message)) }, [])
  return [l, err]
}
const blocks = (t) => t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
export const Blog = () => {
  const [l, err] = usePosts()
  return <div className="wrap page"><Title as="h1" a="O nosso" b="blog" />{err && !l && <p className="err">{err}</p>}{l && !l.length && <p className="muted">Os primeiros artigos estão a caminho.</p>}
    <div className="posts">{l?.map((x) => <Link key={x.id} to={`/blog/${x.slug}`}>{x.image && <img src={x.image} alt="" />}<h2>{x.title}</h2><p>{blocks(x.body).find((t) => !t.startsWith('# '))}</p><span className="more">Ler artigo</span></Link>)}</div></div>
}
export const Article = () => {
  const [l, err] = usePosts(), { slug } = useParams(), x = l?.find((p) => p.slug === slug)
  if (!l) return <div className="wrap page"><p className="err">{err}</p></div>
  return x ? <Page a="" b={x.title} img={x.image}>{blocks(x.body).map((t, i) => (t.startsWith('# ') ? <h2 key={i}>{t.slice(2)}</h2> : <p key={i}>{t}</p>))}<Link className="more" to="/blog">Voltar ao blog</Link></Page> : <NotFound />
}

export function Contact() {
  const { settings: s, products } = useStore()
  const [sp] = useSearchParams(), wine = products.find((p) => p.slug === sp.get('vinho'))
  const [m, setM] = useState('')
  const submit = async (e) => { e.preventDefault(); const f = e.currentTarget; try { await api('POST', '/messages', Object.fromEntries(new FormData(f))); f.reset(); setM('Mensagem enviada. Respondemos o mais depressa possível.') } catch (x) { setM(x.message) } }
  return <div className="wrap page"><Title as="h1" a="Fale" b="connosco" /><div className="split"><form className="fields" onSubmit={submit}><label className="f">Nome<input name="name" required autoComplete="name" /></label><label className="f">Email<input name="email" type="email" required autoComplete="email" /></label><label className="f w">Mensagem<textarea name="body" rows="6" required maxLength="3000" defaultValue={wine ? `Gostava de saber o preço e a disponibilidade de ${wine.name}.` : ''} /></label><div className="w"><button className="btn">Enviar mensagem</button><p role="status" className="form-msg">{m}</p></div></form>
    <aside className="sum"><h2>Contactos</h2><p>{s.address}</p><p>{s.phone}</p><p>{s.email}</p></aside></div></div>
}
