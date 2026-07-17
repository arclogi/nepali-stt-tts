// Cloudflare Worker — serves the Gunj React SPA via the ASSETS binding.
// Handles SPA client-side routing by falling back to index.html for any
// path that doesn't match a real static file.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    try {
      // Try to serve the actual static file (JS, CSS, images, etc.)
      const response = await env.ASSETS.fetch(request);

      // If the asset exists, return it directly
      if (response.status !== 404) {
        return response;
      }
    } catch (_) {
      // ASSETS threw (file doesn't exist) — fall through to SPA handler
    }

    // For any unknown route (SPA page like /workspace, /pricing, /tokens),
    // serve index.html and let React Router handle the routing client-side.
    return env.ASSETS.fetch(new Request(new URL('/index.html', url.origin)));
  }
}
