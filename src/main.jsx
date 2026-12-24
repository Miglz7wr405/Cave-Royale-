import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter, Routes, Route } from 'react-router-dom'
import '@fontsource-variable/bodoni-moda'
import '@fontsource-variable/hanken-grotesk'
import './styles.css'
import './motion.css'
import { initMotion } from './motion.js'
import { StoreProvider } from './store.jsx'
import Layout from './Layout.jsx'
import Home from './pages/Home.jsx'
import Shop from './pages/Shop.jsx'
import Product from './pages/Product.jsx'
import { Cart, Checkout } from './pages/Cart.jsx'
import { About, Blog, Article, Contact, Wishlist, Shipping, Terms, NotFound } from './pages/Static.jsx'

const Router = import.meta.env.MODE === 'preview' ? MemoryRouter : BrowserRouter
const Admin = lazy(() => import('./admin/Admin.jsx'))

initMotion()
try { setTimeout(() => sessionStorage.removeItem('cr_retry'), 8000) } catch { /* sem armazenamento */ }
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Router>
      <Routes>
        <Route path="/admin/*" element={<Suspense fallback={null}><Admin /></Suspense>} />
        <Route element={<StoreProvider><Layout /></StoreProvider>}>
          <Route index element={<Home />} />
          <Route path="loja" element={<Shop />} />
          <Route path="vinho/:slug" element={<Product />} />
          <Route path="carrinho" element={<Cart />} />
          <Route path="finalizar" element={<Checkout />} />
          <Route path="favoritos" element={<Wishlist />} />
          <Route path="sobre" element={<About />} />
          <Route path="blog" element={<Blog />} />
          <Route path="blog/:slug" element={<Article />} />
          <Route path="contacto" element={<Contact />} />
          <Route path="envios" element={<Shipping />} />
          <Route path="termos" element={<Terms />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Router>
  </StrictMode>,
)
