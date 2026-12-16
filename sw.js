// Scope all cache names and paths to the GitHub Pages project, including on a shared host.
const version = '8'
const scope = new URL(self.registration.scope)
const prefix = 'target-v18:' + scope.pathname + ':'
const cacheName = prefix + version
const absolute = path => new URL(path, scope).href
const home = absolute('index.html')
const bundles = [
  'style.css', 'journal.css', 'local.css', 'cloud.css', 'heatmap.css', 'circle.css', 'holds.css', 'motion.css',
  'holds.js', 'motion.js', 'lessons.js', 'guide.js', 'diagrams.js', 'device.js', 'reconcile.js', 'cloud-config.js', 'cloud.js', 'heatmap.js', 'circle.js', 'journal.js', 'app.js'
]
const artwork = [
  'balance', 'chalk', 'cover', 'flow', 'foot', 'gym', 'hand', 'hip', 'intro',
  'kit', 'move', 'read', 'roof', 'shoes', 'start', 'warm'
]
const shell = [
  'index.html', 'manifest.webmanifest', 'assets/mark.svg',
  'assets/icon-192.png', 'assets/icon-512.png',
  ...bundles.map(name => name + '?v=' + version),
  ...artwork.map(name => 'assets/' + name + '.webp')
].map(absolute)
const resources = new Map(shell.map(url => [new URL(url).pathname, url]))

// Only this fixed, public list is ever written to Cache Storage.
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(shell.map(url => new Request(url, {cache:'reload', credentials:'omit'})))
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName)
    await Promise.all(old.map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

async function navigate(request) {
  const saved = await caches.match(home, {cacheName})
  if (!saved) return fetch(request)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 4500)
  try {
    const live = await fetch(request, {cache:'no-cache', signal:controller.signal})
    return live.ok ? live : saved
  } catch {
    return saved
  } finally {
    clearTimeout(timer)
  }
}

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return
  if (request.mode === 'navigate') {
    event.respondWith(navigate(request))
    return
  }
  const asset = resources.get(url.pathname)
  if (!asset || (url.search && url.search !== '?v=' + version)) return
  event.respondWith(caches.match(asset, {cacheName}).then(saved => saved || fetch(request)))
})
