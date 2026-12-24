// Efeitos do site, sem bibliotecas. O modo fica em <html data-motion>:
//   full = tudo ligado (o normal, em todos os aparelhos); calm = só aparecimentos suaves.
// Por decisão do dono da loja, não segue o "reduzir movimento" do sistema: o visitante reduz no rodapé, ou com ?animacoes=1 / ?animacoes=0 no endereço.
const root = document.documentElement
const KEY = 'cr_motion'
export const full = () => root.dataset.motion === 'full'

export function initMotion() {
  const q = new URLSearchParams(location.search).get('animacoes')
  let saved = q === '1' ? 'full' : q === '0' ? 'calm' : null
  try { if (saved) localStorage.setItem(KEY, saved); else saved = localStorage.getItem(KEY) } catch { /* sem armazenamento */ }
  root.dataset.motion = saved === 'calm' ? 'calm' : 'full'
}
export function setMotion(on) {
  root.dataset.motion = on ? 'full' : 'calm'
  try { localStorage.setItem(KEY, root.dataset.motion) } catch { /* sem armazenamento */ }
}

// ---------- entrada: nada começa por baixo do vídeo ----------
let ready = false
const waiting = new Set(), later = new Set()
/** Corre `fn` quando a entrada terminar (ou já, se já terminou). Devolve como cancelar. */
export function onReady(fn) { if (ready) fn(); else later.add(fn); return () => later.delete(fn) }
export function markReady() {
  if (ready) return
  ready = true
  root.dataset.ready = ''
  for (const el of waiting) io.observe(el)
  waiting.clear()
  for (const fn of later) fn()
  later.clear()
}

// ---------- aparecimento ao fazer scroll ----------
// tipo de efeito por elemento; quem está dentro de outro já animado não se anima outra vez
const REVEAL = {
  title: 'main .title, .foot .title, .page > .crumbs',
  wipe: '.cover, .posts a > img',
  up: '.card, .li, .perks > div, .tale-t > :not(.title), .tale-t dl > div, .gift-g p, .gift-g .btn, .cats-l > a, .picks > header .more, .seek p, .seek .btn, .posts > a > :not(img), .news-row > *, .foot-cols > *, .filters, .pdp-t > *, .cline, .sum, .page .fields > *, .narrow > p, .narrow > h2',
}
const ALL = Object.values(REVEAL).join(',')
const io = new IntersectionObserver((entries) => {
  let n = 0
  for (const e of entries) {
    if (!e.isIntersecting) continue
    const el = e.target
    io.unobserve(el)
    el.style.setProperty('--dl', `${Math.min(n++, 9) * 75}ms`)
    el.dataset.in = ''
    // No fim volta ao estado normal, para não interferir com os efeitos de passar o rato.
    setTimeout(() => { delete el.dataset.rv; delete el.dataset.in; el.style.removeProperty('--dl') }, 3200)
  }
}, { rootMargin: '0px 0px -7% 0px' })
const known = new WeakSet()

function scan() {
  for (const el of document.querySelectorAll(ALL)) {
    if (known.has(el)) continue
    known.add(el)
    if (el.closest('dialog') || el.parentElement.closest('[data-rv]')) continue
    el.dataset.rv = Object.keys(REVEAL).find((k) => el.matches(REVEAL[k]))
    if (el.matches('.perks > div')) for (const s of el.querySelectorAll('path, circle, rect')) s.setAttribute('pathLength', 1)
    if (ready) io.observe(el); else waiting.add(el)
  }
  parallax = [...document.querySelectorAll('[data-px]')]
  progress = [...document.querySelectorAll('[data-prog]')]
  measure()
}

// ---------- scroll: profundidade, cabeçalho e copo ----------
let parallax = [], progress = [], reels = [], queued = false, last = 0
const wide = matchMedia('(min-width: 861px) and (hover: hover)')
// Galeria presa: a altura da secção é a distância que a fila tem de andar para o lado.
function measure() {
  reels = [...document.querySelectorAll('[data-reel]')].map((el) => {
    const row = el.querySelector('.reel-t'), pin = wide.matches && full()
    el.toggleAttribute('data-pin', pin)
    const far = pin ? Math.max(0, row.scrollWidth - document.documentElement.clientWidth) : 0
    el.style.height = pin ? `${far + innerHeight}px` : ''
    if (!pin) row.style.transform = ''
    return { el, row, far, items: [...el.querySelectorAll('.rp')] }
  })
  frame()
}
const clamp = (v) => Math.min(1, Math.max(0, v))
function frame() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    const y = scrollY, vh = innerHeight
    root.style.setProperty('--p', (y / Math.max(1, root.scrollHeight - vh)).toFixed(3))
    root.toggleAttribute('data-deep', y > 700)
    if (y < 160) root.dataset.bar = 'top'
    else if (Math.abs(y - last) > 6) root.dataset.bar = y > last ? 'hide' : 'show'
    if (Math.abs(y - last) > 6 || y < 160) last = y
    if (full()) for (const el of parallax) {
      const r = el.getBoundingClientRect()
      if (r.bottom > -60 && r.top < vh + 60) el.style.setProperty('--sy', ((r.top + r.height / 2 - vh / 2) / vh).toFixed(3))
    }
    if (full()) for (const el of progress) {
      const r = el.getBoundingClientRect()
      if (r.bottom > -60 && r.top < vh + 60) el.style.setProperty('--pr', clamp((vh * 0.92 - r.top) / (vh * 0.62 + r.height * 0.35)).toFixed(3))
    }
    for (const { el, row, far, items } of reels) {
      if (!far) continue
      const r = el.getBoundingClientRect()
      if (r.bottom < -60 || r.top > vh + 60) continue
      row.style.transform = `translate3d(${(-clamp(-r.top / far) * far).toFixed(1)}px,0,0)`
      for (const it of items) { const b = it.getBoundingClientRect(); it.style.setProperty('--x', ((b.left + b.width / 2) / innerWidth - 0.5).toFixed(3)) }
    }
  })
}

let current = () => location.pathname

// ---------- rato: inclinação das garrafas ----------
function tilt(e) {
  if (e.pointerType !== 'mouse' || !full()) return
  const el = e.target.closest?.('.card-img, .hero, .pdp-img, .cats, .rp')
  if (!el) return
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3))
  el.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3))
}

/** Liga os efeitos à loja. `go` navega para um endereço interno. Devolve a função que desliga tudo. */
export function startMotion(go, where) {
  current = where
  scan()
  const mo = new MutationObserver(scan)
  mo.observe(document.getElementById('root'), { childList: true, subtree: true })
  const open = (e) => openBottle(e, go) || curtain(e, go)
  // Com o teclado, a página acompanha a garrafa que recebe o foco dentro da galeria.
  const focus = (e) => {
    const it = e.target.closest?.('[data-pin] .rp, [data-pin] .reel-h')
    if (!it || !e.target.matches(':focus-visible')) return
    const g = reels.find((x) => x.el.contains(it))
    g.el.querySelector('.reel-s').scrollLeft = 0
    window.scrollTo(0, g.el.getBoundingClientRect().top + scrollY + Math.min(g.far, Math.max(0, it.offsetLeft - innerWidth * 0.35)))
  }
  addEventListener('scroll', frame, { passive: true })
  addEventListener('resize', measure)
  document.addEventListener('focusin', focus)
  document.addEventListener('pointermove', tilt, { passive: true })
  document.addEventListener('click', open, true)
  return () => {
    mo.disconnect()
    removeEventListener('scroll', frame)
    removeEventListener('resize', measure)
    document.removeEventListener('focusin', focus)
    document.removeEventListener('pointermove', tilt)
    document.removeEventListener('click', open, true)
  }
}

// ---------- da loja para a página do vinho: a garrafa viaja de um lado para o outro ----------
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
function openBottle(e, go) {
  if (import.meta.env.MODE === 'preview' || !document.startViewTransition || !full()) return
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = e.target.closest?.('a[href^="/vinho/"]')
  const img = a && !a.closest('dialog') && a.closest('.card, .li, .rp')?.querySelector('img')
  if (!img) return
  e.preventDefault()
  const href = a.getAttribute('href'), slug = href.split('/').pop()
  const old = document.querySelector('.pdp-img img')
  if (old) old.style.viewTransitionName = 'none'
  img.style.viewTransitionName = 'garrafa'
  root.dataset.vt = ''
  const t = document.startViewTransition(async () => {
    img.style.viewTransitionName = ''
    go(href)
    let next
    for (let i = 0; i < 60 && !(next = document.querySelector(`.pdp[data-slug="${CSS.escape(slug)}"] .pdp-img img`)); i++) await pause(10)
    window.scrollTo(0, 0)
    next?.closest('.pg').classList.add('still') // a página já entrou com a transição
    if (next) await Promise.race([next.decode().catch(() => {}), pause(400)])
  })
  t.ready.catch(() => {})
  t.finished.catch(() => {}).finally(() => delete root.dataset.vt)
  return true
}

// ---------- entre páginas: um pano verde sobe, a página troca por trás e o pano sai por cima ----------
let moving = false
function curtain(e, go) {
  if (!full() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = e.target.closest?.('#root a[href^="/"]')
  if (!a || a.target || a.pathname === current() || a.pathname.startsWith('/admin')) return
  e.preventDefault()
  if (moving) return
  moving = true
  const href = a.getAttribute('href'), c = document.createElement('div')
  c.className = 'curtain'
  c.innerHTML = '<span>Cave Royal</span>'
  c.setAttribute('aria-hidden', 'true')
  document.body.append(c)
  if (c.showPopover) { c.popover = 'manual'; c.showPopover() } // para ficar por cima do menu e do carrinho
  const ease = 'cubic-bezier(.76,0,.24,1)'
  const run = (frames, duration) => Promise.race([c.animate(frames, { duration, easing: ease, fill: 'both' }).finished.catch(() => {}), pause(duration + 300)])
  ;(async () => {
    await run([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], 560)
    go(href)
    await pause(170)
    await run([{ clipPath: 'inset(0)' }, { clipPath: 'inset(0 0 100% 0)' }], 720)
  })().finally(() => { c.remove(); moving = false })
}

// ---------- adicionar ao carrinho: a garrafa voa até ao ícone ----------
export async function flyToCart(from) {
  const img = from.closest('.card, .pdp')?.querySelector('.card-img img, .pdp-img img'), cart = document.querySelector('[data-cart]')
  if (!full() || !img || !cart) return
  root.dataset.bar = scrollY < 160 ? 'top' : 'show'
  const a = img.getBoundingClientRect(), b = cart.getBoundingClientRect()
  // Se o cabeçalho ainda estiver a descer, o destino é o sítio onde vai ficar.
  const bar = document.querySelector('.bar').getBoundingClientRect(), y = b.top - (scrollY < 160 ? 0 : bar.top)
  const c = img.cloneNode()
  c.className = 'fly'
  c.removeAttribute('style')
  Object.assign(c.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` })
  document.body.append(c)
  const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = y + b.height / 2 - a.top - a.height / 2
  const go = c.animate([
    { transform: 'none', opacity: 1, easing: 'cubic-bezier(.3,0,.4,1)' },
    { transform: `translate(${dx * 0.25}px, ${Math.min(dy, 0) * 0.45 - 40}px) rotate(-10deg) scale(.75)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.5,0,.8,.5)' },
    { transform: `translate(${dx}px, ${dy}px) rotate(18deg) scale(.08)`, opacity: 0.5 },
  ], { duration: 820 })
  await Promise.race([go.finished.catch(() => {}), pause(1200)])
  c.remove()
  cart.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35) rotate(-8deg)' }, { transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' })
  await pause(160)
}
