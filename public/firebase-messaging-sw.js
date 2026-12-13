importScripts("https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js");

let messagingReady;

async function getMessagingInstance() {
  if (!messagingReady) {
    messagingReady = fetch("/.netlify/functions/firebase-messaging-config", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Messaging configuration unavailable");
        const config = await response.json();
        firebase.initializeApp(config);
        return firebase.messaging();
      });
  }
  return messagingReady;
}

getMessagingInstance()
  .then((messaging) => {
    messaging.onBackgroundMessage((payload) => {
      const title = payload.notification?.title || "காவியம் வாசிப்பு";
      const options = {
        body: payload.notification?.body || "",
        icon: "/favicon.ico",
        data: payload.data || {},
        tag: payload.data?.notificationId || "kaviyam-notification",
      };
      self.registration.showNotification(title, options);
    });
  })
  .catch((error) => console.error("FCM background handler could not start:", error));

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin);
  if (target.origin === self.location.origin) {
    event.waitUntil(clients.openWindow(target.toString()));
  }
});
