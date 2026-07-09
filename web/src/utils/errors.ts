import axios from 'axios';

/**
 * Normalize an axios error's `response.data.detail` into a renderable string.
 *
 * FastAPI returns a *string* for most HTTPExceptions, a structured *object* for
 * some (402 / 429 — `{code, message, ...}`), and an *array* of
 * `{loc, msg, type}` objects for 422 validation errors. Passing any non-string
 * straight into React state crashes the page with
 * "Objects are not valid as a React child" (audit M). This collapses every
 * shape to a single human-readable string.
 */
export function errorDetail(err: unknown, fallback: string): string {
  if (!axios.isAxiosError(err)) return fallback;
  const detail = err.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const first = detail.find(
      (d) => d && typeof (d as { msg?: unknown }).msg === 'string',
    ) as { msg?: string } | undefined;
    return first?.msg || fallback;
  }
  if (detail && typeof detail === 'object') {
    const msg = (detail as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return msg;
    const code = (detail as { code?: unknown }).code;
    if (typeof code === 'string' && code) return `${fallback} (${code})`;
  }
  return fallback;
}
