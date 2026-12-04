import * as SecureStore from 'expo-secure-store';

const DEVICE_ID_KEY = 'talentsphere_device_uid';
let memoryDeviceId = null;

export async function getOrCreateDeviceId() {
  if (memoryDeviceId) return memoryDeviceId;
  try {
    let uid = await SecureStore.getItemAsync(DEVICE_ID_KEY);
    if (!uid) {
      uid = `TSDEV-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 10)
        .toUpperCase()}`;
      await SecureStore.setItemAsync(DEVICE_ID_KEY, uid);
    }
    memoryDeviceId = uid;
    return uid;
  } catch {
    memoryDeviceId = `TSDEV-MOB-${Date.now().toString(36).toUpperCase()}`;
    return memoryDeviceId;
  }
}

export function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
  const a1 = Number(lat1);
  const o1 = Number(lon1);
  const a2 = Number(lat2);
  const o2 = Number(lon2);
  if (![a1, o1, a2, o2].every(Number.isFinite)) return null;
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(a2 - a1);
  const dLon = toRad(o2 - o1);
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a1)) * Math.cos(toRad(a2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
}

export function buildSiteQrPayload(site) {
  return `TSQR|${site.entreprise_id || ''}|${site.id}`;
}

export function parseSiteQrPayload(raw) {
  const txt = String(raw || '').trim();
  if (txt.startsWith('TSQR|')) {
    const [, entreprise_id, site_id] = txt.split('|');
    return { entreprise_id: entreprise_id || null, site_id: site_id || null };
  }
  return { site_id: txt || null };
}
