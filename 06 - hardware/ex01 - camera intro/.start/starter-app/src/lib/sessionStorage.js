import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Saves the signed-in session ({ token, user }) on the device, so it survives a restart.
//
// On Android and iOS it goes in expo-secure-store, which encrypts it with the Android Keystore
// or the iOS Keychain. expo-secure-store doesn't work in the browser, so on the web this file
// uses localStorage instead, so you can test in class. A real web app would keep the token in an
// httpOnly cookie, which page scripts can't read.

const SESSION_KEY = 'study-steps-session';
const isWeb = Platform.OS === 'web';

export async function saveSession(session) {
  const value = JSON.stringify(session);

  if (isWeb) {
    localStorage.setItem(SESSION_KEY, value);
  } else {
    await SecureStore.setItemAsync(SESSION_KEY, value);
  }
}

// Resolves with the saved { token, user }, or null when there's nothing usable saved.
export async function loadSession() {
  try {
    const value = isWeb ? localStorage.getItem(SESSION_KEY) : await SecureStore.getItemAsync(SESSION_KEY);
    if (!value) return null;

    const session = JSON.parse(value);
    return typeof session?.token === 'string' && session.user ? session : null;
  } catch {
    // Unreadable JSON, or storage that failed to open. Either way, there's no session to use.
    return null;
  }
}

export async function clearSession() {
  if (isWeb) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  }
}
