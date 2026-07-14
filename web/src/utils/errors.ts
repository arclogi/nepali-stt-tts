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
  if (typeof detail === 'string') return humanizeModelError(detail);
  if (Array.isArray(detail)) {
    const first = detail.find(
      (d) => d && typeof (d as { msg?: unknown }).msg === 'string',
    ) as { msg?: string } | undefined;
    return humanizeModelError(first?.msg) || fallback;
  }
  if (detail && typeof detail === 'object') {
    const msg = (detail as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return humanizeModelError(msg);
    const code = (detail as { code?: unknown }).code;
    if (typeof code === 'string' && code) return humanizeModelError(code);
  }
  // Also inspect HTTP status codes directly
  if (axios.isAxiosError(err)) {
    return humanizeModelError(String(err.response?.status ?? ''));
  }
  return fallback;
}

/**
 * Translate a raw technical error string from the model backend into a plain,
 * friendly message that any user can understand — no coding terms.
 *
 * Used wherever a server-side model error is surfaced in the UI, e.g. the
 * VoxCPM status banner and the ASR/TTS job failure notice.
 */
export function humanizeModelError(raw: string | null | undefined): string {
  if (!raw) return 'Something went wrong. Please try again in a moment.';
  const r = raw.toLowerCase();

  // Network / connectivity
  if (r.includes('connection refused') || r.includes('errno 111'))
    return 'The voice engine is starting up. Please wait a moment and try again.';
  if (r.includes('connection reset') || r.includes('broken pipe'))
    return 'The connection to the server was interrupted. Please try again.';
  if (r.includes('timeout') || r.includes('timed out'))
    return 'The request took too long. Please try again — the server may be busy.';
  if (r.includes('502') || r.includes('bad gateway'))
    return 'The server is temporarily unavailable. Please try again shortly.';
  if (r.includes('503') || r.includes('service unavailable'))
    return 'The voice engine is currently warming up. Please wait a moment.';
  if (r.includes('unreachable') || r.includes('network'))
    return 'Could not reach the server. Please check your connection and try again.';

  // Model / GPU specific
  if (r.includes('cuda out of memory') || r.includes('out of memory') || r.includes('oom'))
    return 'The server ran out of memory while processing your request. Try a shorter text and try again.';
  if (r.includes('engine not ready') || r.includes('not ready'))
    return 'The voice engine is still warming up. Please wait a moment and try again.';
  if (r.includes('warming up') || r.includes('loading'))
    return 'The voice engine is still loading. It will be ready in a moment.';
  if (r.includes('unsupported dtype') || r.includes('dtype'))
    return 'The voice engine encountered a configuration issue. The team has been notified.';
  if (r.includes('cuda') || r.includes('gpu'))
    return 'There was a problem with the GPU processor. Please try again.';
  if (r.includes('import') || r.includes('module') || r.includes('package'))
    return 'A required component failed to load. Please try again or contact support.';

  // Auth / access
  if (r.includes('401') || r.includes('unauthorized'))
    return 'Your session has expired. Please log in again.';
  if (r.includes('403') || r.includes('forbidden') || r.includes('access denied'))
    return 'You do not have permission to do that.';
  if (r.includes('429') || r.includes('rate limit') || r.includes('too many requests'))
    return 'You are making too many requests. Please wait a moment and try again.';
  if (r.includes('402') || r.includes('insufficient credits') || r.includes('credit'))
    return 'You have run out of credits. Please top up to continue.';

  // Input / validation
  if (r.includes('too long') || r.includes('exceeds') || r.includes('max length'))
    return 'Your text is too long. Please shorten it and try again.';
  if (r.includes('empty') || r.includes('no text'))
    return 'Please enter some text before generating audio.';
  if (r.includes('no audio') || r.includes('no file'))
    return 'Please provide an audio file to transcribe.';
  if (r.includes('unsupported format') || r.includes('invalid audio'))
    return 'This audio format is not supported. Please use WAV, MP3, or M4A.';

  // Generic server / unknown
  if (r.includes('500') || r.includes('internal server error'))
    return 'An unexpected problem occurred on the server. Please try again.';

  // If nothing matched, return the raw string only if it looks user-friendly
  // (no slashes, brackets, or "errno"), otherwise give a generic message.
  if (/[/\[\]():]|errno|traceback|exception|stacktrace/i.test(raw))
    return 'Something went wrong. Please try again in a moment.';

  return raw;
}
