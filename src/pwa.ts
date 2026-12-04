// pwa.ts
// Makes the site installable ("Add to Home Screen") and available offline.
// Everything is added from here, so index.html does not need to change.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<(available: boolean) => void>();
const notify = () => listeners.forEach((l) => l(deferred !== null));

export function setupPwa() {
  const base = import.meta.env.BASE_URL;

  const add = (tag: string, attrs: Record<string, string>) => {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  };
  add("link", { rel: "manifest", href: `${base}manifest.webmanifest` });
  add("link", { rel: "apple-touch-icon", href: `${base}icons/apple-touch-icon.png` });
  add("meta", { name: "theme-color", content: "#cfe9ee" });
  add("meta", { name: "apple-mobile-web-app-capable", content: "yes" });
  add("meta", { name: "apple-mobile-web-app-title", content: "Photobooth" });

  // the browser offers installing: keep the event so our own button can use it
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });

  // the service worker only runs in the real build (it would get in the way of `npm run dev`)
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(`${base}sw.js`).catch(() => {
        /* offline support is a bonus: the site works without it */
      });
    });
  }
}

/** subscribe to "can the app be installed right now?" (returns an unsubscribe function) */
export function onInstallAvailable(cb: (available: boolean) => void) {
  listeners.add(cb);
  cb(deferred !== null);
  return () => {
    listeners.delete(cb);
  };
}

/** opens the browser's install dialog */
export async function promptInstall() {
  if (!deferred) return;
  const ev = deferred;
  deferred = null;
  notify();
  await ev.prompt();
  await ev.userChoice.catch(() => {});
}
