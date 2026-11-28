import React, { useEffect, useRef, useState } from 'react'
import { gpsHelp } from './gps-help'
import { parse } from 'exifr'
import type { BrowserCaptureProps, BrowserPhoto } from './browser-capture.types'

type Metadata = BrowserPhoto['metadata']
const copy = {
  tr: {
    camera: 'Kamerayı aç',
    pick: 'Fotoğraf seç',
    snap: 'Fotoğrafı çek',
    cancel: 'Kapat',
    locating: 'Fotoğraf hazırlanıyor…',
    opening: 'Kamera açılıyor…',
    gps: 'Çekim sırasında cihaz konumunu ekle',
    unavailable:
      'Kameraya erişilemedi. Kamera iznini kontrol edebilir veya bir fotoğraf seçebilirsin.',
    invalid: 'Bu fotoğraf açılamadı. JPEG, PNG veya WebP biçiminde bir fotoğraf seç.',
    large: 'Daha küçük bir fotoğraf seç (en fazla 25 MB).',
    video: 'Canlı kamera görüntüsü',
  },
  en: {
    camera: 'Open camera',
    pick: 'Choose photo',
    snap: 'Take photo',
    cancel: 'Close',
    locating: 'Preparing photo…',
    opening: 'Opening camera…',
    gps: 'Include device location when capturing',
    unavailable: 'Camera unavailable. Check camera permission or choose a photo.',
    invalid: 'This photo could not be opened. Choose a JPEG, PNG, or WebP image.',
    large: 'Choose a smaller photo (up to 25 MB).',
    video: 'Live camera preview',
  },
}
function emptyMetadata(): Metadata {
  return {
    lat: null,
    lng: null,
    accuracyM: null,
    altitudeM: null,
    altitudeAccuracyM: null,
    headingDeg: null,
    capturedAt: new Date().toISOString(),
    source: 'manual',
  }
}
async function fileMetadata(file: File): Promise<Metadata> {
  const metadata = emptyMetadata()
  try {
    const tags = await parse(file, { gps: true, exif: true, tiff: true })
    if (!tags) return metadata
    if (tags.DateTimeOriginal instanceof Date && Number.isFinite(tags.DateTimeOriginal.getTime()))
      metadata.capturedAt = tags.DateTimeOriginal.toISOString()
    if (Number.isFinite(tags.latitude) && Number.isFinite(tags.longitude)) {
      Object.assign(metadata, {
        source: 'exif',
        lat: tags.latitude,
        lng: tags.longitude,
        altitudeM: Number.isFinite(tags.GPSAltitude)
          ? (tags.GPSAltitudeRef === 1 ? -1 : 1) * tags.GPSAltitude
          : null,
        accuracyM: Number.isFinite(tags.GPSHPositioningError) ? tags.GPSHPositioningError : null,
        headingDeg: Number.isFinite(tags.GPSImgDirection) ? tags.GPSImgDirection : null,
      })
    }
  } catch {
    /* A valid photo may have no readable EXIF data. */
  }
  return metadata
}
function deviceMetadata(): Promise<Metadata> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(({ coords: c, timestamp }) => resolve({
      ...emptyMetadata(), source: 'device_gps', lat: c.latitude, lng: c.longitude,
      accuracyM: c.accuracy, altitudeM: c.altitude, altitudeAccuracyM: c.altitudeAccuracy,
      headingDeg: c.heading, capturedAt: new Date(timestamp).toISOString(),
    }), reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
  })
}
function picture(source: CanvasImageSource, width: number, height: number) {
  if (!width || !height) throw new Error('empty_frame')
  const scale = Math.min(1, 1400 / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas_unavailable')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}
function photo(preview: string, metadata: Metadata): BrowserPhoto {
  return {
    preview,
    imageBase64: preview.substring(preview.indexOf(',') + 1),
    mediaType: 'image/jpeg',
    metadata,
  }
}
const primary: React.CSSProperties = {
  background: '#20382b',
  border: '1px solid #20382b',
  color: 'white',
  borderRadius: 12,
  padding: '13px 18px',
  font: 'inherit',
  fontWeight: 700,
  cursor: 'pointer',
  minHeight: 46,
}
const secondary: React.CSSProperties = {
  ...primary,
  background: '#fffef9',
  color: '#21372b',
  borderColor: '#c9cbbf',
}

export default function BrowserCapture({ lang, onCapture, onError, galleryOnly=false }: BrowserCaptureProps) {
  const t = copy[lang]
  const input = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const tracks = useRef<MediaStream | null>(null)
  const mounted = useRef(false)
  const [active, setActive] = useState(false)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [gps, setGps] = useState<Metadata | null>(null)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState('')
  function stop() {
    tracks.current?.getTracks().forEach((track) => track.stop())
    tracks.current = null
  }
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      stop()
    }
  }, [])
  function fail(message: string) {
    if (mounted.current) {
      setError(message)
      onError?.(message)
    }
  }
  async function requestLocation() {
    setError('')
    if (gps) { setGps(null); return }
    if (!window.isSecureContext || !navigator.geolocation) { setError(gpsHelp(lang)); return }
    setLocating(true)
    try {
      const point = await deviceMetadata()
      if (mounted.current) setGps(point)
    } catch (e) {
      if (mounted.current) setError(gpsHelp(lang, (e as GeolocationPositionError).code))
    } finally { if (mounted.current) setLocating(false) }
  }
  async function start() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || navigator.maxTouchPoints > 0) {
      setError('')
      cameraInput.current?.click()
      return
    }
    setError('')
    setBusy(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
      })
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      tracks.current = stream
      setActive(true)
      setReady(false)
    } catch {
      fail(t.unavailable)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  useEffect(() => {
    if (active && video.current) video.current.srcObject = tracks.current
  }, [active])
  async function snap() {
    setBusy(true)
    setError('')
    try {
      const frame = video.current!
      const preview = picture(frame, frame.videoWidth, frame.videoHeight)
      stop()
      setActive(false)
      const metadata = { ...(gps || emptyMetadata()), capturedAt: new Date().toISOString() }
      if (mounted.current) onCapture(photo(preview, metadata))
    } catch {
      fail(t.unavailable)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  async function pick(file?: File, camera = false) {
    if (!file) return
    if (file.size > 25 * 1024 * 1024) {
      fail(t.large)
      return
    }
    setError('')
    setBusy(true)
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      const [, metadata] = await Promise.all([img.decode(), galleryOnly ? emptyMetadata() : fileMetadata(file)])
      const preview = picture(img, img.naturalWidth, img.naturalHeight)
      if (mounted.current) onCapture(photo(preview, camera && gps ? { ...gps, capturedAt: metadata.capturedAt } : metadata))
    } catch {
      fail(t.invalid)
    } finally {
      URL.revokeObjectURL(url)
      if (mounted.current) setBusy(false)
    }
  }
  return (
    <div style={{ display: 'grid', gap: 12, color: '#21372b', fontFamily: 'inherit' }}>
      {active && (
        <video
          aria-label={t.video}
          ref={video}
          autoPlay
          muted
          playsInline
          onLoadedData={() => setReady(true)}
          style={{
            display: 'block',
            width: '100%',
            maxHeight: 340,
            borderRadius: 14,
            background: '#172a20',
          }}
        />
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {active ? (
          <>
            <button type="button" style={primary} disabled={!ready || busy} onClick={snap}>
              {t.snap}
            </button>
            <button
              type="button"
              style={secondary}
              onClick={() => {
                stop()
                setActive(false)
                setReady(false)
              }}
            >
              {t.cancel}
            </button>
          </>
        ) : (
          <>
            <button type="button" style={primary} disabled={busy || locating} onClick={start}>
              {t.camera}
            </button>
            <button
              type="button"
              style={galleryOnly ? primary : secondary}
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              {t.pick}
            </button>
          </>
        )}
      </div>
      {!galleryOnly && <button type="button" style={secondary} disabled={locating || busy} onClick={requestLocation}>
        {locating ? (lang === 'tr' ? 'Konum alınıyor…' : 'Getting location…') : gps
          ? (lang === 'tr' ? 'Çekim konumu eklendi · kaldır' : 'Capture location added · remove')
          : (lang === 'tr' ? 'Kamera çekimine konumumu ekle' : 'Add my location to camera capture')}
      </button>}
      <input type="file" accept="image/*" capture="environment" ref={cameraInput} hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void pick(f, true) }} />
      <input
        type="file"
        accept="image/*"
        ref={input}
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          void pick(f)
        }}
      />
      {!galleryOnly && error && !window.isSecureContext && <a href={`exp://${window.location.hostname}:8081/--/post`}>
        {lang === 'tr' ? 'GPS için Expo Go’da aç' : 'Open in Expo Go for GPS'}
      </a>}
      {busy && <small role="status">{tracks.current ? t.opening : t.locating}</small>}
      {error && (
        <small role="alert" style={{ color: '#9d3430' }}>
          {error}
        </small>
      )}
    </div>
  )
}
