/* Neardy service worker — PWA + incoming-call Web Push.
 *
 * CRITICAL: Never cache or intercept WebSocket upgrades, WebRTC signaling,
 * or realtime API traffic. Push is NOT an active WebRTC connection.
 */

const CACHE_NAME = "neardy-shell-v1";
const PRECACHE = ["/", "/icons/icon-192.png", "/icons/icon-512.png", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

function isRealtimeOrAuthRequest(url) {
  const path = url.pathname || "";
  // WebSocket / signaling
  if (path.includes("/ws") || path.includes("/v1/ws")) return true;
  // Call + ICE + presence + push control plane — always network
  if (path.includes("/calls") || path.includes("/webrtc") || path.includes("/presence")) return true;
  if (path.includes("/push/")) return true;
  // Auth tokens must not be served stale
  if (path.includes("/auth/")) return true;
  return false;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Never touch non-http(s) (e.g. chrome-extension) or WebSocket schemes.
  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (req.headers.get("Upgrade") === "websocket") return;

  if (isRealtimeOrAuthRequest(url)) {
    event.respondWith(fetch(req));
    return;
  }

  // Navigation: network-first so call deep-links and app state stay fresh.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match("/"))),
    );
    return;
  }

  // Static same-origin assets only: cache-first.
  if (url.origin === self.location.origin) {
    const dest = req.destination;
    if (dest === "style" || dest === "script" || dest === "image" || dest === "font" || dest === "manifest") {
      event.respondWith(
        caches.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
            return res;
          });
        }),
      );
    }
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  if (data.type !== "incoming_call") {
    event.waitUntil(
      self.registration.showNotification(data.title || "Neardy", {
        body: data.body || "Bạn có thông báo mới",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        data,
      }),
    );
    return;
  }

  const callTypeLabel = data.call_type === "video" ? "Video call" : "Cuộc gọi thoại";
  const title = "Cuộc gọi đến";
  const body = `${data.caller_name || "Ai đó"} đang gọi (${callTypeLabel})`;
  const deepLink = data.deep_link || `/?incoming_call=${data.call_id || ""}`;

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.call_id ? `neardy-call-${data.call_id}` : "neardy-incoming-call",
      renotify: true,
      requireInteraction: true,
      data: { ...data, url: deepLink },
      actions: [
        { action: "open", title: "Mở ứng dụng" },
        { action: "dismiss", title: "Bỏ qua" },
      ],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;

  const data = event.notification.data || {};
  const targetUrl = data.url || data.deep_link || "/";

  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client && typeof client.navigate === "function") {
            try {
              await client.navigate(targetUrl);
              return;
            } catch {
              // fall through to openWindow
            }
          }
          client.postMessage({ type: "neardy_incoming_call", payload: data });
          return;
        }
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "neardy_skip_waiting") {
    self.skipWaiting();
  }
});
