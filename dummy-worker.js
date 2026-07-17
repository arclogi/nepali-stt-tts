// Cloudflare Worker — serves the Gunj React SPA via the ASSETS binding.
// Handles SPA client-side routing by falling back to index.html for any
// path that doesn't match a real static file.
export default {
  async fetch(request, env) {
    let response;
    try {
      // Try to serve the requested asset
      response = await env.ASSETS.fetch(request);
    } catch (e) {
      // Ignore error if env.ASSETS.fetch throws
    }

    // If the asset wasn't found or an error occurred, return index.html for SPA routing
    if (!response || response.status === 404) {
      const url = new URL(request.url);
      url.pathname = '/index.html';
      
      // Create a new request based on the original one but with the /index.html URL
      // We pass the original request to preserve headers like Accept, User-Agent, etc.
      try {
        response = await env.ASSETS.fetch(new Request(url, request));
      } catch (e) {
        return new Response("SPA routing failed: index.html not found", { status: 404 });
      }
    }

    return response;
  }
}
