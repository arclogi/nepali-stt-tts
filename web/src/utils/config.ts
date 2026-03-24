
const API_HOST = import.meta.env.VITE_API_HOST || window.location.hostname;
const API_PORT = import.meta.env.VITE_API_PORT || '8000';
const API_PROTOCOL = import.meta.env.VITE_API_PROTOCOL || 'http';
const API_VERSION = import.meta.env.VITE_API_VERSION || 'v1';
const WS_PROTOCOL = import.meta.env.VITE_WS_PROTOCOL || (API_PROTOCOL === 'https' ? 'wss' : 'ws');

export const API_BASE_URL = `${API_PROTOCOL}://${API_HOST}:${API_PORT}/api/${API_VERSION}`;
export const WS_TELEMETRY_URL = `${WS_PROTOCOL}://${API_HOST}:${API_PORT}/ws/telemetry`;

// API Health endpoints
export const HEALTH_CHECK_URL = `${API_PROTOCOL}://${API_HOST}:${API_PORT}/health`;
export const READY_CHECK_URL = `${API_PROTOCOL}://${API_HOST}:${API_PORT}/ready`;

export function decodeUserFromToken(token: string) {
  if (!token || !token.includes('.')) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(atob(parts[1]));
    return {
      name: payload.name || payload.email || 'User',
      email: payload.email || '',
      picture: payload.picture || '',
      role: payload.role || 'user',
      position: payload.role || 'user',
      auth_provider: payload.auth_provider || 'local',
    };
  } catch (e) {
    console.error("Token decode error:", e);
    return null;
  }
}
