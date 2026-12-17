import { rolldown } from 'rolldown';
import { readFileSync, writeFileSync } from 'node:fs';
import {resolve} from 'node:path'
const project=process.env.OPENDGO_PROJECT || resolve('../..',JSON.parse(readFileSync('../../opendgo.json')).project)
const dest=resolve(project,JSON.parse(readFileSync(process.env.JOB || 'sample.json')).output,'railway.js')
let b = await rolldown({ input: 'railway.mjs', resolve:{alias:{'@project':resolve(project,'source')}}, external: ['three'] });
await b.write({ file: dest, format: 'es' });
writeFileSync(
  dest,
  readFileSync(dest, 'utf8').replaceAll('"/nature/', '"./nature/'),
);
