import { normalize } from './data'
import { localized, trText, type Lang } from './i18n'
import type { ItemAnalysis } from './types'

const colors = [
  'navy blue',
  'white',
  'black',
  'grey',
  'blue',
  'red',
  'silver',
  'green',
  'brown',
  'pink',
  'yellow',
  'purple',
  'orange',
  'transparent',
]
export function primaryColor(text: string) {
  const s = normalize(text)
  const matches = colors.flatMap((c) =>
    [c, localized(c, 'tr')].map((alias) => ({
      c,
      at: s.search(new RegExp('\\b' + normalize(alias) + '\\b')),
    })),
  )
  return matches.filter((m) => m.at >= 0).sort((a, b) => a.at - b.at)[0]?.c ?? ''
}

// Keep the object in the title separate from its marks, material and accessories.
// A cup-shaped sticker describing a pencil case does not make the case a coffee cup.
const nouns: Record<string, string> = {
  cup: 'cup mug demitasse fincan kupa',
  plate: 'plate saucer tabak tabag',
  vase: 'vase vazo',
  umbrella: 'umbrella semsiye',
  glasses: 'glasses eyeglasses sunglasses gozluk',
  bottle: 'bottle canteen flask matara matar termos sise',
  earbuds: 'airpods airpod earbuds earbud buds kulaklik kulaklig',
  charger: 'charger adaptor adapter sarj',
  phone: 'phone smartphone telefon',
  key: 'key keys anahtar',
  bag: 'backpack handbag cantasi canta',
  wallet: 'wallet cuzdan',
  book: 'book textbook kitap kitab',
  pen: 'pencil pen kalem',
  notebook: 'notebook defter',
  calculator: 'calculator hesapmakinesi',
  jacket: 'jacket mont ceket',
  hoodie: 'hoodie kapusonlu',
  watch: 'watch smartwatch saat',
  camera: 'camera kamera fotografmakinesi',
  cable: 'cable kablo',
  keyboard: 'keyboard klavye',
  mouse: 'mouse fare',
  flashdrive: 'flashdrive flashdisk bellek',
}
const materials: Record<string, string> = {
  porcelain: 'porcelain porselen',
  ceramic: 'ceramic seramik',
  metal: 'metal steel stainless celik aluminium aluminum aluminyum',
  plastic: 'plastic plastik',
  glass: 'glass cam',
  leather: 'leather deri',
  wood: 'wood wooden ahsap tahta',
  rubber: 'rubber kaucuk lastik',
  fabric: 'cloth fabric kumas pamuk cotton',
}
const traits: Record<string, string> = {
  saucer: 'plate saucer tabak tabag',
  sticker: 'sticker decal cikartma etiket',
  strap: 'strap lanyard aski kordon',
  star: 'star yildiz',
  scratch: 'scratch scratched cizik cizig',
  dent: 'dent dented ezik ezig',
  crack: 'crack cracked catlak catlag',
  loop: 'loop halka',
  straw: 'straw pipet',
  handle: 'handle kulp kulb',
  engraving: 'engraved engraving kazima',
  flower: 'flower floral cicek ciceg',
  case: 'cover case kilif',
}
function glossary(entries: Record<string, string>) {
  return new Map(
    Object.entries(entries).flatMap(([key, words]) => words.split(' ').map((w) => [w, key] as const)),
  )
}
const objects = glossary(nouns),
  media = glossary(materials),
  marks = glossary(traits)
const suffixes = [
  'larimi',
  'lerimi',
  'larim',
  'lerim',
  'sinda',
  'sinde',
  'iyla',
  'uyla',
  'larla',
  'lerle',
  'imdan',
  'umdan',
  'imda',
  'umda',
  'imin',
  'umun',
  'imi',
  'umu',
  'ini',
  'unu',
  'yla',
  'yle',
  'lar',
  'ler',
  'dan',
  'den',
  'nin',
  'nun',
  'si',
  'su',
  'im',
  'um',
  'in',
  'un',
  'da',
  'de',
  'yi',
  'yu',
  'li',
  'lu',
  'i',
  'u',
  'm',
  's',
]
function lookup(word: string, table: Map<string, string>) {
  const direct = table.get(word)
  if (direct) return direct
  // Strip only a recognized suffix from a known dictionary stem (fincan-ım-ı, tabağ-ı).
  for (const suffix of suffixes)
    if (word.endsWith(suffix)) {
      const base = table.get(word.slice(0, -suffix.length))
      if (base) return base
    }
  return undefined
}
const words = (text: string) =>
  normalize(text)
    .split(/[^a-z\d]+/)
    .filter(Boolean)
const stop = new Set(
  words(
    'a an of in with the and is on my at i lost found by left last item object other small large little classroom class campus faculty engineering hall building yesterday today found belonging category normal good medium red white green blue pink yellow purple gray grey black brown silver turuncu kahverengi kirmizi beyaz mavi sari yesil siyah gumus bir ve ile bu su kucuk buyuk var icin esya kaybettim unuttum buldum sinif sinifta sinifimda muhendislik fakultesindeki bugun dun yaninda ustunde uzerinde',
  ),
)
function evidence(a: ItemAnalysis) {
  const primary = words(a.subcategory === a.category ? '' : a.subcategory).concat(words(a.title))
  const main = primary.map((w) => lookup(w, objects)).find(Boolean)
  const fields = [
    a.title,
    a.subcategory === a.category ? '' : a.subcategory,
    a.publicDescription,
    a.color,
    a.secondaryColor,
    a.material,
    a.brand,
    a.model,
    ...a.features,
    ...a.keywords,
  ]
  const tokens = fields.flatMap((field) => (field ? words(localized(field, 'en')).concat(words(field)) : []))
  const material = new Set<string>(),
    detail = new Set<string>(),
    lexical = new Set<string>()
  for (const w of tokens) {
    const m = lookup(w, media),
      t = lookup(w, marks),
      n = lookup(w, objects)
    if (m) material.add(m)
    if (t && t !== main) detail.add(t)
    if (stop.has(w) || w.length < 2) continue
    lexical.add(n ?? m ?? t ?? w)
  }
  return { main, material, detail, lexical }
}
function overlap(a: Set<string>, b: Set<string>) {
  return [...a].filter((w) => b.has(w)).length
}

export function offlineComparison(a: ItemAnalysis, b: ItemAnalysis, lang: Lang) {
  const left = evidence(a),
    right = evidence(b)
  if (left.main && right.main && left.main !== right.main)
    return {
      visual: 0,
      reason: trText(
        lang,
        'Tarifler farklı eşya türlerine ait.',
        'The descriptions identify different objects.',
      ),
    }
  const sameObject = !!left.main && left.main === right.main
  const sharedMaterial = overlap(left.material, right.material) > 0
  const sharedTraits = overlap(left.detail, right.detail)
  const shared = overlap(left.lexical, right.lexical)
  let score = Math.round((100 * shared) / Math.max(1, new Set([...left.lexical, ...right.lexical]).size))
  if (sameObject) {
    // Each boost requires independent evidence. Color/time/building alone never identify an unknown object.
    score = Math.max(score, 40 + (sharedMaterial ? 16 : 0) + Math.min(30, sharedTraits * 20))
  }
  const sameTitle = normalize(localized(a.title, 'en')) === normalize(localized(b.title, 'en'))
  if (sameTitle && (sameObject || a.category !== 'other' || shared > 0)) score = 100
  if (a.model && b.model && normalize(a.model) === normalize(b.model)) score = Math.max(90, score)
  const ac = primaryColor(a.color),
    bc = primaryColor(b.color)
  const sameColor = !!ac && !!bc && (ac === bc || (ac.includes('blue') && bc.includes('blue')))
  if (sameColor && a.category === b.category && a.category !== 'other') {
    const sameSub =
      a.subcategory !== a.category &&
      normalize(localized(a.subcategory, 'en')) === normalize(localized(b.subcategory, 'en'))
    if (!['electronics', 'stationery'].includes(a.category) || sameSub || sameObject)
      score = Math.max(55, score)
  }
  if (ac && bc && !sameColor) {
    // Different colors reduce the score. Retain a plausible match only if both a material
    // and a separate feature independently support the same concrete object type.
    score = sameObject && sharedMaterial && sharedTraits ? Math.min(68, score - 13) : Math.min(29, score)
  }
  const modelConflict =
    (a.brand && b.brand && normalize(a.brand) !== normalize(b.brand)) ||
    (a.model && b.model && normalize(a.model) !== normalize(b.model))
  if (modelConflict) score = Math.min(29, score)
  let reason = trText(
    lang,
    'Açıklamalardaki ortak özellikler karşılaştırıldı.',
    'Compared the attributes in the descriptions.',
  )
  if (sameObject && sharedMaterial && sharedTraits) {
    reason = trText(
      lang,
      'Eşya türü, malzeme ve ek bir özellik örtüşüyor.',
      'The object type, material and a separate feature agree.',
    )
    if (ac && bc && !sameColor)
      reason += ' ' + trText(lang, 'Bildirilen ana renkler farklı.', 'The reported primary colors differ.')
  } else if (sameTitle) reason = trText(lang, 'Eşya başlıkları örtüşüyor.', 'The item titles agree.')
  else if (sameObject && sameColor)
    reason = trText(lang, 'Eşya türü ve rengi örtüşüyor.', 'The object type and color agree.')
  if (modelConflict)
    reason = trText(lang, 'Marka veya model bilgileri farklı.', 'Brand or model information differs.')
  return { visual: Math.max(0, Math.min(100, score)), reason }
}
export function ruleVisual(a: ItemAnalysis, b: ItemAnalysis) {
  return offlineComparison(a, b, 'tr').visual
}
