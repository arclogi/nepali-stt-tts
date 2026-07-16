// Minimal Cloudflare Worker that serves static assets from the dist/ folder.
// SPA routing (404 -> index.html) is handled by not_found_handling in wrangler.toml.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  }
}
