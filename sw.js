// Only this release's public static files. Never store user images, projects or arbitrary URLs.
const scope = self.registration.scope
const prefix = 'lumascape:shell:' + scope + ':'
const current = prefix + '0.3.0-92c0c11de7cd3e8b'
// Sites canonicalizes /index.html to /. Fetch the canonical URL directly.
// Keep the original index.html integrity value and reject any redirects.
const entries = new Map([["assets/webpDec-727ad4c86a2a1ecc.wasm","sha256-cnrUyGoqHsweNULwE9TKOMxNTCPYjF8gDYZgWEgi2SE="],["assets/webpEnc-651270249e1aa382.wasm","sha256-ZRJwJJ4ao4I68libFJABQOHJUP2OjMrrtFsvCZc8I8Q="],["assets/lcms-dbcbee3fb3a49459.wasm","sha256-28vuP7OklFmmC7aynWqyX+fCGbDMDCuVecDMePc5Dd0="],["assets/icc-2a92d4bae450b76d.icc","sha256-KpLUuuRQt22LCqQhk9+XTXX2Jzjs6/dPAcXnWxKpV5Y="],["assets/demo-2e36f53b302fbe85.jpg","sha256-Ljb1OzAvvoW1H2M16BlI6GSVGlmXEgGsmbSU/Dx+ZgI="],["assets/app-00b07304e30bff0a.js","sha256-ALBzBOML/wq59BMdvx385eNFMaSuxjVkYDlIMO4ZRG4="],["assets/engine-87a9bede2fca9909.js","sha256-h6m+3i/KmQnsDDZ4mpioAeieAYJn7hlt4XNB3epQ//0="],["manifest.webmanifest","sha256-7/a2G4amrLxe7wclJr/tFR6+uFYVUdEhf34QgOkBltI="],["icons/apple-touch-icon.png","sha256-+jE44PzNtq1ZW1eCDHIR9IiVM+tWWWzu9Ye2WLXlgCU="],["icons/icon-192.png","sha256-UzMX4FWhEqwzKqTNShXQzvTk2otZ7mdMUXDUL8ju6Qo="],["icons/icon-512.png","sha256-xuu6Rh0aAahUoDzbylnrbCXuitUMTujlAQZcNVY2Trk="],["icons/maskable-512.png","sha256-eI9NAb1LsBn15/hzlbHB94F72xgKLh82hrBDKZ/PhgM="],["index.html","sha256-xq8KnT2GGAOyn8e22aEJELV8f7U+3WlURPbGW24oHv0="]].map(([path, integrity]) => [path === 'index.html' ? scope : new URL(path, scope).href, integrity]))
const home = new URL('index.html', scope).href

// HTML hosts may append their runtime at head/body boundaries. Keep the
// complete same-origin response, including its headers and host additions.
// Verify both application-owned blocks against this build's static digest.
async function getShell() {
  const response = await fetch(scope, { cache: 'reload', credentials: 'omit', redirect: 'error' })
  if (!response.ok || response.url !== scope || !/^text\/html\b/i.test(response.headers.get('content-type') || ''))
    throw Error('Invalid document response')
  const text = await response.clone().text()
  const matches = async value => {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
    return 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(digest))) === entries.get(scope)
  }
  if (await matches(text)) return response
  if (!self.location.hostname.endsWith('.chatgpt.site') && self.location.hostname !== '127.0.0.1')
    throw Error('Unexpected editor version')
  const head = text.match(/<meta charset="UTF-8">[\s\S]*?<\/style>/)
  const body = text.match(/<svg aria-hidden="true" width="0" height="0"[^>]*>[\s\S]*?<script src="\.\/assets\/app-[a-f0-9]{16}\.js" integrity="sha256-[A-Za-z0-9+/=]+"><\/script>/)
  const original = head && body && head.index < body.index &&
    '<!doctype html>\n<html lang="zh-Hant-TW"><head>' + head[0] + '</head>\n<body>\n' + body[0] + '\n</body></html>\n'
  if (!original || !(await matches(original))) throw Error('Unexpected editor version')
  return response
}
self.addEventListener('install', (event) => {
  // A failed or partial download leaves the previous worker in control.
  // Avoid skipWaiting so a fresh build cannot interrupt a project in another tab.
  event.waitUntil(
    (async () => {
      const cache = await caches.open(current)
      const requests = [...entries].filter(([url]) => url !== scope).map(
        ([url, integrity]) =>
          new Request(url, { cache: 'reload', credentials: 'omit', integrity, redirect: 'error' }),
      )
      try {
        const shell = await getShell()
        await cache.addAll(requests)
        await cache.put(scope, shell)
      } catch (error) {
        await caches.delete(current)
        const message = error.message === 'Unexpected editor version' ? 'version'
          : error.message === 'Invalid document response' ? 'document' : 'assets'
        for (const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})) {
          if (client.url.startsWith(scope)) client.postMessage({type:'lumascape-cache-failure', message})
        }
        throw error
      }
    })(),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const obsolete = (await caches.keys()).filter((key) => key.startsWith(prefix) && key !== current)
      await Promise.all(obsolete.map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const r = event.request
  if (r.method !== 'GET' || !r.url.startsWith(scope)) return
  const url = new URL(r.url)
  if (r.mode === 'navigate') url.search = ''
  const key = url.href === home ? scope : url.href
  if (!entries.has(key)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(current)
      const hit = await cache.match(key)
      if (hit) return hit
      const response = key === scope ? await getShell()
        : await fetch(key, { cache: 'reload', credentials: 'omit', integrity: entries.get(key) })
      if (response.ok) await cache.put(key, response.clone())
      return response
    })(),
  )
})
