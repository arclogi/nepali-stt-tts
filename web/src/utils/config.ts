const getApiHost = () => {
  // Explicit override (e.g. VITE_API_HOST=api.example.com npm run build)
  if (import.meta.env?.VITE_API_HOST) return import.meta.env.VITE_API_HOST;
  // Local dev: direct connection to FastAPI
  if (typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return `${window.location.hostname}:8000`;
  }
  // Production: frontend is served from the same origin as the API (FastAPI StaticFiles).
  // window.location.host is always correct — no hardcoded pod IDs or tunnel URLs.
  return typeof window !== 'undefined' ? window.location.host : '';
};
const API_HOST = getApiHost();
const API_PROTOCOL = typeof window !== 'undefined' ? window.location.protocol.replace(':', '') : 'http';
const API_VERSION = 'v1';

// Resolve full API prefix
const base_prefix = `${API_PROTOCOL}://${API_HOST}`;

export const API_BASE_URL = `${base_prefix}/api/${API_VERSION}`;

const WS_PROTOCOL = window.location.protocol === 'https:' ? 'wss' : 'ws';
export const WS_TELEMETRY_URL = `${WS_PROTOCOL}://${API_HOST}/ws/telemetry`;

// API Health endpoints
export const HEALTH_CHECK_URL = `${base_prefix}/health`;
export const READY_CHECK_URL = `${base_prefix}/ready`;

export interface DecodedUser {
  name: string;
  full_name: string;
  email: string;
  picture: string;
  profile_picture: string;
  role: string;
  position: string;
  auth_provider: string;
}

// JWT payloads are base64url (RFC 7515): they use `-`/`_` instead of `+`/`/`
// and drop `=` padding. Plain atob() throws on `-`/`_` and mangles multi-byte
// UTF-8 (e.g. Nepali names), which previously made the admin link + profile
// chip silently vanish for legitimately-authorized users (audit H15).
function base64UrlDecodeToString(input: string): string {
  let b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4;
  if (pad) b64 += '='.repeat(4 - pad);
  const binary = atob(b64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

export function decodeUserFromToken(token: string): DecodedUser | null {
  if (!token || !token.includes('.')) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(base64UrlDecodeToString(parts[1]));
    const email = payload.email || payload.sub || '';
    return {
      name: payload.name || payload.full_name || email || 'User',
      full_name: payload.full_name || '',
      email,
      picture: payload.picture || '',
      profile_picture: payload.profile_picture || '',
      role: payload.role || 'user',
      position: payload.role || 'user',
      auth_provider: payload.auth_provider || 'local',
    };
  } catch {
    return null;
  }
}
