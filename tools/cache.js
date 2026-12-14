import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => (f.parentPath + '/' + f.name).replace(/^dist\//, './'))
const revision = createHash('sha256')
for (const f of files) revision.update(readFileSync('dist/' + f))
const name = 'cosmowr-' + revision.digest('hex').slice(0, 16)
writeFileSync(
  'dist/sw.js',
  `
const name=${JSON.stringify(name)}
self.addEventListener('install', e=>e.waitUntil(
 caches.open(name).then(c=>c.addAll(${JSON.stringify(files)}))
))
self.addEventListener('activate', e=>e.waitUntil(
 caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('cosmowr-')&&k!==name).map(k=>caches.delete(k))))
))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(name).then(async c=>(await c.match(e.request.mode==='navigate'?'./index.html':e.request))||fetch(e.request)))
})
`,
)
