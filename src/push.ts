import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';

// Registers this phone for push with the Khadamat OS push store.
// iPhone: the raw Apple token (platform "ios" → the server sends through Apple once
// apns.json is set up). Android: the Firebase token (platform "androidapp" → the
// server adds a visible notification, unlike the old Kotlin app's data-only ones).
// Never fatal: without push set up for the build it simply does nothing.
const LAST = 'khd.push.token';

// 6 Dec 2026: this App Store version asks the iPhone for Face ID only, so push is
// left out. To bring it back: add expo-notifications again (package.json + app.json
// plugin) and restore the registration from git history.
export async function registerPush(): Promise<void> { /* not in this version */ }
export async function unregisterPush(): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(LAST);
    if (token) await api('/push/unregister', { token });
    await AsyncStorage.removeItem(LAST);
  } catch { /* best effort */ }
}
