import type { Language } from './data';
type Api = <T>(path: string, body?: unknown) => Promise<T>;
export function pushSupported() {
  return typeof window !== 'undefined' && window.isSecureContext && 'PushManager' in window &&
    'serviceWorker' in navigator && 'Notification' in window;
}
export async function enablePush(api: Api, _lang: Language) {
  if (!pushSupported() || await Notification.requestPermission() !== 'granted') return false;
  await navigator.serviceWorker.register('/refind-sw.js');
  const registration = await navigator.serviceWorker.ready;
  let sub = await registration.pushManager.getSubscription();
  if (!sub) {
    const { publicKey } = await api<{ publicKey: string }>('/push/key');
    const bytes = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  }
  await api('/push/subscribe', sub.toJSON());
  return true;
}
