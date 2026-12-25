/* ==========================================================================
   DailyFlow Service Worker (Network-First + Offline Fallback)
   - Có mạng: luôn tải bản mới nhất từ server rồi cập nhật cache ngầm
     (không cần đổi tên cache mỗi lần cập nhật code, không bị kẹt giao diện cũ).
   - Mất mạng: tự động lấy từ cache để app vẫn mở và chạy bình thường.
   ========================================================================== */
const CACHE_NAME = "dailyflow-shell-v5-netfirst";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./firebase-config.js",
  "./manifest.json",
  "./icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Không can thiệp vào API Firebase / Firestore
  if (
    url.hostname.includes("firestore.googleapis.com") ||
    url.hostname.includes("firebase") ||
    url.hostname.includes("googleapis.com")
  ) {
    return;
  }

  // Chỉ cache tài nguyên cùng origin (giao diện DailyFlow)
  if (url.origin !== self.location.origin) return;

  // Network-First: luôn ưu tiên tải bản mới nhất khi có mạng, lỗi mạng mới dùng cache
  event.respondWith(
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
