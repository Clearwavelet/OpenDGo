import { preview } from 'vite'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
const read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const root = resolve(process.env.OPENDGO_PROJECT || read('opendgo.json').project)
const project = read(join(root, 'project.json'))
const python = process.env.PYTHON || 'route-sdk/.venv/bin/python'
const run = (cmd, args, env = process.env) => execFileSync(cmd, args, { stdio: 'inherit', env })
run(python, [
  'route-sdk/route/survey.py',
  ...(project.reviewBoxes ? ['--boxes', join(root, project.reviewBoxes)] : []),
])
const server = await preview({ preview: { host: '127.0.0.1', port: 4191, open: false } })
try {
  process.env.REVIEW_URL = server.resolvedUrls.local[0]
  await import('./capture.mjs')
  run(python, ['route-sdk/route/compare.py', 'sim'])
} finally {
  await server.close()
}
