import AsyncStorage from '@react-native-async-storage/async-storage';

// Use Mac LAN IP so physical phones on Wi-Fi and emulators can reach the backend
export const API_URL = 'http://192.168.1.45:4000/api';

const TOKEN_KEY = 'civil_erp_mobile_token';

export async function getMobileToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setMobileToken(token: string | null): Promise<void> {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

export async function mobileApi<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getMobileToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json() as Promise<T>;
}

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(2)} L`;
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}
