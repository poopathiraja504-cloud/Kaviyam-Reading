import { useEffect, useState } from "react";
import { Bell, Check, X } from "lucide-react";
import {
  clearNotification,
  disablePushNotifications,
  enablePushNotifications,
  getPushNotificationsEnabled,
  listenForForegroundMessages,
  listenToNotifications,
  markNotificationRead,
  refreshPushTokenIfEnabled,
  type UserNotification,
} from "../services/notificationService";

interface NotificationCenterProps {
  uid: string;
}

export default function NotificationCenter({ uid }: NotificationCenterProps) {
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getPushNotificationsEnabled(uid)
      .then((enabled) => {
        if (active) setPushEnabled(enabled);
        if (enabled) return refreshPushTokenIfEnabled(uid);
      })
      .catch((error: unknown) => console.error("Could not load or refresh push settings:", error));
    return () => { active = false; };
  }, [uid]);

  useEffect(() => {
    try {
      return listenToNotifications(uid, setNotifications, (error) => {
        console.error("Could not load notifications:", error);
        setMessage("அறிவிப்புகளை ஏற்ற முடியவில்லை.");
      });
    } catch (error) {
      console.error("Could not start notification listener:", error);
      setMessage("அறிவிப்புகளை ஏற்ற முடியவில்லை.");
      return undefined;
    }
  }, [uid]);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let active = true;
    listenForForegroundMessages(() => undefined)
      .then((cleanup) => {
        if (active) unsubscribe = cleanup;
        else cleanup?.();
      })
      .catch((error: unknown) => console.error("Could not listen for notifications:", error));
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const unreadCount = notifications.filter((notification) => !notification.read).length;

  const runNotificationAction = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      console.error("Could not update notification:", error);
      setMessage("அறிவிப்பை மாற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.");
    }
  };

  const enablePush = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await enablePushNotifications(uid);
      setPushEnabled(true);
      setMessage("புதிய அறிவிப்புகள் இயக்கப்பட்டன.");
    } catch (error) {
      console.error("Could not enable push notifications:", error);
      setMessage(error instanceof Error ? error.message : "அறிவிப்புகளை இயக்க முடியவில்லை.");
    } finally {
      setBusy(false);
    }
  };

  const disablePush = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await disablePushNotifications(uid);
      setPushEnabled(false);
      setMessage("இந்தச் சாதனத்தில் push அறிவிப்புகள் நிறுத்தப்பட்டன.");
    } catch (error) {
      console.error("Could not disable push notifications:", error);
      setMessage(error instanceof Error ? error.message : "அறிவிப்புகளை நிறுத்த முடியவில்லை.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative rounded-full bg-stone-100 p-2 text-stone-700 hover:bg-stone-200"
        aria-label="அறிவிப்புகள்"
        aria-expanded={open}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7A1F2B] px-1 text-[9px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-1rem))] overflow-hidden rounded-2xl border border-stone-200 bg-white text-left shadow-xl">
          <header className="flex items-center justify-between border-b border-stone-100 p-4">
            <h2 className="font-serif font-bold text-[#3B0B12]">அறிவிப்புகள்</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="மூடு" className="rounded-lg p-1 hover:bg-stone-100">
              <X className="h-4 w-4" />
            </button>
          </header>
          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-5 text-center text-sm text-stone-500">புதிய அறிவிப்புகள் இல்லை.</p>
            ) : notifications.map((notification) => (
              <article key={notification.id} className={`border-b border-stone-100 p-3 ${notification.read ? "" : "bg-amber-50/60"}`}>
                <div className="flex items-start gap-2">
                  <a
                    href={notification.url || "#"}
                    onClick={() => { if (!notification.read) void runNotificationAction(() => markNotificationRead(notification.id)); }}
                    className="min-w-0 flex-1"
                  >
                    <h3 className="text-sm font-bold text-stone-800">{notification.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600">{notification.body}</p>
                  </a>
                  <div className="flex shrink-0 gap-1">
                    {!notification.read && (
                      <button type="button" title="படித்ததாகக் குறி" onClick={() => void runNotificationAction(() => markNotificationRead(notification.id))} className="rounded-md p-1 text-emerald-700 hover:bg-emerald-50">
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                    <button type="button" title="அகற்று" onClick={() => void runNotificationAction(() => clearNotification(notification.id))} className="rounded-md p-1 text-stone-400 hover:bg-red-50 hover:text-red-600">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {message && <p className="px-4 py-2 text-xs text-stone-600" role="status">{message}</p>}
          <footer className="border-t border-stone-100 p-3">
            <div className="space-y-2">
              <button type="button" disabled={busy} onClick={() => void enablePush()} className="w-full rounded-xl bg-[#3B0B12] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
                {busy ? "இயக்கப்படுகிறது..." : pushEnabled ? "அறிவிப்புகள் இயக்கப்பட்டுள்ளன" : "புதிய அறிவிப்புகளை இயக்கு"}
              </button>
              {pushEnabled && (
                <button type="button" disabled={busy} onClick={() => void disablePush()} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold text-stone-700 disabled:opacity-50">
                  இந்தச் சாதனத்தில் push அறிவிப்புகளை நிறுத்து
                </button>
              )}
            </div>
          </footer>
        </section>
      )}
    </div>
  );
}
