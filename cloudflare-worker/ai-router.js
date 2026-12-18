/**
 * Cloudflare Worker — AI Bot Edge Router for www.sensori.co.in
 *
 * 1. Detects AI search & LLM crawlers via User-Agent.
 * 2. Rewrites `/` (or HTML requests) for AI bots to `/ai/index.html` (static zero-JS HTML + JSON-LD)
 *    or an optional `agents.sensori.co.in` subdomain.
 * 3. Redirects human browsers visiting `/ai` or `agents.sensori.co.in` back to `https://www.sensori.co.in/`.
 */

const AI_BOT_PATTERNS = [
  /GPTBot/i,
  /OAI-SearchBot/i,
  /ChatGPT-User/i,
  /PerplexityBot/i,
  /ClaudeBot/i,
  /Claude-SearchBot/i,
  /Claude-User/i,
  /Google-Extended/i,
  /Applebot-Extended/i,
  /Bytespider/i,
  /Meta-ExternalAgent/i,
  /CCBot/i,
  /Amazonbot/i,
];

function isAiBot(userAgent) {
  if (!userAgent) return false;
  return AI_BOT_PATTERNS.some((rx) => rx.test(userAgent));
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const ua = request.headers.get("user-agent") || "";
    const bot = isAiBot(ua);

    // Always serve static files directly (robots.txt, sitemap.xml, llms.txt, assets/*)
    if (
      url.pathname === "/robots.txt" ||
      url.pathname === "/sitemap.xml" ||
      url.pathname === "/llms.txt" ||
      url.pathname.startsWith("/assets/")
    ) {
      return fetch(request);
    }

    const isAgentHost =
      url.hostname === "agent.sensori.co.in" || url.hostname === "agents.sensori.co.in";

    // Redirect humans away from the AI mirror subdomain or /ai path
    if (!bot && (isAgentHost || url.pathname.startsWith("/ai"))) {
      return Response.redirect("https://www.sensori.co.in/", 301);
    }

    // Route AI bots (on main domain or agent.sensori.co.in) to the zero-JS static AI mirror
    if (bot && (isAgentHost || url.pathname === "/" || url.pathname === "/index.html")) {
      const aiUrl = "https://www.sensori.co.in/ai/index.html";
      const res = await fetch(aiUrl, {
        headers: { "User-Agent": ua },
      });
      const headers = new Headers(res.headers);
      headers.set("X-AI-Router", "served-static-mirror");
      headers.set("Vary", "User-Agent");
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers,
      });
    }

    // Default: pass through to human React/Vite site
    return fetch(request);
  },
};
