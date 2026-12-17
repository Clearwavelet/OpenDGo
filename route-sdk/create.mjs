import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
const id = process.argv[2]
if (!id || !/^[a-z0-9_-]+$/i.test(id)) throw Error('npm run route:new -- <id>')
const folder = resolve('Routes', id)
mkdirSync(folder)
mkdirSync(join(folder, 'package'))
const save = (file, data) => writeFileSync(join(folder, file), JSON.stringify(data, null, 2) + '\n')
save('project.json', { id })
save('package/route.json', {
  version: 1,
  id,
  title: id,
  stations: [
    { code: '01', name: 'Start', m: 0 },
    { code: '02', name: 'End', m: 490 },
  ],
  speed: 45,
  cameraHeight: 2.7,
  gauge: 1.067,
  alignment: 'alignment.json',
})
save('package/alignment.json', [
  [0, 0, 0],
  [0, 0, -150],
  [18, 2, -310],
  [45, 2, -500],
])
console.log(folder)
