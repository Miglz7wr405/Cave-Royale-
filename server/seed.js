// Substitui todos os vinhos da base de dados pelos de server/catalog.json (as encomendas mantêm-se).
import fs from 'node:fs'
import path from 'node:path'
import { openDb, loadCatalog } from './db.js'
const root = path.resolve(import.meta.dirname, '..')
if (fs.existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'))
const db = openDb(path.resolve(root, process.env.DATA_DIR || 'data', 'cave-royal.db'))
console.log(loadCatalog(db, JSON.parse(fs.readFileSync(path.join(root, 'server/catalog.json'), 'utf8')), { replace: true }), 'vinhos carregados')
