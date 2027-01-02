import { apiRequest } from "./apiClient";

const SERVICE_WORKER_PATH = "/sw.js";

export function isWebPushSupported() {
  if (typeof window === "undefined") return false;
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIosNonStandalone() {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isIos) return false;

  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true;
  return !isStandalone;
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getServiceWorkerRegistration() {
  await navigator.serviceWorker.register(SERVICE_WORKER_PATH, { scope: "/" });
  return navigator.serviceWorker.ready;
}

export async function fetchAdminPushStatus() {
  const data = await apiRequest("/api/admin352/push/status", {
    method: "GET",
    credentials: "include",
  });

  return {
    configured: Boolean(data.configured),
    publicKey: data.publicKey || null,
    deviceCount: Number(data.deviceCount) || 0,
  };
}

export async function getCurrentDevicePushState() {
  const supported = isWebPushSupported();
  const iosNeedsInstall = isIosNonStandalone();
  const serverStatus = await fetchAdminPushStatus();

  if (!supported) {
    return {
      ...serverStatus,
      supported: false,
      iosNeedsInstall,
      permission: "unsupported",
      isSubscribed: false,
      endpoint: null,
    };
  }

  const permission = Notification.permission;
  let existingSubscription = null;

  try {
    const existingReg = await navigator.serviceWorker.getRegistration("/");
    if (existingReg) {
      existingSubscription = await existingReg.pushManager.getSubscription();
    }
  } catch {
    existingSubscription = null;
  }

  return {
    ...serverStatus,
    supported: true,
    iosNeedsInstall,
    permission,
    isSubscribed: Boolean(existingSubscription && permission === "granted"),
    endpoint: existingSubscription?.endpoint || null,
  };
}

export async function enableDevicePushNotifications(publicKey) {
  if (!isWebPushSupported()) {
    throw new Error("เบราว์เซอร์นี้ยังไม่รองรับการแจ้งเตือนแบบ Web Push");
  }
  if (!publicKey) {
    throw new Error("เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า VAPID Public Key");
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }

  if (permission !== "granted") {
    throw new Error(
      "เบราว์เซอร์ยังไม่ได้รับอนุญาตให้แจ้งเตือน กรุณากดอนุญาต (Allow) การแจ้งเตือนของเว็บไซต์นี้"
    );
  }

  const registration = await getServiceWorkerRegistration();
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const serialized = subscription.toJSON();
  const data = await apiRequest("/api/admin352/push/subscribe", {
    method: "POST",
    credentials: "include",
    body: JSON.stringify({
      subscription: {
        endpoint: serialized.endpoint,
        keys: {
          p256dh: serialized.keys?.p256dh || "",
          auth: serialized.keys?.auth || "",
        },
      },
    }),
  });

  return {
    subscribed: true,
    deviceCount: Number(data.deviceCount) || 1,
    endpoint: serialized.endpoint,
  };
}

export async function disableDevicePushNotifications() {
  let endpoint = null;

  if (isWebPushSupported()) {
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager?.getSubscription();
    if (subscription) {
      endpoint = subscription.endpoint;
      await subscription.unsubscribe();
    }
  }

  if (endpoint) {
    const data = await apiRequest("/api/admin352/push/unsubscribe", {
      method: "DELETE",
      credentials: "include",
      body: JSON.stringify({ endpoint }),
    });
    return {
      subscribed: false,
      deviceCount: Number(data.deviceCount) || 0,
    };
  }

  const status = await fetchAdminPushStatus();
  return {
    subscribed: false,
    deviceCount: status.deviceCount,
  };
}

export async function sendTestPushNotification() {
  const data = await apiRequest("/api/admin352/push/test", {
    method: "POST",
    credentials: "include",
  });
  return data.result || { sent: 0, failed: 0, removed: 0 };
}
