/**
 * Cloudflare Worker — Dual-Site AI Edge Router for sensori.co.in & agent.sensori.co.in
 *
 * 1. Detects AI search & LLM crawlers via User-Agent.
 * 2. On `agent.sensori.co.in` (or `agents.sensori.co.in`):
 *    - Serves `/robots.txt`, `/sitemap.xml`, `/llms.txt` directly from www.sensori.co.in.
 *    - Serves zero-JS static AI knowledge pages (`/`, `/about`, `/products`, `/products/berre-noir`,
 *      `/ingredients`, `/pricing`, `/delivery`, `/locations`, `/faq`, `/contact`, `/guides/*`)
 *      from `https://www.sensori.co.in/ai<path>/index.html`.
 *    - Redirects human browsers (`301`) to `https://www.sensori.co.in/`.
 * 3. On `www.sensori.co.in` / `sensori.co.in`:
 *    - Serves matching zero-JS static AI pages to AI bots with `X-AI-Router: served-static-mirror`.
 *    - Passes human visitors straight through to the React/Vite storefront.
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

const AI_PAGE_ROUTES = new Set([
  "/",
  "/about",
  "/products",
  "/products/berre-noir",
  "/ingredients",
  "/pricing",
  "/delivery",
  "/locations",
  "/faq",
  "/contact",
  "/guides/gluten-free-chocolate-donuts-mumbai",
  "/guides/corporate-and-festive-gifting-mumbai",
]);

function isAiBot(userAgent) {
  if (!userAgent) return false;
  return AI_BOT_PATTERNS.some((rx) => rx.test(userAgent));
}

function normalizePath(pathname) {
  if (pathname === "/index.html") return "/";
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const ua = request.headers.get("user-agent") || "";
    const bot = isAiBot(ua);
    const cleanPath = normalizePath(url.pathname);
    const isAgentHost =
      url.hostname === "agent.sensori.co.in" || url.hostname === "agents.sensori.co.in";

    // Always serve static discovery files & assets
    if (
      cleanPath === "/robots.txt" ||
      cleanPath === "/sitemap.xml" ||
      cleanPath === "/llms.txt" ||
      cleanPath.startsWith("/assets/")
    ) {
      if (isAgentHost) {
        return fetch(`https://www.sensori.co.in${cleanPath}`, {
          headers: { "User-Agent": ua },
        });
      }
      return fetch(request);
    }

    // Redirect human visitors on agent subdomain or /ai* back to the human storefront
    if (!bot && (isAgentHost || cleanPath === "/ai" || cleanPath.startsWith("/ai/"))) {
      return Response.redirect("https://www.sensori.co.in/", 301);
    }

    // Resolve AI knowledge route (strip optional /ai prefix if requested directly)
    const targetRoute = cleanPath.startsWith("/ai/")
      ? normalizePath(cleanPath.slice(3))
      : cleanPath === "/ai"
        ? "/"
        : cleanPath;

    if (bot && (isAgentHost || AI_PAGE_ROUTES.has(targetRoute))) {
      const resolvedPath = AI_PAGE_ROUTES.has(targetRoute) ? targetRoute : "/";
      const aiUrl =
        resolvedPath === "/"
          ? "https://www.sensori.co.in/ai/index.html"
          : `https://www.sensori.co.in/ai${resolvedPath}/index.html`;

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
