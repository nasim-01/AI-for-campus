import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { OwnedItem, TrailVisit, ItemSignal } from './types';
export type Language = 'tr' | 'en';
export type Personal = {
  demoDate?: string;
  demoTimeZone?: string;
  items: OwnedItem[];
  trail: TrailVisit[];
  signals: ItemSignal[];
};
export const emptyDay: Personal = { items: [], trail: [], signals: [] };
export function defaultServer() {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/api\/?$|\/$/, '');
  if (Platform.OS === 'web' && typeof location !== 'undefined')
    return ['8081', '8082', '19006'].includes(location.port)
      ? location.protocol + '//' + location.hostname + ':4000'
      : location.origin;
  const host = Constants.expoConfig?.hostUri?.split(':')[0] || 'localhost';
  return 'http://' + host + ':4000';
}
export async function request<T>(
  base: string,
  user: string,
  lang: Language,
  path: string,
  body?: unknown,
): Promise<T> {
  const controller = new AbortController();
  const aiRequest =
    path === '/assist' || path === '/ai/analyze' || (path === '/claims' && body !== undefined);
  const timer = setTimeout(() => controller.abort(), aiRequest ? 100000 : 20000);
  try {
    const response = await fetch(base + '/api' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept-Language': lang, 'x-user-id': user },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(String(response.status));
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}
export function clock(value: string, lang: Language = 'tr') {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone: 'Europe/Istanbul',
      }).format(date);
}
function campusDate(value: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Europe/Istanbul',
  }).format(value);
}
export function trailDay(personal: Personal, lang: Language) {
  const today = new Date();
  const timestamp = personal.demoDate
    ? new Date(personal.demoDate + 'T12:00:00+03:00')
    : new Date(personal.trail[0]?.start || today.getTime());
  const day = Number.isFinite(timestamp.getTime()) ? timestamp : today;
  const date = new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'Europe/Istanbul',
  }).format(day);
  return { date, isToday: campusDate(day) === campusDate(today) };
}
const localized: Record<string, string> = {
  'Got off the bus': 'Otobüsten iniş',
  'Data Structures lecture': 'Veri Yapıları dersi',
  'Entered library': 'Kütüphaneye giriş',
  'Group study': 'Grup çalışması',
  Lunch: 'Öğle yemeği',
  Volleyball: 'Voleybol',
  'AirPods connected (music on the bus)': 'AirPods otobüste bağlandı',
  'Student ID swiped at the Engineering entrance': 'Öğrenci kartı girişte okutuldu',
  'Bottle visible in your lecture photo': 'Matara ders fotoğrafında görünüyor',
  'Student ID swiped at the library turnstile': 'Öğrenci kartı turnikede okutuldu',
  'AirPods last connected to phone (floor 2)': 'AirPods telefona son kez bağlandı (2. kat)',
  'Student ID used to pay for lunch': 'Öğrenci kartıyla yemek ödemesi',
  'You checked in your bottle at the sports hall': 'Matara spor salonunda kaydedildi',
  'White AirPods Pro case (2nd gen)': 'Beyaz AirPods Pro kutusu (2. nesil)',
  'PAÜ student ID card on a blue lanyard': 'Mavi askılı PAÜ öğrenci kartı',
  'Green Hydro Flask 32 oz': 'Yeşil Hydro Flask matara',
  'Dell USB-C 65W laptop charger': 'Dell USB-C 65W şarj cihazı',
};
export const translateSeed = (value: string | undefined | null, lang: Language) =>
  !value
    ? ''
    : lang === 'tr'
      ? (localized[value] ?? value)
      : (Object.keys(localized).find((k) => localized[k] === value) ?? value);
export const cats: Record<string, [string, string]> = {
  electronics: ['Elektronik', 'Electronics'],
  id_card: ['Kimlik', 'ID card'],
  keys: ['Anahtar', 'Keys'],
  bottle: ['Matara', 'Bottle'],
  bag: ['Çanta', 'Bag'],
  clothing: ['Giyim', 'Clothing'],
  wallet: ['Cüzdan', 'Wallet'],
  book: ['Kitap', 'Book'],
  stationery: ['Kırtasiye', 'Stationery'],
  other: ['Diğer', 'Other'],
};
export const catIcons: Record<string, any> = {
  electronics: 'headset-outline',
  id_card: 'card-outline',
  keys: 'key-outline',
  bottle: 'water-outline',
  bag: 'bag-handle-outline',
  clothing: 'shirt-outline',
  wallet: 'wallet-outline',
  book: 'book-outline',
  stationery: 'pencil-outline',
  other: 'cube-outline',
};
export const kindIcons: Record<string, any> = {
  bluetooth: 'bluetooth',
  card_swipe: 'card-outline',
  photo_checkin: 'camera-outline',
  manual: 'checkmark-circle-outline',
};
export const floorLabel = (n: number, l: Language) =>
  n === 0 ? (l === 'tr' ? 'Zemin kat' : 'Ground floor') : l === 'tr' ? n + '. kat' : 'Floor ' + n;
export const statusNames: Record<string, [string, string]> = {
  open: ['Açık', 'Open'],
  claim_pending: ['İncelemede', 'Under review'],
  pending_staff: ['Görevli inceliyor', 'Awaiting desk review'],
  returned: ['Teslim edildi', 'Returned'],
  rejected: ['Reddedildi', 'Rejected'],
  approved: ['Onaylandı', 'Approved'],
  matched: ['Eşleşti', 'Matched'],
  closed: ['Kapalı', 'Closed'],
  expired: ['Süresi doldu', 'Expired'],
  suggested: ['Önerildi', 'Suggested'],
  notified: ['Bildirildi', 'Notified'],
};
