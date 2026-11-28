const pptxgen = require("pptxgenjs");
const sizeOf = require("image-size");

const IMG = "D:/code/ai-for-campus/.refind/";
const OUT = "D:/code/ai-for-campus/presentation/";

const C = {
  forest: "1F2D28", forest2: "2A3D35", paper: "F4F6F1", white: "FFFFFF",
  magenta: "B4236E", magentaSoft: "F6E3EC", muted: "5B6B64", line: "D9DED6",
  green: "2E7D4F", amber: "C98A00", blue: "2F6EA5", mint: "CFE3D6",
};
const HEAD = "Calibri", BODY = "Calibri";

const T = {
  tr: {
    file: "Refind-TR.pptx",
    s1: { tag: "AI for Campus · Pamukkale Üniversitesi", tagline: "Kampüste kaybolan, geri bulunur.", sub: "Fotoğraf çek · Yapay zekâ eşleştirsin · Danışma teslim etsin" },
    s2: { title: "Kampüste kaybolan eşya, çoğu zaman kaybolup gider",
      cards: [
        ["Nerede bıraktın?", "Kimlik, kulaklık, matara… Gün içinde 5 bina gezdin, hangisinde unuttun?"],
        ["Bulan ile sahibi buluşamıyor", "Güvenlikte bir çekmece, WhatsApp grubunda dakikada kaybolan bir mesaj."],
        ["Üniversitenin verisi yok", "Ne kayboluyor, nerede, ne kadar sürede bulunuyor? Kimse bilmiyor."],
      ],
      ask: "Bu dönem kampüste bir şey kaybeden?" },
    s3: { title: "Refind: tek fotoğraf, gerisini yapay zekâ halleder",
      steps: [["Bulan fotoğraflar", "YZ ilanı 2 saniyede yazar"], ["Arka planda eşleşme", "Sahibine eşleşme skoru ile bildirim"], ["Danışma onaylar", "Teslim kodu ile güvenli iade"]],
      tags: ["Gün içi izinden hafıza", "Gizli doğrulama detayı", "YZ önerir, personel karar verir"] },
    s4: { title: "Arka planda neler oluyor",
      rows: [
        ["Görüntü analizi", "Nesne, renk, malzeme, ayırt edici özellikler, görünen yazı (isimler maskelenir), gizli doğrulama detayı, güven skoru"],
        ["Eşleştirme motoru", "Her yeni ilan kuyruğa girer ve tüm açık kayıtlarla puanlanır; süre geçtikçe yeniden hesaplanır"],
        ["Refind asistanı", "Gün içi izini okuyup eşyanı en büyük olasılıkla nerede bıraktığını sıralar"],
        ["Kendi anahtarını getir (BYOK)", "OpenRouter → Groq → yerel kurallar: bir sağlayıcı düşerse sistem çalışmaya devam eder"],
      ],
      score: "Eşleşme skoru", parts: ["Görsel 50%", "Konum 20%", "Zaman 15%", "Özellik 15%"] },
    s5: { title: "Kimler için, neden",
      cols: [
        ["Öğrenciler", "Ücretsiz, kurulum gerektirmeyen web bağlantısı. 10 saniyede ilan, eşleşmede anında bildirim."],
        ["Kayıp eşya masası", "Dijital kayıt defteri, talep kuyruğu, teslim kodu. Kâğıt deftere ve telefon trafiğine son."],
        ["Üniversite yönetimi", "Isı haritası, kategori ve süre analizleri, YZ içgörüleri: nerede, ne zaman, ne kayboluyor."],
      ],
      biz: "Öğrencilere ücretsiz · Kampüs başına yıllık lisans · YZ maliyeti kurumun kendi anahtarında",
      next: "Sonraki adım: yurtlar, PAÜ Hastanesi, havalimanları, AVM'ler" },
    s6: { title: "Kaybolan, geri bulunur", points: ["Tek fotoğrafla ilan", "Arka planda açıklanabilir eşleştirme", "YZ + personel onaylı güvenli iade", "Kampüs için ilk kayıp eşya verisi"], cta: "Teşekkürler · Sorular?" },
    notes: {
      s1: "(10 sn) Merhaba, biz Refind. Pamukkale Üniversitesi Kınıklı kampüsü için yapay zekâ destekli kayıp eşya sistemi.",
      s2: "(30 sn) Salona sor: 'Bu dönem kampüste bir şey kaybeden el kaldırsın.' Elleri say. İki sorun var: nerede bıraktığını hatırlamıyorsun ve bulan kişi sana ulaşamıyor. Üçüncüsü: üniversitenin bu konuda hiç verisi yok. İstatistik uydurma; salondaki el sayısını kullan.",
      s3: "(25 sn) Refind ile bulan kişi sadece fotoğraf çeker. Yapay zekâ ilanı yazar, arka planda tüm kayıp bildirimleriyle eşleştirir, sahibine bildirim gider. Sahibi gizli bir detayı doğrular, danışma onaylar, teslim kodu ile alır. >> Burada demo videosuna geç.",
      s4: "(30 sn) Görüntü analizi sadece 'bu bir fincan' demiyor: renk, malzeme, özellikler, görünen yazılar, isimleri maskeliyor ve sahibinin bileceği gizli bir detay seçiyor. Eşleşme skoru dört sinyalden: görsel benzerlik, konum, zaman, özellikler. Kalibre bir olasılık değil, açıklanabilir bir skor. Sağlayıcılar BYOK: biri düşerse diğeri devralır, hepsi düşerse yerel kurallar çalışır.",
      s5: "(30 sn) Öğrenciye ücretsiz ve kurulum gerektirmez. Asıl müşteri üniversite: kayıp eşya masasına dijital kayıt ve talep kuyruğu, yönetime veri. Gelir: kampüs başına yıllık lisans; YZ maliyeti kurumun kendi anahtarında. Sonra yurtlar, hastane, havalimanı.",
      s6: "(15 sn) Refind: kaybolan, geri bulunur. Teşekkürler. Pano verileri 60 günlük örnek veridir; pilotta gerçek kayıtlarla dolar.",
    },
  },
  en: {
    file: "Refind-EN.pptx",
    s1: { tag: "AI for Campus · Pamukkale University", tagline: "Lost on campus. Found again.", sub: "Snap a photo · AI matches it · The desk hands it back" },
    s2: { title: "On campus, lost usually means gone for good",
      cards: [
        ["Where did you leave it?", "ID card, earbuds, bottle… five buildings today. Which one was it?"],
        ["Finders and owners never meet", "A drawer at the security desk, or a group-chat post that's buried in minutes."],
        ["The university has no data", "What gets lost, where, and how long it takes to come back. Nobody knows."],
      ],
      ask: "Who lost something on campus this semester?" },
    s3: { title: "Refind: one photo, and AI handles the rest",
      steps: [["The finder snaps a photo", "AI writes the listing in 2 seconds"], ["Matched in the background", "The owner is notified with a match score"], ["The desk approves", "Safe return with a pickup code"]],
      tags: ["Memory from your daily trail", "Secret verification detail", "AI suggests, staff decide"] },
    s4: { title: "What happens under the hood",
      rows: [
        ["Image analysis", "Object, colour, material, distinctive features, visible text (names masked), a secret verification detail, a confidence score"],
        ["Matching engine", "Every new post is queued and scored against all open reports, then re-scored as time passes"],
        ["Refind assistant", "Reads your daily trail and ranks where you most likely left the item"],
        ["Bring your own key", "OpenRouter → Groq → local rules: if one provider fails, the system keeps working"],
      ],
      score: "Match score", parts: ["Visual 50%", "Location 20%", "Time 15%", "Attributes 15%"] },
    s5: { title: "Who it's for, and why",
      cols: [
        ["Students", "Free, a web link with no install. Post in 10 seconds, get notified the moment it matches."],
        ["Lost & found desk", "A digital intake log, a claims queue and pickup codes. No more paper book or phone calls."],
        ["University leadership", "Heatmap, category and time-to-return analytics, AI insights: what, where and when."],
      ],
      biz: "Free for students · Yearly licence per campus · AI cost stays on the institution's own key",
      next: "Next: dorms, PAÜ Hospital, airports, shopping malls" },
    s6: { title: "Lost on campus. Found again.", points: ["One photo makes the listing", "Explainable matching in the background", "Safe return, verified by AI and staff", "The first lost-and-found data for campus"], cta: "Thank you · Questions?" },
    notes: {
      s1: "(10 s) Hi, we're Refind: AI-powered lost and found for Pamukkale University's Kınıklı campus.",
      s2: "(30 s) Ask the room: 'Hands up if you lost something on campus this semester.' Count them. There are two problems: you don't remember where you left it, and the finder can't reach you. Third: the university has no data at all. Don't invent statistics; use the show of hands.",
      s3: "(25 s) With Refind, the finder just takes a photo. AI writes the listing, matches it in the background against every lost report, and notifies the owner. The owner confirms a secret detail, the desk approves, and they collect it with a pickup code. >> Switch to the demo video here.",
      s4: "(30 s) The image analysis doesn't just say 'cup': it gives colour, material, features and visible text, masks names, and picks a secret detail only the owner would know. The match score combines four signals: visual similarity, location, time and attributes. It's an explainable score, not a calibrated probability. Providers are BYOK: if one fails another takes over, and if all fail, local rules keep working.",
      s5: "(30 s) Free for students, no install. The real customer is the university: a digital intake log and claims queue for the desk, and data for leadership. Revenue: a yearly licence per campus, with AI cost on the institution's own key. Then dorms, the hospital, airports.",
      s6: "(15 s) Refind: lost on campus, found again. Thank you. The dashboard uses 60 days of sample data; in a pilot it fills up from real desk intake.",
    },
  },
};

function shadow() { return { type: "outer", color: "000000", blur: 8, offset: 2, angle: 90, opacity: 0.18 }; }

// fit an image inside a box, keeping its aspect ratio, centred
function fit(slide, file, x, y, w, h, frame = true) {
  const d = sizeOf(IMG + file);
  const r = d.width / d.height;
  let iw = w, ih = w / r;
  if (ih > h) { ih = h; iw = h * r; }
  const ix = x + (w - iw) / 2, iy = y + (h - ih) / 2;
  if (frame) slide.addShape("rect", { x: ix - 0.06, y: iy - 0.06, w: iw + 0.12, h: ih + 0.12, fill: { color: C.white }, line: { color: C.line, width: 0.75 }, shadow: shadow() });
  slide.addImage({ path: IMG + file, x: ix, y: iy, w: iw, h: ih, altText: file.replace(/\.(png|jpg)$/, "") + " screenshot" });
  return { x: ix, y: iy, w: iw, h: ih };
}

// signature motif: hollow magenta "control circle", optionally numbered
function ring(slide, x, y, d, label, dark = false) {
  slide.addShape("ellipse", { x, y, w: d, h: d, fill: { color: dark ? C.forest : C.white }, line: { color: C.magenta, width: 3 } });
  if (label !== undefined) slide.addText(String(label), { x, y, w: d, h: d, align: "center", valign: "middle", fontFace: HEAD, fontSize: d > 0.6 ? 22 : 16, bold: true, color: dark ? C.white : C.magenta, margin: 0, isTextBox: true });
}

function logo(slide, x, y, size, onDark) {
  slide.addShape("ellipse", { x, y, w: size, h: size, fill: { type: "none" }, line: { color: C.magenta, width: Math.max(3, size * 6) } });
  slide.addShape("ellipse", { x: x + size * 0.36, y: y + size * 0.36, w: size * 0.28, h: size * 0.28, fill: { color: C.magenta }, line: { type: "none" } });
  slide.addText("Refind", { x: x + size + 0.2, y, w: 5, h: size, fontFace: HEAD, fontSize: size * 50, bold: true, color: onDark ? C.white : C.forest, valign: "middle", margin: 0, isTextBox: true });
}

function title(slide, text, onDark = false) {
  slide.addText(text, { x: 0.5, y: 0.35, w: 9, h: 0.75, fontFace: HEAD, fontSize: 28, bold: true, color: onDark ? C.white : C.forest, valign: "top", margin: 0, isTextBox: true, fit: "shrink" });
}

async function build(lang) {
  const L = T[lang];
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9"; // 10 x 5.625
  pres.title = "Refind"; pres.author = "Refind team"; pres.company = "Refind";
  pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };

  // 1 — Intro (dark)
  let s = pres.addSlide(); s.background = { color: C.forest };
  logo(s, 0.6, 1.35, 0.75, true);
  s.addText(L.s1.tagline, { x: 0.6, y: 2.35, w: 5.2, h: 1.0, fontFace: HEAD, fontSize: 30, bold: true, color: C.white, margin: 0, valign: "top", isTextBox: true });
  s.addText(L.s1.sub, { x: 0.6, y: 3.45, w: 5.2, h: 0.5, fontFace: BODY, fontSize: 14, color: C.mint, margin: 0, isTextBox: true });
  s.addText(L.s1.tag, { x: 0.6, y: 4.75, w: 5.2, h: 0.35, fontFace: BODY, fontSize: 11, color: "A9B8B0", margin: 0, isTextBox: true });
  fit(s, "phone-trail.png", 6.3, 0.35, 3.2, 4.95);
  s.addNotes(L.notes.s1);

  // 2 — Problem (light, 3 numbered cards + ask-the-room callout)
  s = pres.addSlide(); s.background = { color: C.paper };
  title(s, L.s2.title);
  L.s2.cards.forEach(([h, b], i) => {
    const x = 0.5 + i * 3.05;
    s.addShape("roundRect", { x, y: 1.45, w: 2.85, h: 2.45, rectRadius: 0.12, fill: { color: C.white }, line: { color: C.line, width: 0.75 }, shadow: shadow() });
    ring(s, x + 0.25, 1.7, 0.6, i + 1);
    s.addText(h, { x: x + 0.25, y: 2.45, w: 2.4, h: 0.6, fontFace: HEAD, fontSize: 16, bold: true, color: C.forest, margin: 0, valign: "top", isTextBox: true });
    s.addText(b, { x: x + 0.25, y: 3.05, w: 2.4, h: 0.8, fontFace: BODY, fontSize: 12, color: C.muted, margin: 0, valign: "top", isTextBox: true });
  });
  s.addShape("roundRect", { x: 0.5, y: 4.2, w: 9.0, h: 0.85, rectRadius: 0.12, fill: { color: C.magentaSoft }, line: { type: "none" } });
  s.addText("✋", { x: 0.7, y: 4.25, w: 0.7, h: 0.75, fontSize: 26, align: "center", valign: "middle", margin: 0, isTextBox: true });
  s.addText(L.s2.ask, { x: 1.5, y: 4.25, w: 7.8, h: 0.75, fontFace: HEAD, fontSize: 20, bold: true, italic: true, color: C.magenta, valign: "middle", margin: 0, isTextBox: true });
  s.addNotes(L.notes.s2);

  // 3 — Solution (3-step flow with real screenshots)
  s = pres.addSlide(); s.background = { color: C.white };
  title(s, L.s3.title);
  const shots = ["vision-review.png", "pending.png", "approved.png"];
  L.s3.steps.forEach(([h, b], i) => {
    const x = 0.5 + i * 3.05;
    fit(s, shots[i], x, 1.3, 2.85, 1.85);
    ring(s, x - 0.05, 3.35, 0.5, i + 1);
    s.addText(h, { x: x + 0.6, y: 3.33, w: 2.25, h: 0.3, fontFace: HEAD, fontSize: 14, bold: true, color: C.forest, margin: 0, isTextBox: true });
    s.addText(b, { x: x + 0.6, y: 3.63, w: 2.25, h: 0.45, fontFace: BODY, fontSize: 11, color: C.muted, margin: 0, valign: "top", isTextBox: true });
    if (i < 2) s.addText("→", { x: x + 2.82, y: 2.0, w: 0.25, h: 0.4, fontSize: 18, bold: true, color: C.magenta, align: "center", margin: 0, isTextBox: true });
  });
  L.s3.tags.forEach((t, i) => {
    const x = 0.5 + i * 3.05;
    s.addShape("roundRect", { x, y: 4.5, w: 2.85, h: 0.5, rectRadius: 0.25, fill: { color: C.forest }, line: { type: "none" } });
    s.addText(t, { x, y: 4.5, w: 2.85, h: 0.5, fontFace: BODY, fontSize: 12, bold: true, color: C.white, align: "center", valign: "middle", margin: 0, isTextBox: true });
  });
  s.addNotes(L.notes.s3);

  // 4 — Tech & AI (screenshot left, 4 rows right, score bar bottom)
  s = pres.addSlide(); s.background = { color: C.paper };
  title(s, L.s4.title);
  fit(s, "vision-review.png", 0.5, 1.3, 3.9, 2.9);
  L.s4.rows.forEach(([h, b], i) => {
    const y = 1.25 + i * 0.78;
    ring(s, 4.75, y + 0.05, 0.42, i + 1);
    s.addText(h, { x: 5.35, y, w: 4.15, h: 0.28, fontFace: HEAD, fontSize: 13, bold: true, color: C.forest, margin: 0, isTextBox: true });
    s.addText(b, { x: 5.35, y: y + 0.28, w: 4.15, h: 0.46, fontFace: BODY, fontSize: 10.5, color: C.muted, margin: 0, valign: "top", isTextBox: true });
  });
  s.addText(L.s4.score, { x: 0.5, y: 4.48, w: 1.6, h: 0.5, fontFace: HEAD, fontSize: 14, bold: true, color: C.forest, valign: "middle", margin: 0, isTextBox: true });
  const segs = [[0.5, C.magenta], [0.2, C.forest], [0.15, C.green], [0.15, C.amber]];
  let bx = 2.1; const bw = 7.4;
  segs.forEach(([p, col], i) => {
    s.addShape("rect", { x: bx, y: 4.48, w: bw * p, h: 0.5, fill: { color: col }, line: { color: C.white, width: 1.5 } });
    s.addText(L.s4.parts[i], { x: bx, y: 4.48, w: bw * p, h: 0.5, fontFace: BODY, fontSize: 11, bold: true, color: C.white, align: "center", valign: "middle", margin: 0, isTextBox: true });
    bx += bw * p;
  });
  s.addNotes(L.notes.s4);

  // 5 — Who / why / market (dashboard screenshot right, 3 audiences left)
  s = pres.addSlide(); s.background = { color: C.white };
  title(s, L.s5.title);
  L.s5.cols.forEach(([h, b], i) => {
    const y = 1.25 + i * 0.95;
    ring(s, 0.5, y + 0.05, 0.5, i + 1);
    s.addText(h, { x: 1.2, y, w: 3.5, h: 0.3, fontFace: HEAD, fontSize: 15, bold: true, color: C.forest, margin: 0, isTextBox: true });
    s.addText(b, { x: 1.2, y: y + 0.3, w: 3.5, h: 0.6, fontFace: BODY, fontSize: 11, color: C.muted, margin: 0, valign: "top", isTextBox: true });
  });
  fit(s, "institution-final.png", 4.95, 1.25, 4.55, 2.8);
  s.addShape("roundRect", { x: 0.5, y: 4.25, w: 9.0, h: 0.85, rectRadius: 0.12, fill: { color: C.forest }, line: { type: "none" } });
  s.addText([
    { text: L.s5.biz, options: { bold: true, color: C.white, fontSize: 13, breakLine: true } },
    { text: L.s5.next, options: { color: C.mint, fontSize: 11 } },
  ], { x: 0.75, y: 4.25, w: 8.6, h: 0.85, fontFace: BODY, valign: "middle", margin: 0, isTextBox: true });
  s.addNotes(L.notes.s5);

  // 6 — Conclusion (dark)
  s = pres.addSlide(); s.background = { color: C.forest };
  logo(s, 0.6, 0.6, 0.55, true);
  s.addText(L.s6.title, { x: 0.6, y: 1.5, w: 8.8, h: 0.9, fontFace: HEAD, fontSize: 36, bold: true, color: C.white, margin: 0, isTextBox: true });
  L.s6.points.forEach((p, i) => {
    const x = 0.6 + (i % 2) * 4.4, y = 2.65 + Math.floor(i / 2) * 0.75;
    ring(s, x, y, 0.45, "✓", true);
    s.addText(p, { x: x + 0.6, y, w: 3.7, h: 0.45, fontFace: BODY, fontSize: 15, color: C.white, valign: "middle", margin: 0, isTextBox: true });
  });
  s.addText(L.s6.cta, { x: 0.6, y: 4.55, w: 8.8, h: 0.5, fontFace: HEAD, fontSize: 20, bold: true, color: C.magentaSoft, margin: 0, isTextBox: true });
  s.addNotes(L.notes.s6);

  await pres.writeFile({ fileName: OUT + L.file });
  console.log("wrote", L.file);
}

(async () => { await build("tr"); await build("en"); })();
