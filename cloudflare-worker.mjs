// Cloudflare entry point. Pages and photos never reach this file: Cloudflare serves them
// straight from the static files. Only /api/* requests come here.
import api from "./netlify/functions/api.mjs";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return api(request, { ip: request.headers.get("cf-connecting-ip") || "" });
    }
    return env.ASSETS.fetch(request);
  }
};
