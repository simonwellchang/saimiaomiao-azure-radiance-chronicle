/* 賽喵喵之蒼輝戰記 — Service Worker（PWA 安裝用）
   只快取核心檔案（首頁、manifest、安裝圖示），遊戲素材（圖片、音樂）
   一律走網路，不塞進快取，避免第一次載入變慢、快取膨脹。
   策略：network-first——有網路永遠拿最新版，離線才用快取的核心檔案。 */
const CACHE_NAME = "azure-radiance-pwa-v1";
const SCOPE = self.registration.scope;
const CORE_PATHS = [
  "",
  "index.html",
  "manifest.json",
  "assets/favicon-192.png",
  "assets/favicon-512.png",
];
const CORE_URLS = CORE_PATHS.map((p) => new URL(p, SCOPE).toString());

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      /* 逐一加入，單一檔案失敗不讓整個安裝失敗 */
      Promise.allSettled(CORE_URLS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* 字型、統計等外部資源不攔截 */

  event.respondWith(
    fetch(req)
      .then((res) => {
        /* 只更新核心檔案的快取副本，遊戲素材不進快取 */
        if (res.ok && CORE_URLS.indexOf(url.toString()) !== -1) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => {
          if (hit) return hit;
          if (req.mode === "navigate") {
            return caches.match(new URL("index.html", SCOPE).toString());
          }
          return Response.error();
        })
      )
  );
});
