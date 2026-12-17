import { createReadStream, lstatSync, readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const registry = join(root, 'public/routes/index.json')
const types = {
  '.json': 'application/json', '.js': 'text/javascript', '.txt': 'text/plain; charset=utf-8',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.ktx2': 'image/ktx2', '.b3dm': 'application/octet-stream',
}

// Both dev and production expose exactly the same registered package files.
function assets() {
  const files = new Map()
  function collect(dir, prefix) {
    if (!lstatSync(dir).isDirectory()) throw Error('Expected directory: ' + dir)
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (item.name.startsWith('.')) continue
      const path = join(dir, item.name)
      const url = prefix + '/' + item.name
      if (item.isDirectory()) collect(path, url)
      else if (item.isFile() && Object.hasOwn(types, extname(path).toLowerCase())) files.set(url, path)
      else throw Error('Unsupported route asset or symbolic link: ' + path)
    }
  }
  const routes = join(root, '../Routes')
  if (!lstatSync(routes).isDirectory()) throw Error('Missing Routes directory')
  for (const { id } of JSON.parse(readFileSync(registry, 'utf8')).routes) {
    if (!/^[a-z0-9_-]+$/i.test(id) || !lstatSync(join(routes, id)).isDirectory())
      throw Error('Invalid route directory: ' + id)
    collect(join(routes, id, 'package'), 'routes/' + id)
  }
  return files
}

export default {
  root,
  base: './',
  plugins: [{
    name: 'opendgo-routes',
    configureServer(server) {
      let files = assets()
      server.watcher.add([registry, ...files.values()])
      server.watcher.on('change', file => {
        if (file === registry) server.restart()
      })
      server.middlewares.use((req, res, next) => {
        const raw = req.url.split('?')[0]
        if (!raw.startsWith('/routes/') || raw === '/routes/index.json') return next()
        let key
        try { key = decodeURIComponent(raw.slice(1)) }
        catch { res.writeHead(400).end(); return }
        if (!files.has(key)) files = assets()
        const path = files.get(key)
        if (!path) return res.writeHead(404).end()
        res.setHeader('Content-Type', types[extname(path).toLowerCase()])
        createReadStream(path).on('error', next).pipe(res)
      })
    },
    generateBundle() {
      for (const [fileName, path] of assets())
        this.emitFile({ type: 'asset', fileName, source: readFileSync(path) })
    },
  }],
}
