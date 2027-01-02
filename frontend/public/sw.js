/* Luckyahome Admin PWA Service Worker — Push Notifications only */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Luckyahome แจ้งเตือนใหม่",
    body: "มีรายการใหม่เข้ามา แตะเพื่อตรวจสอบ",
    url: "/admin352/orders",
    tag: "luckyahome-general",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
      };
    } catch {
      const text = event.data.text();
      if (text) {
        payload.body = text;
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/images/logo.png",
      badge: "/images/logo.png",
      tag: payload.tag || "luckyahome-general",
      renotify: true,
      vibrate: [200, 100, 200],
      data: {
        url: payload.url || "/admin352/orders",
      },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = event.notification?.data?.url || "/admin352/orders";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (
            client.url &&
            client.url.startsWith(self.location.origin) &&
            "focus" in client
          ) {
            if (typeof client.navigate === "function") {
              return client.navigate(targetUrl).then((navigated) => {
                if (navigated && "focus" in navigated) {
                  return navigated.focus();
                }
                return client.focus();
              });
            }
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});
