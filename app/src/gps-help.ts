export function gpsHelp(lang: 'tr' | 'en', code?: number) {
  const tr = lang === 'tr';
  if (typeof window !== 'undefined' && window.isSecureContext === false)
    return tr
      ? 'Telefon tarayıcısı bu HTTP adresinde konum isteyemez. GPS için Expo Go veya güvenilir bir HTTPS bağlantısı kullan. Kampüs yerini elle de seçebilirsin.'
      : 'Your phone browser cannot request GPS on this HTTP address. Use Expo Go or a trusted HTTPS connection for GPS, or select the campus place manually.';
  if (code === 1) return tr ? 'Konum erişimi kapalı. Tarayıcı veya uygulama ayarlarında konuma izin verip yeniden dene.' : 'Location access is blocked. Allow location in browser or app settings and try again.';
  return tr ? 'Konum alınamadı. Cihaz konumunu açıp yeniden dene veya yeri elle seç.' : 'Could not get a location. Turn on device location and retry, or select the place manually.';
}
