
const API_HOST = typeof window !== 'undefined' ? window.location.hostname : "localhost";
const API_PORT = typeof window !== 'undefined' ? window.location.port : "80";
const API_PROTOCOL = typeof window !== 'undefined' ? window.location.protocol.slice(0, -1) : "http";
const API_VERSION = 'v1';

// Resolve full API prefix (Internal Nginx proxy will handle the /api mapping)
const base_prefix = API_PORT ? `\${API_PROTOCOL}://\${API_HOST}:\${API_PORT}` : `\${API_PROTOCOL}://\${API_HOST}`;

export const API_BASE_URL = `\${base_prefix}/api/\${API_VERSION}`;

const WS_PROTOCOL = window.location.protocol === 'https:' ? 'wss' : 'ws';
export const WS_TELEMETRY_URL = `\${WS_PROTOCOL}://\${API_HOST}\${API_PORT ? ':' + API_PORT : ''}/ws/telemetry\`;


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
