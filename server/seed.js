// Substitui todos os vinhos da base de dados pelos de server/catalog.json (as encomendas mantêm-se).
import fs from 'node:fs'
import path from 'node:path'
import { openPostgres, openLocal, prepare, replaceCatalog } from './db.js'
const root = path.resolve(import.meta.dirname, '..')
if (fs.existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'))
const db = process.env.DATABASE_URL ? await openPostgres(process.env.DATABASE_URL) : await openLocal(path.resolve(root, process.env.DATA_DIR || 'data', 'pg'))
await prepare(db)
console.log(await replaceCatalog(db, JSON.parse(fs.readFileSync(path.join(root, 'server/catalog.json'), 'utf8'))), 'vinhos carregados')
await db.close()
