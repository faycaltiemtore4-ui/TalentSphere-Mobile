import * as SecureStore from 'expo-secure-store';
const KEY = 'talentsphere_phone_clock_credential_v1';
export async function readPhoneClockCredential() {
  try {
    const proof=JSON.parse((await SecureStore.getItemAsync(KEY)) || 'null');
    return proof?.token && Date.parse(proof.expiresAt)>Date.now() ? proof : null;
  } catch { return null; }
}
export async function savePhoneClockCredential(result) {
  if(!result?.pointage_token || !result?.pointage_expire_le)return;
  await SecureStore.setItemAsync(KEY,JSON.stringify({token:result.pointage_token,expiresAt:result.pointage_expire_le}));
}
export async function clearPhoneClockCredential() {
  await SecureStore.deleteItemAsync(KEY);
}

