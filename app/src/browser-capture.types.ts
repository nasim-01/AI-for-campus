export interface BrowserPhoto {
  imageBase64: string
  mediaType: 'image/jpeg'
  preview: string
  metadata: {
    lat: number | null
    lng: number | null
    accuracyM: number | null
    altitudeM: number | null
    altitudeAccuracyM: number | null
    headingDeg: number | null
    capturedAt: string
    source: 'device_gps' | 'exif' | 'manual'
  }
}
export interface BrowserCaptureProps {
  galleryOnly?: boolean
  lang: 'tr' | 'en'
  onCapture: (photo: BrowserPhoto) => void
  onError?: (message: string) => void
}
