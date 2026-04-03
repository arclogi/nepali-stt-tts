
const API_HOST = import.meta.env.VITE_API_HOST || "";
const API_PORT = import.meta.env.VITE_API_PORT || "";
const API_PROTOCOL = import.meta.env.VITE_API_PROTOCOL || "";
const API_VERSION = import.meta.env.VITE_API_VERSION || 'v1';

// Default to same-origin relative path if no host is specified
const base_prefix = API_HOST ? `${API_PROTOCOL || 'http'}://${API_HOST}${API_PORT ? ':' + API_PORT : ''}` : "";

export const API_BASE_URL = `${base_prefix}/api/${API_VERSION}`;

const WS_PROTOCOL = import.meta.env.VITE_WS_PROTOCOL || (window.location.protocol === 'https:' ? 'wss' : 'ws');
const WS_HOST = API_HOST || window.location.hostname;
const WS_PORT = API_PORT || (API_HOST ? "8000" : window.location.port);

export const WS_TELEMETRY_URL = `${WS_PROTOCOL}://${WS_HOST}${WS_PORT ? ':' + WS_PORT : ''}/ws/telemetry`;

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
    return {
      name: payload.name || payload.email || 'User',
      full_name: payload.full_name || '',
      email: payload.email || '',
      picture: payload.picture || '',
      profile_picture: payload.profile_picture || '',
      role: payload.role || 'user',
      position: payload.role || 'user',
      auth_provider: payload.auth_provider || 'local',
    };
  } catch (e) {
    console.error("Token decode error:", e);
    return null;
  }
}
