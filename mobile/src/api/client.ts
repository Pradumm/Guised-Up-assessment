import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { useAuth } from '@/store/useAuth';

/**
 * Resolve the API base URL for the current run target.
 *
 * Priority:
 *   1. app.json → expo.extra.apiBaseUrl  (set this to your PC's LAN IP for a
 *      PHYSICAL device, e.g. "http://192.168.1.20:4000/api")
 *   2. Platform default:
 *        - Android emulator → 10.0.2.2  (the emulator's alias for the host PC)
 *        - iOS simulator / web → localhost
 *
 * `localhost` from an Android emulator or a real phone points at the device,
 * NOT your computer — that's why login "can't reach" the server there.
 */
const configured = Constants.expoConfig?.extra?.apiBaseUrl as string | undefined;
const host = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
const baseURL = configured && configured.length > 0 ? configured : `http://${host}:4000/api`;

export const api = axios.create({ baseURL, timeout: 15000 });

// Attach the JWT to every request (read from the store outside React render).
api.interceptors.request.use((config) => {
  const token = useAuth.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// On 401, clear the session → RootNavigator swaps to the Login stack.
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (error?.response?.status === 401 && useAuth.getState().token) {
      await useAuth.getState().signOut();
    }
    return Promise.reject(error);
  },
);

/** Normalize the backend error envelope into a plain Error message. */
export function apiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.error?.message ?? error.message ?? fallback;
  }
  return fallback;
}
