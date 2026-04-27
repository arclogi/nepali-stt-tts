const API_HOST = import.meta.env?.DEV ? "localhost:8000" : window.location.host;
const API_PROTOCOL = window.location.protocol.replace(':', '');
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

export function decodeUserFromToken(token: string): DecodedUser | null {
  if (!token || !token.includes('.')) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(atob(parts[1]));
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
