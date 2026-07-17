export default {
  async fetch(request, env) {
    let response;
    try {
      response = await env.ASSETS.fetch(request);
    } catch (e) {
      // Ignore
    }

    if (!response || response.status === 404) {
      // Cloudflare ASSETS binding standard SPA fallback
      try {
        response = await env.ASSETS.fetch(new Request(new URL("/", request.url)));
      } catch (e) {
        return new Response("SPA routing failed: root not found. Error: " + e.message, { status: 404 });
      }
    }

    return response;
  }
}
