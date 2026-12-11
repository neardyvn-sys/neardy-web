/* Neardy service worker — PWA shell + Web Push.
 * Never cache WebSocket, auth, or private API responses.
 * Push is NOT an active call/media connection.
 */

const CACHE_NAME = "neardy-shell-v2";
const PRECACHE = [
  "/",
  "/offline.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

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
      const clients = await self.clients.matchAll({ type: "window" });
      for (const client of clients) {
        client.postMessage({ type: "neardy_sw_activated", cache: CACHE_NAME });
      }
    })(),
  );
});

function shouldBypassCache(url) {
  const path = url.pathname || "";
  if (path.includes("/ws") || path.includes("/v1/ws")) return true;
  if (path.startsWith("/v1/") || path.startsWith("/api/")) return true;
  if (path.includes("/auth/") || path.includes("/push/")) return true;
  if (path.includes("/calls") || path.includes("/webrtc") || path.includes("/presence")) return true;
  if (path.includes("/media/") || path.includes("/uploads")) return true;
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

  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (req.headers.get("Upgrade") === "websocket") return;

  if (shouldBypassCache(url)) {
    event.respondWith(fetch(req));
    return;
  }

  // Navigations: network-first, offline → offline shell (never serve stale private pages from API).
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Only cache successful same-origin HTML navigations for public shell reuse.
          if (res.ok && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/offline-nav-fallback", copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(async () => {
          const offline = await caches.match("/offline.html");
          if (offline) return offline;
          const home = await caches.match("/");
          return home || new Response("Offline", { status: 503, statusText: "Offline" });
        }),
    );
    return;
  }

  // Static same-origin assets: cache-first.
  if (url.origin === self.location.origin) {
    const dest = req.destination;
    if (dest === "style" || dest === "script" || dest === "image" || dest === "font" || dest === "manifest") {
      event.respondWith(
        caches.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
            }
            return res;
          });
        }),
      );
    }
  }
});

function notificationDeepLink(data) {
  if (data.url) return data.url;
  if (data.deep_link) return data.deep_link;
  switch (data.type) {
    case "incoming_call":
      return `/?incoming_call=${data.call_id || ""}`;
    case "new_message":
      return data.conversation_user_id ? `/messages/${data.conversation_user_id}` : "/messages";
    case "friend_request":
    case "connection_request":
      return "/contacts";
    case "missed_call":
      return data.peer_id ? `/messages/${data.peer_id}` : "/messages";
    default:
      return "/";
  }
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  const deepLink = notificationDeepLink(data);

  if (data.type === "incoming_call") {
    const callTypeLabel = data.call_type === "video" ? "Video call" : "Cuộc gọi thoại";
    event.waitUntil(
      self.registration.showNotification("Cuộc gọi đến", {
        body: `${data.caller_name || "Ai đó"} đang gọi (${callTypeLabel})`,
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
    return;
  }

  const title =
    data.title ||
    (data.type === "new_message"
      ? "Tin nhắn mới"
      : data.type === "friend_request" || data.type === "connection_request"
        ? "Lời mời kết nối"
        : data.type === "missed_call"
          ? "Cuộc gọi nhỡ"
          : "Neardy");

  const body =
    data.body ||
    (data.type === "new_message"
      ? `${data.sender_name || "Ai đó"} đã gửi tin nhắn`
      : data.type === "friend_request"
        ? `${data.sender_name || "Ai đó"} muốn kết nối với bạn`
        : data.type === "missed_call"
          ? `Bạn đã nhỡ cuộc gọi từ ${data.caller_name || "ai đó"}`
          : "Bạn có thông báo mới");

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || data.type || "neardy-generic",
      data: { ...data, url: deepLink },
      actions: [{ action: "open", title: "Mở" }],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;

  const data = event.notification.data || {};
  const targetUrl = notificationDeepLink(data);

  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client && typeof client.navigate === "function") {
            try {
              await client.navigate(targetUrl);
            } catch {
              client.postMessage({ type: "neardy_navigate", url: targetUrl, payload: data });
            }
          } else {
            client.postMessage({ type: "neardy_navigate", url: targetUrl, payload: data });
          }
          if (data.type === "incoming_call") {
            client.postMessage({ type: "neardy_incoming_call", payload: data });
          }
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
