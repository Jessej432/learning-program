const CACHE = "learning-program-v10"
const ROOT = "/learning-program/"

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

function sameOrigin(request) {
  try {
    return new URL(request.url).origin === self.location.origin
  } catch {
    return false
  }
}

async function remember(request, response) {
  try {
    if (!response || !response.ok || response.type !== "basic") return
    const cache = await caches.open(CACHE)
    await cache.put(request, response.clone())
  } catch {
    /* A cache failure must not blank the page. */
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  if (request.cache === "only-if-cached" && request.mode !== "same-origin") return
  if (!sameOrigin(request)) return

  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request.url, { credentials: "same-origin", redirect: "follow" })
          await remember(ROOT, fresh.clone())
          await remember(`${ROOT}index.html`, fresh.clone())
          return fresh
        } catch {
          return (
            (await caches.match(request)) ||
            (await caches.match(ROOT)) ||
            (await caches.match(`${ROOT}index.html`)) ||
            Response.error()
          )
        }
      })(),
    )
    return
  }

  const cacheable = ["script", "style", "font", "image", "manifest"].includes(request.destination)
  if (!cacheable) return

  event.respondWith(
    (async () => {
      try {
        const fresh = await fetch(request)
        await remember(request, fresh.clone())
        return fresh
      } catch {
        return (await caches.match(request)) || Response.error()
      }
    })(),
  )
})
