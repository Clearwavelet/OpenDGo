import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const repo = fileURLToPath(new URL('../', import.meta.url))
const read = (p) => JSON.parse(readFileSync(p))
const dir = resolve(
  process.argv[2] ||
    process.env.OPENDGO_PROJECT ||
    resolve(repo, read(join(repo, 'opendgo.json')).project),
)
const target = join(repo, 'OpenDGo/public/routes')
const src = join(dir, 'package')
const { id, version, title } = read(join(src, 'route.json'))
if (!/^[a-z0-9_-]+$/i.test(id) || version !== 1) throw Error('Invalid route id/version')
mkdirSync(target, { recursive: true })
if (dir !== join(repo, 'Routes', id)) throw Error('Place route under Routes/' + id)
const file = join(target, 'index.json')
const registry = existsSync(file) ? read(file) : { default: id, routes: [] }
const entry = registry.routes.find((r) => r.id === id) ?? { id }
entry.title = title
entry.scene = existsSync(join(src, 'scene.js'))
if (!registry.routes.includes(entry)) registry.routes.push(entry)
writeFileSync(file, JSON.stringify(registry, null, 2) + '\n')
console.log('Installed', id, '?route=' + id)
