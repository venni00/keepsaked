// Never persist authenticated responses. A failed save must remain a failed save.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (
    e.request.mode !== "navigate" ||
    new URL(e.request.url).origin !== self.location.origin
  )
    return;
  e.respondWith(
    fetch(e.request).catch(
      () =>
        new Response(
          `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>keepsaked offline</title><body style="background:#101213;color:#eee;padding:12vh 8vw;font:16px monospace"><h1 style="color:#87eeb3">&gt;_ keepsaked</h1><p>Offline. Reconnect to open your collection.</p><button style="font:inherit;padding:10px" onclick="location.reload()">Try again</button></body>`,
          {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        ),
    ),
  );
});
