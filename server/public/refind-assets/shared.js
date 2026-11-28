const params = new URLSearchParams(location.search)
function setting(name, fallback) {
  try {
    return localStorage.getItem(name) || fallback
  } catch {
    return fallback
  }
}
const lang =
  (params.get('lang') || setting('refind-language', 'tr')) === 'en'
    ? 'en'
    : 'tr'
const t = (tr, en) => (lang === 'tr' ? tr : en)
const locale = t('tr-TR', 'en-GB')
document.documentElement.lang = lang
const $ = (id) => document.getElementById(id)
const escapeHTML = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ],
  )
const fmt = (value) =>
  value == null
    ? '—'
    : new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)
const time = (timestamp) =>
  timestamp
    ? new Date(timestamp).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Istanbul',
      })
    : '—'
const day = (timestamp) =>
  new Date(timestamp).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'Europe/Istanbul',
  })
function switchLang(next) {
  try {
    localStorage.setItem('refind-language', next)
  } catch {}
  const url = new URL(location.href)
  url.searchParams.set('lang', next)
  location.assign(url)
}
function languageButtons() {
  return (
    '<div class="languages" aria-label="' +
    t('Dil', 'Language') +
    '">' +
    ['tr', 'en']
      .map(
        (l) =>
          '<button lang="' +
          l +
          '" aria-pressed="' +
          (lang === l) +
          '" onclick="switchLang(\'' +
          l +
          '\')">' +
          l.toUpperCase() +
          '</button>',
      )
      .join('') +
    '</div>'
  )
}
const categories = {
  electronics: ['Elektronik', 'Electronics'],
  id_card: ['Kimlik kartı', 'ID cards'],
  keys: ['Anahtar', 'Keys'],
  bottle: ['Matara', 'Bottles'],
  bag: ['Çanta', 'Bags'],
  clothing: ['Giysi', 'Clothing'],
  wallet: ['Cüzdan', 'Wallets'],
  book: ['Kitap', 'Books'],
  stationery: ['Kırtasiye', 'Stationery'],
  other: ['Diğer', 'Other'],
}
const category = (key) =>
  categories[key] ? t(...categories[key]) : String(key ?? '')
const trPlaces = {
  'main-gate': 'Ana giriş',
  security: 'Güvenlik',
  library: 'Kütüphane bankosu',
  'library-study': 'Çalışma salonu',
  eng: 'Mühendislik',
  'eng-civil': 'İnşaat ve Jeoloji',
  yemekhane: 'Yemekhane',
  rektorluk: 'Rektörlük',
  sports: 'Spor salonu',
  congress: 'Kongre merkezi',
  iibf: 'İİBF',
  teknoloji: 'Teknoloji',
  tip: 'Tıp fakültesi',
}
const placeName = (p) =>
  p ? t(trPlaces[p.id] || p.name, p.short || p.name) : '—'
const layerNames = {
  heat: ['Yoğunluk', 'Heat'],
  lost: ['Kayıp', 'Lost'],
  found: ['Bulunan', 'Found'],
  held: ['Danışmalar', 'Desks'],
  trail: ['Rotam', 'My trail'],
  retrace: ['Geri izleme', 'Retrace'],
}
const layerName = (k) => t(...layerNames[k])
const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  box: 'm3 7 9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10',
  map: 'm3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2z M9 3v15 M15 6v15',
  list: 'M8 5h13 M8 12h13 M8 19h13 M3 5h.1 M3 12h.1 M3 19h.1',
  chart: 'M4 3v17h17 M8 16v-5 M13 16V7 M18 16v-9',
  cpu: 'M6 6h12v12H6z M10 3v3 M14 3v3 M10 18v3 M14 18v3 M3 10h3 M3 14h3 M18 10h3 M18 14h3',
  campus: 'M3 9 12 4l9 5-9 5z M7 12v5q5 4 10 0v-5 M21 9v7',
  calendar: 'M4 5h16v15H4z M8 3v4 M16 3v4 M4 10h16',
  check: 'm4 12 5 5L20 6',
  inbox: 'm3 14 3-9h12l3 9v5H3z M3 14h5l2 2h4l2-2h5',
  arrow: 'M5 12h14 m-6-6 6 6-6 6',
  external: 'M14 4h6v6 m-1-5-9 9 M10 6H5v13h13v-5',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  radar: 'M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l7-8',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 7v5l3 2',
  spark: 'm12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z',
  shield: 'M12 3 20 6v6q-1 5-8 9-7-4-8-9V6z m-4 9 3 3 5-6',
  return: 'M5 7v6h6 M5 13l5-5a6 6 0 1 1 5 10',
  layers: 'm3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21a8 8 0 0 1 16 0',
  refresh: 'M20 4v6h-6 M4 20v-6h6 M19 9A8 8 0 0 0 5 7 M5 15a8 8 0 0 0 14 2',
  trend: 'M3 17l6-6 4 3 8-9 M15 5h6v6',
  compass: 'm15 5-3 9-5 4 3-9z',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  down: 'm6 9 6 6 6-6',
  open: 'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  target:
    'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0z M12 1v5 M12 18v5 M1 12h5 M18 12h5',
}
function icon(k, size = 19) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    (paths[k] || paths.box) +
    '"/></svg>'
  )
}
const brand =
  '<span class="brandmark" aria-hidden="true"><svg viewBox="0 0 34 34" fill="none"><circle cx="16" cy="17" r="10.5" stroke="currentColor" stroke-width="3.5"/><circle cx="16" cy="17" r="3.3" fill="currentColor"/><path d="m19 15 9-10" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg></span><b>Refind</b>'
async function api(path, user, body) {
  const res = await fetch('/api' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'Accept-Language': lang,
      'x-user-id': user,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  })
  if (!res.ok)
    throw Error((await res.json().catch(() => ({}))).error || res.statusText)
  return res.json()
}
