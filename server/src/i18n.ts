import type { Category } from './types'
export type Lang = 'tr' | 'en'
export type Bilingual = { tr: string; en: string }
export const bi = (tr: string, en: string): Bilingual => ({ tr, en })
export const categoryNames: Record<Category, [string, string]> = {
  electronics: ['elektronik eşya', 'electronics'],
  id_card: ['kimlik kartı', 'ID cards'],
  keys: ['anahtar', 'keys'],
  bottle: ['matara', 'bottles'],
  bag: ['çanta', 'bags'],
  clothing: ['giysi', 'clothing'],
  wallet: ['cüzdan', 'wallets'],
  book: ['kitap', 'books'],
  stationery: ['kırtasiye ürünü', 'stationery items'],
  other: ['diğer eşya', 'other items'],
}
const pairs = `
Main Gate|Ana Giriş
Security · Lost & Found|Güvenlik · Kayıp Eşya
Library desk|Kütüphane danışması
Library study hall|Kütüphane çalışma salonu
Engineering|Mühendislik Fakültesi
Civil & Geo Eng|İnşaat ve Jeoloji
Dining hall|Merkezi Yemekhane
Rectorate|Rektörlük
Sports hall|Spor salonu
Congress Center|Kongre Merkezi
Economics (İİBF)|İİBF
Technology Faculty|Teknoloji Fakültesi
Medical Faculty|Tıp Fakültesi
White AirPods Pro case (2nd gen)|Beyaz AirPods Pro kutusu (2. nesil)
PAÜ student ID card on a blue lanyard|Mavi askılı PAÜ öğrenci kartı
Green Hydro Flask 32 oz|Yeşil Hydro Flask matara (32 oz)
Dell USB-C 65W laptop charger|Dell USB-C 65 W dizüstü şarj cihazı
White AirPods (3rd gen) case|Beyaz AirPods kutusu (3. nesil)
Black Samsung Galaxy Buds|Siyah Samsung Galaxy Buds
Navy blue insulated tumbler|Lacivert termos bardak
Keys on a red carabiner|Kırmızı karabinalı anahtarlar
Lenovo laptop charger (round pin)|Lenovo dizüstü şarj cihazı (yuvarlak uçlu)
'Introduction to Algorithms' textbook|Introduction to Algorithms ders kitabı
Glasses in a black hard case|Siyah sert kutuda gözlük
Grey hoodie with 'PAÜ' print|PAÜ baskılı gri kapüşonlu
Black folding umbrella|Siyah katlanır şemsiye
Grey North Face backpack|Gri North Face sırt çantası
SanDisk 64GB USB drive|SanDisk 64 GB USB bellek
wireless earbuds|kablosuz kulaklık
student ID|öğrenci kartı
insulated bottle|termos
laptop charger|dizüstü şarj cihazı
tumbler|termos bardak
key ring|anahtarlık
textbook|ders kitabı
glasses|gözlük
hoodie|kapüşonlu
umbrella|şemsiye
backpack|sırt çantası
flash drive|USB bellek
white|beyaz
blue|mavi
navy blue|lacivert
green|yeşil
black|siyah
red|kırmızı
silver|gümüş
grey|gri
brown|kahverengi
pink|pembe
yellow|sarı
purple|mor
orange|turuncu
transparent|şeffaf
plastic|plastik
steel|çelik
small scratch near the hinge|menteşe yanında küçük çizik
no protective cover|koruyucu kılıf yok
USB-C port|USB-C bağlantı noktası
blue 'Pamukkale Üniversitesi' lanyard|mavi Pamukkale Üniversitesi askısı
clear plastic holder|şeffaf plastik kartlık
mountain sticker on the side|yanında dağ çıkartması
dent near the bottom|tabana yakın ezik
cable tied with a red velcro strap|kırmızı cırt bantla bağlı kablo
dent on the lid|kapakta ezik
only the left earbud inside|içinde yalnızca sol kulaklık
Lightning port|Lightning bağlantı noktası
black oval case|siyah oval kutu
scuffed corner|aşınmış köşe
handle|kulp
straw lid|pipetli kapak
no stickers|çıkartma yok
red carabiner|kırmızı karabina
3 keys|3 anahtar
small Pamukkale travertine keychain|küçük Pamukkale travertenleri anahtarlığı
round barrel connector|yuvarlak uç
3rd edition|3. baskı
lots of yellow highlighting|sarı kalemle işaretlenmiş sayfalar
hard clamshell case|sert kapaklı kutu
thin metal frames|ince metal çerçeve
size M|M beden
'PAÜ' print on the front|önünde PAÜ baskısı
folding|katlanabilir
wooden handle|ahşap sap
laptop sleeve|dizüstü bölmesi
small volleyball keychain|küçük voleybol topu anahtarlığı
red and black|kırmızı ve siyah
on a small ring|küçük halkaya takılı
White Apple AirPods Pro 2 charging case with both earbuds, small scratch near the hinge.|İki kulaklığı da içinde olan beyaz AirPods Pro 2 şarj kutusu. Menteşe yanında küçük bir çizik var.
Pamukkale University student ID in a clear holder on a blue university lanyard.|Şeffaf kartlıkta, mavi üniversite askılı Pamukkale Üniversitesi öğrenci kartı.
Green 32 oz Hydro Flask with a mountain sticker and a small dent.|Dağ çıkartması ve küçük bir eziği olan yeşil Hydro Flask matara.
Black Dell 65W USB-C laptop charger, cable tied with a red velcro strap.|Kablosu kırmızı cırt bantla bağlı siyah Dell 65 W USB-C şarj cihazı.
Student ID in a clear holder on a blue PAÜ lanyard, left on a dining hall table.|Yemekhane masasında bulunan, şeffaf kartlıkta ve mavi PAÜ askılı öğrenci kartı.
White AirPods 3rd generation case with one earbud, dent on the lid.|Kapağında ezik olan, içinde bir kulaklık bulunan beyaz 3. nesil AirPods kutusu.
Black Samsung Galaxy Buds in an oval case, found on the bleachers.|Tribünde bulunan oval kutulu siyah Samsung Galaxy Buds.
Navy blue Stanley-style tumbler with a handle and straw lid.|Kulplu ve pipet kapaklı, Stanley tipi lacivert termos bardak.
Three keys on a red carabiner with a small keychain.|Küçük bir anahtarlıkla kırmızı karabinaya takılı üç anahtar.
Black Lenovo 90W laptop charger with a round barrel connector.|Yuvarlak uçlu siyah Lenovo 90 W dizüstü şarj cihazı.
Introduction to Algorithms, 3rd edition, heavily highlighted.|Birçok sayfası işaretlenmiş Introduction to Algorithms, 3. baskı.
Prescription glasses with thin metal frames in a black hard case.|Siyah sert kutuda, ince metal çerçeveli numaralı gözlük.
Grey size M hoodie with a PAÜ print.|PAÜ baskılı, M beden gri kapüşonlu.
Black folding umbrella with a wooden handle.|Ahşap saplı siyah katlanır şemsiye.
Grey North Face backpack with a small volleyball keychain.|Küçük voleybol topu anahtarlığı olan gri North Face sırt çantası.
Red and black SanDisk 64GB flash drive on a small ring.|Küçük bir halkaya takılı kırmızı ve siyah SanDisk 64 GB bellek.
A tiny blue star drawn in marker inside the lid|Kapağın iç tarafında kalemle çizilmiş küçük mavi yıldız
Is there any marking inside the lid?|Kapağın içinde bir işaret var mı?
A small cat sticker on the back of the card|Kartın arkasında küçük bir kedi çıkartması
Is there anything on the back of the card?|Kartın arkasında ne var?
Initials 'E.Y.' scratched under the base|Tabanın altına kazınmış E.Y. harfleri
Is anything written under the base?|Tabanın altında ne yazıyor?
A label reading 'Elif' on the brick|Adaptörün üzerinde Elif yazan etiket
Is there a label on the charger?|Şarj cihazındaki etikette ne yazıyor?
The name 'DANI' written inside the lid|Kapağın içinde DANI yazıyor
Is anything written inside the lid?|Kapağın içinde ne yazıyor?
A tiny crack in the right earbud|Sağ kulaklıkta küçük bir çatlak
Is there any damage on the earbuds?|Kulaklıklarda bir hasar var mı?
A hair tie wrapped around the handle|Kulpa sarılmış bir saç lastiği
Is anything attached to the handle?|Kulpa ne takılmış?
One key has a green rubber cap|Anahtarlardan birinde yeşil kauçuk başlık
Do any of the keys have a cap or cover?|Anahtarlarda bir başlık veya kılıf var mı?
Electrical tape wrapped near the plug|Fişin yanında sarılı elektrik bandı
Is the cable repaired anywhere?|Kablonun bir yerinde onarım var mı?
A name written on the inside cover|İç kapağında yazılı bir isim
Is there a name in the book?|Kitabın neresinde bir isim yazıyor?
A cleaning cloth with a cat print inside|Kutuda kedi desenli temizleme bezi
What else is inside the case?|Kutuda başka ne var?
A bus card in the front pocket|Ön cebinde otobüs kartı
Was anything in the pockets?|Ceplerinde ne vardı?
One broken spoke|Kırık bir tel
Is the umbrella damaged anywhere?|Şemsiyenin neresinde hasar var?
A blue notebook labelled 'Physics II' inside|İçinde Physics II yazan mavi defter
What's inside the backpack?|Sırt çantasının içinde ne var?
Folder named 'tez_final_v7'|tez_final_v7 adlı klasör
Name a folder on the drive.|Bellekteki bir klasörün adını yazın.
Needed for the dining hall, library turnstile and exams|Yemekhane, kütüphane turnikesi ve sınavlar için gerekli
Student IDs are needed for meals and exams|Öğrenci kartları yemek ve sınavlar için gerekli
Keys usually mean a locked-out student|Anahtarları kaybeden öğrenci dışarıda kalabilir
Kayıp Eşya desk, Security office|Güvenlik Amirliği, Kayıp Eşya
Kayıp Eşya desk|Kayıp Eşya birimi
Library front desk (danışma)|Kütüphane danışması
With the cashier|Kasiyerde
Got off the bus|Otobüsten indin
Data Structures lecture|Veri Yapıları dersi
Entered library|Kütüphaneye girdin
Group study|Grup çalışması
Lunch|Öğle yemeği
Volleyball|Voleybol
AirPods connected (music on the bus)|AirPods bağlandı (otobüste müzik)
Student ID swiped at the Engineering entrance|Mühendislik girişinde kartını okuttun
Bottle visible in your lecture photo|Ders fotoğrafında mataran görünüyor
Student ID swiped at the library turnstile|Kütüphane turnikesinde kartını okuttun
AirPods last connected to phone (floor 2)|AirPods telefona en son burada bağlandı (2. kat)
Student ID used to pay for lunch|Öğle yemeğinde öğrenci kartını kullandın
You checked in your bottle at the sports hall|Mataranı spor salonunda kaydettin
Black USB-C charger|Siyah USB-C şarj cihazı
Wireless earbuds case|Kablosuz kulaklık kutusu
Power bank|Taşınabilir şarj cihazı
Phone with cracked screen|Ekranı çatlak telefon
Laptop charger|Dizüstü şarj cihazı
Wired headphones|Kablolu kulaklık
Smartwatch|Akıllı saat
Student ID card|Öğrenci kartı
Student ID on lanyard|Askılı öğrenci kartı
Bus card (Denizli Kart)|Denizli Kart
Turkish ID card|TC kimlik kartı
Key ring with 3 keys|Üç anahtarlı anahtarlık
Single dorm key|Yurt anahtarı
Car key with fob|Kumandalı araba anahtarı
Keys on lanyard|Askılı anahtarlar
Steel water bottle|Çelik matara
Plastic water bottle|Plastik matara
Thermos (termos)|Termos
Glass bottle with sleeve|Kılıflı cam şişe
Black backpack|Siyah sırt çantası
Tote bag|Bez çanta
Laptop sleeve|Dizüstü kılıfı
Gym bag|Spor çantası
Black jacket|Siyah mont
Grey hoodie|Gri kapüşonlu
Scarf|Atkı
Gloves|Eldiven
Cap|Şapka
Black leather wallet|Siyah deri cüzdan
Card holder|Kartlık
Brown wallet|Kahverengi cüzdan
Calculus textbook|Analiz ders kitabı
Notebook with notes|Ders notları defteri
Novel|Roman
Lab manual|Laboratuvar kılavuzu
Scientific calculator|Bilimsel hesap makinesi
Pencil case|Kalem kutusu
USB flash drive|USB bellek
Ruler set|Cetvel seti
Umbrella|Şemsiye
Glasses case|Gözlük kutusu
Sunglasses|Güneş gözlüğü
Prayer beads (tespih)|Tespih
`
  .trim()
  .split('\n')
  .map((line) => line.split('|') as [string, string])
const tr = new Map(pairs)
const en = new Map(pairs.map(([a, b]) => [b, a]))
export function translate(value: string, lang: Lang) {
  return (lang === 'tr' ? tr : en).get(value) ?? value
}
export function trText(lang: Lang, turkish: string, english: string) {
  return lang === 'tr' ? turkish : english
}
export function localized<T>(value: T, lang: Lang): T {
  if (typeof value === 'string') return translate(value, lang) as T
  if (Array.isArray(value)) return value.map((v) => localized(v, lang)) as T
  if (value && typeof value === 'object') {
    const output: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      // Wire enums, opaque IDs, and scoring keywords must survive a locale change.
      output[k] = [
        'category',
        'status',
        'condition',
        'estimatedValue',
        'urgency',
        'role',
        'source',
        'kind',
        'custody',
        'keywords',
        'id',
        'provider',
        'decision',
        'verdict',
      ].includes(k)
        ? v
        : localized(v, lang)
    }
    return output as T
  }
  return value
}
