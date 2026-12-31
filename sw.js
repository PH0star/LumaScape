// Only this release's public static files. Never store user images, projects or arbitrary URLs.
const scope = self.registration.scope
const prefix = 'lumascape:shell:' + scope + ':'
const current = prefix + '0.2.0-755e1395cb82757f'
const entries = new Map([["assets/webpDec-727ad4c86a2a1ecc.wasm","sha256-cnrUyGoqHsweNULwE9TKOMxNTCPYjF8gDYZgWEgi2SE="],["assets/webpEnc-651270249e1aa382.wasm","sha256-ZRJwJJ4ao4I68libFJABQOHJUP2OjMrrtFsvCZc8I8Q="],["assets/lcms-dbcbee3fb3a49459.wasm","sha256-28vuP7OklFmmC7aynWqyX+fCGbDMDCuVecDMePc5Dd0="],["assets/icc-2a92d4bae450b76d.icc","sha256-KpLUuuRQt22LCqQhk9+XTXX2Jzjs6/dPAcXnWxKpV5Y="],["assets/demo-2e36f53b302fbe85.jpg","sha256-Ljb1OzAvvoW1H2M16BlI6GSVGlmXEgGsmbSU/Dx+ZgI="],["assets/app-fd45b856fd422d72.js","sha256-/UW4Vv1CLXLw0UROwbu/DE8nu2SP7B7NRlMKLgiK3g0="],["assets/engine-521816d44168d4ab.js","sha256-UhgW1EFo1KuCIcxaaL/hld5y2Gj/I5uXngkarvpSq0k="],["manifest.webmanifest","sha256-7/a2G4amrLxe7wclJr/tFR6+uFYVUdEhf34QgOkBltI="],["icons/apple-touch-icon.png","sha256-+jE44PzNtq1ZW1eCDHIR9IiVM+tWWWzu9Ye2WLXlgCU="],["icons/icon-192.png","sha256-UzMX4FWhEqwzKqTNShXQzvTk2otZ7mdMUXDUL8ju6Qo="],["icons/icon-512.png","sha256-xuu6Rh0aAahUoDzbylnrbCXuitUMTujlAQZcNVY2Trk="],["icons/maskable-512.png","sha256-eI9NAb1LsBn15/hzlbHB94F72xgKLh82hrBDKZ/PhgM="],["index.html","sha256-wOJx15ddtqnqtrO51jPVXuD56noHxnKZzoEvNDpXpCc="]].map(([path, integrity]) => [new URL(path, scope).href, integrity]))
const home = new URL('index.html', scope).href
self.addEventListener('install', (event) => {
  // A failed or partial download leaves the previous worker in control.
  // Avoid skipWaiting so a fresh build cannot interrupt a project in another tab.
  event.waitUntil(
    (async () => {
      const cache = await caches.open(current)
      const requests = [...entries].map(
        ([url, integrity]) =>
          new Request(url, { cache: 'reload', credentials: 'omit', integrity, redirect: 'error' }),
      )
      await cache.addAll(requests)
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
  const key = url.href === scope ? home : url.href
  if (!entries.has(key)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(current)
      const hit = await cache.match(key)
      if (hit) return hit
      const response = await fetch(key, { cache: 'reload', credentials: 'omit', integrity: entries.get(key) })
      if (response.ok) await cache.put(key, response.clone())
      return response
    })(),
  )
})
