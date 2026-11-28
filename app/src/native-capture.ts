import { Platform } from 'react-native';
import * as Picker from 'expo-image-picker';
import * as Location from 'expo-location';
import type { CaptureMetadata } from './types';
export type Photo = {
  imageBase64: string;
  mediaType: string;
  preview: string;
  metadata: Partial<CaptureMetadata>;
};
export async function locate(): Promise<Partial<CaptureMetadata>> {
  if (Platform.OS === 'web') {
    if (!window.isSecureContext || !navigator.geolocation) throw Error('unavailable');
    const p = await new Promise<GeolocationPosition>((ok, fail) =>
      navigator.geolocation.getCurrentPosition(ok, fail, { enableHighAccuracy: true, timeout: 15000 }));
    return { source: 'device_gps', lat: p.coords.latitude, lng: p.coords.longitude,
      accuracyM: p.coords.accuracy, altitudeM: p.coords.altitude,
      altitudeAccuracyM: p.coords.altitudeAccuracy, headingDeg: p.coords.heading,
      capturedAt: new Date(p.timestamp).toISOString() };
  }
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw Object.assign(Error('permission'), { code: 1 });
  const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  const c = p.coords;
  return {
    lat: c.latitude,
    lng: c.longitude,
    accuracyM: c.accuracy,
    altitudeM: c.altitude,
    altitudeAccuracyM: c.altitudeAccuracy,
    headingDeg: c.heading != null && c.heading >= 0 ? c.heading : null,
    source: 'device_gps',
    capturedAt: new Date(p.timestamp).toISOString(),
  };
}
function coord(v: unknown, ref: unknown) {
  const n =
    Array.isArray(v) && v.length >= 3
      ? Number(v[0]) + Number(v[1]) / 60 + Number(v[2]) / 3600
      : Number(v);
  return v != null && Number.isFinite(n) ? (['S', 'W'].includes(String(ref)) ? -Math.abs(n) : n) : null;
}
export async function pickPhoto(camera: boolean, gps: boolean): Promise<Photo | null> {
  if (camera) {
    const permission = await Picker.requestCameraPermissionsAsync();
    if (!permission.granted) throw Error(permission.canAskAgain ? 'camera' : 'camera_settings');
  }
  const options: Picker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 0.72,
    base64: true,
    exif: true,
    allowsEditing: false,
  };
  const result = camera
    ? await Picker.launchCameraAsync(options)
    : await Picker.launchImageLibraryAsync(options);
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset.base64) throw Error('photo');
  const exif = asset.exif || {},
    lat = coord(exif.GPSLatitude, exif.GPSLatitudeRef),
    lng = coord(exif.GPSLongitude, exif.GPSLongitudeRef);
  let metadata: Partial<CaptureMetadata> = { source: 'manual', capturedAt: new Date().toISOString() };
  if (!camera && lat != null && lng != null) {
    metadata = {
      ...metadata,
      lat,
      lng,
      altitudeM:
        exif.GPSAltitude == null
          ? null
          : Number(exif.GPSAltitude) * (Number(exif.GPSAltitudeRef) === 1 ? -1 : 1),
      headingDeg: exif.GPSImgDirection ?? null,
      source: 'exif',
    };
    const date = exif.DateTimeOriginal || exif.DateTime;
    if (typeof date === 'string') {
      const parsed = Date.parse(date.replace(/^(\d{4}):(\d\d):(\d\d) /, '$1-$2-$3T'));
      if (Number.isFinite(parsed)) metadata.capturedAt = new Date(parsed).toISOString();
    }
  } else if (camera && gps) {
    metadata = await locate().catch(() => metadata);
  }
  return { imageBase64: asset.base64, mediaType: 'image/jpeg', preview: asset.uri, metadata };
}
