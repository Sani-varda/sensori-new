/**
 * Cloudflare Worker — Hardened AI Edge Router + Razorpay & Supabase Order Backend
 * For: www.sensori.co.in, sensori.co.in, and agent.sensori.co.in
 *
 * Required Cloudflare Worker Secrets (Settings -> Variables and Secrets):
 *   - RAZORPAY_KEY_ID
 *   - RAZORPAY_KEY_SECRET
 *   - RAZORPAY_WEBHOOK_SECRET
 *   - SUPABASE_URL
 *   - SUPABASE_SERVICE_ROLE_KEY
 * Optional:
 *   - ALLOW_LOCALHOST = "true" (only for local dev testing)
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

const PROD_ORIGINS = new Set([
  "https://www.sensori.co.in",
  "https://sensori.co.in",
]);

const BOX_PRICES = {
  "Box of 4": 499,
  "Box of 6": 799,
  "Box of 12": 1399,
  "Box of 18": 1999,
};

const ALLOWED_FLAVOURS = new Set([
  "THE BERRÉ DONUT",
  "THE ORIGINAL BERRÉ",
  "MIDNIGHT NOIR",
]);

const FLAVOUR_IMAGES = {
  "THE BERRÉ DONUT": "https://www.sensori.co.in/assets/product-berre-donut-six.png",
  "THE ORIGINAL BERRÉ": "https://www.sensori.co.in/assets/product-original-berre.png",
  "MIDNIGHT NOIR": "https://www.sensori.co.in/assets/product-midnight-noir.png",
};

const MIX_NUTS_PRICE = 150;

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://www.googletagmanager.com https://connect.facebook.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://www.facebook.com https://stats.g.doubleclick.net; frame-src https://api.razorpay.com https://checkout.razorpay.com https://www.googletagmanager.com https://www.facebook.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://www.facebook.com;",
};

const MAX_API_BODY_BYTES = 16 * 1024; // 16 KB
const MAX_WEBHOOK_BODY_BYTES = 128 * 1024; // 128 KB
const RATE_LIMIT_MAX = 10; // max checkout API requests per IP per window
const RATE_LIMIT_WINDOW_MS = 60_000;
const ipBuckets = new Map();

async function checkRateLimit(request, env, scope, maxRequests = RATE_LIMIT_MAX) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = `${scope}:${ip}`;

  // Use Cloudflare Rate Limiting binding if configured
  if (env.RATE_LIMITER && typeof env.RATE_LIMITER.limit === "function") {
    const res = await env.RATE_LIMITER.limit({ key });
    return Boolean(res?.success);
  }

  // Zero-config per-isolate sliding-window fallback
  const now = Date.now();
  const entry = ipBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    ipBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    // Prune stale buckets if map grows large
    if (ipBuckets.size > 1000) {
      for (const [k, v] of ipBuckets) {
        if (now >= v.resetAt) ipBuckets.delete(k);
      }
    }
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

function isJsonContentType(request) {
  const ct = request.headers.get("Content-Type") || "";
  return ct.split(";")[0].trim().toLowerCase() === "application/json";
}

async function readBoundedText(request, maxBytes) {
  const lenHeader = request.headers.get("Content-Length");
  if (lenHeader !== null) {
    const declared = Number(lenHeader);
    if (!Number.isFinite(declared) || declared > maxBytes) {
      return { ok: false, error: "Payload too large" };
    }
  }
  const text = await request.text();
  if (text.length > maxBytes) {
    return { ok: false, error: "Payload too large" };
  }
  return { ok: true, text };
}

function isAiBot(userAgent) {
  if (!userAgent) return false;
  return AI_BOT_PATTERNS.some((rx) => rx.test(userAgent));
}

function normalizePath(pathname) {
  if (pathname === "/index.html") return "/";
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

function isPlainObject(val) {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function isValidMumbaiPincode(pin) {
  if (typeof pin !== "string") return false;
  const s = pin.trim();
  if (!/^\d{6}$/.test(s)) return false;
  const n = Number(s);
  return n >= 400001 && n <= 400107;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120;
}

function isAllowedOrigin(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (PROD_ORIGINS.has(origin)) return origin;
  if (env.ALLOW_LOCALHOST === "true" && origin === "http://localhost:5173") return origin;
  return null;
}

function corsHeadersForOrigin(origin) {
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

async function hmacSha256Hex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function requireSupabaseConfig(env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Supabase environment secrets are not configured");
  }
  return env.SUPABASE_URL.replace(/\/+$/, "").replace(/\/rest\/v1$/i, "");
}

async function supabaseInsertOrder(env, row) {
  const base = requireSupabaseConfig(env);
  const res = await fetch(`${base}/rest/v1/orders`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(row),
  });
  if (!res.ok) {
    const errText = await res.text();
    console.error(JSON.stringify({ event: "supabase_insert_failed", status: res.status, errText }));
    throw new Error("Failed to persist order");
  }
}

async function supabaseAttachRazorpayOrderId(env, invoiceId, razorpayOrderId) {
  const base = requireSupabaseConfig(env);
  const url = `${base}/rest/v1/orders?invoice_id=eq.${encodeURIComponent(invoiceId)}&status=eq.created`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({ razorpay_order_id: razorpayOrderId }),
  });
  if (!res.ok) {
    const errText = await res.text();
    console.error(JSON.stringify({ event: "supabase_attach_rzp_failed", invoiceId, status: res.status, errText }));
    throw new Error("Failed to link Razorpay order ID");
  }
}

async function supabaseMarkInvoiceFailed(env, invoiceId) {
  try {
    const base = requireSupabaseConfig(env);
    await fetch(
      `${base}/rest/v1/orders?invoice_id=eq.${encodeURIComponent(invoiceId)}&status=eq.created`,
      {
        method: "PATCH",
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({ status: "failed" }),
      },
    );
  } catch {
    // Best-effort cleanup
  }
}

async function supabaseGetOrderByRazorpayId(env, razorpayOrderId) {
  const base = requireSupabaseConfig(env);
  const res = await fetch(
    `${base}/rest/v1/orders?razorpay_order_id=eq.${encodeURIComponent(razorpayOrderId)}&select=id,invoice_id,amount_inr,status,razorpay_event_id&limit=1`,
    {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    },
  );
  if (!res.ok) {
    throw new Error("Failed to fetch order");
  }
  const rows = await res.json();
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

async function supabaseMarkOrderPaid(env, razorpayOrderId, razorpayPaymentId, amountInr, eventId = null) {
  const base = requireSupabaseConfig(env);
  // Filter status=eq.created and amount_inr=eq.<expected> to prevent replay downgrades and amount mismatches
  const url = `${base}/rest/v1/orders?razorpay_order_id=eq.${encodeURIComponent(
    razorpayOrderId,
  )}&status=eq.created&amount_inr=eq.${encodeURIComponent(String(amountInr))}`;

  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      status: "paid",
      razorpay_payment_id: razorpayPaymentId,
      paid_at: new Date().toISOString(),
      ...(eventId ? { razorpay_event_id: eventId } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(JSON.stringify({ event: "supabase_patch_failed", status: res.status, errText }));
    throw new Error("Failed to update order status");
  }

  const updated = await res.json();
  return Array.isArray(updated) && updated.length > 0;
}

async function supabaseMarkOrderFailed(env, razorpayOrderId, razorpayPaymentId, eventId = null) {
  const base = requireSupabaseConfig(env);
  const url = `${base}/rest/v1/orders?razorpay_order_id=eq.${encodeURIComponent(
    razorpayOrderId,
  )}&status=eq.created`;

  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      status: "failed",
      ...(razorpayPaymentId ? { razorpay_payment_id: razorpayPaymentId } : {}),
      ...(eventId ? { razorpay_event_id: eventId } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(JSON.stringify({ event: "supabase_fail_patch_failed", status: res.status, errText }));
    throw new Error("Failed to mark order as failed");
  }
}

async function handleCreateOrder(request, env, origin) {
  const cors = corsHeadersForOrigin(origin);
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return jsonResponse({ error: "Payment service is not configured" }, 500, cors);
  }

  if (!isJsonContentType(request)) {
    return jsonResponse({ error: "Content-Type must be application/json" }, 415, cors);
  }

  const raw = await readBoundedText(request, MAX_API_BODY_BYTES);
  if (!raw.ok) {
    return jsonResponse({ error: raw.error }, 413, cors);
  }

  let body;
  try {
    body = JSON.parse(raw.text);
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400, cors);
  }

  if (!isPlainObject(body)) {
    return jsonResponse({ error: "Invalid request body" }, 400, cors);
  }

  const { items, customerName, phone, email, address, pincode } = body;

  if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
    return jsonResponse({ error: "Cart must contain 1 to 20 items" }, 400, cors);
  }

  // Magic Checkout collects phone OTP + saved delivery address inside the modal.
  // Keep fields optional when omitted, while strictly validating any value provided.
  let cleanName = "Magic Checkout Customer";
  if (typeof customerName === "string" && customerName.trim().length > 0) {
    const trimmed = customerName.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      return jsonResponse({ error: "Customer name must be 2–100 characters" }, 400, cors);
    }
    cleanName = trimmed;
  }

  let cleanPhone = "0000000000";
  if (typeof phone === "string" && phone.trim().length > 0) {
    const trimmed = phone.trim();
    const phoneDigits = trimmed.replace(/\D/g, "");
    if (phoneDigits.length < 8 || phoneDigits.length > 15 || trimmed.length > 25) {
      return jsonResponse({ error: "Phone number must contain 8–15 digits" }, 400, cors);
    }
    cleanPhone = trimmed;
  }

  let cleanEmail = null;
  if (email !== undefined && email !== null && email !== "") {
    if (typeof email !== "string" || !isValidEmail(email.trim())) {
      return jsonResponse({ error: "Invalid email address" }, 400, cors);
    }
    cleanEmail = email.trim();
  }

  let cleanAddress = "Pending Magic Checkout";
  if (typeof address === "string" && address.trim().length > 0) {
    const trimmed = address.trim();
    if (trimmed.length < 6 || trimmed.length > 300) {
      return jsonResponse({ error: "Delivery address must be 6–300 characters" }, 400, cors);
    }
    cleanAddress = trimmed;
  }

  let cleanPin = "400001";
  if (typeof pincode === "string" && pincode.trim().length > 0) {
    if (!isValidMumbaiPincode(pincode)) {
      return jsonResponse(
        { error: "Delivery is currently available only in Mumbai (pincodes 400001–400107)" },
        400,
        cors,
      );
    }
    cleanPin = pincode.trim();
  }

  // Recompute total & Magic Checkout line items strictly on the server
  let totalInr = 0;
  const sanitizedItems = [];
  const lineItems = [];
  for (let idx = 0; idx < items.length; idx += 1) {
    const item = items[idx];
    if (!isPlainObject(item) || typeof item.boxLabel !== "string") {
      return jsonResponse({ error: "Invalid cart item" }, 400, cors);
    }
    const basePrice = BOX_PRICES[item.boxLabel];
    if (!basePrice) {
      return jsonResponse({ error: "Invalid box selection" }, 400, cors);
    }
    if (typeof item.flavour !== "string" || !ALLOWED_FLAVOURS.has(item.flavour)) {
      return jsonResponse({ error: "Invalid flavour selection" }, 400, cors);
    }
    const qty = Number(item.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      return jsonResponse({ error: "Item quantity must be an integer between 1 and 20" }, 400, cors);
    }
    const hasMixNuts = Array.isArray(item.nuts) && item.nuts.includes("Mix Nuts");
    const unitPrice = basePrice + (hasMixNuts ? MIX_NUTS_PRICE : 0);
    totalInr += unitPrice * qty;
    sanitizedItems.push({
      boxLabel: item.boxLabel,
      flavour: item.flavour,
      nuts: hasMixNuts ? ["Mix Nuts"] : [],
      unitPrice,
      qty,
    });
    const skuSlug = `${item.boxLabel}_${item.flavour}${hasMixNuts ? "_nuts" : ""}`
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32);
    lineItems.push({
      sku: `BN_${skuSlug}`,
      variant_id: `VAR_${skuSlug}_${idx + 1}`,
      name: `${item.boxLabel} — ${item.flavour}${hasMixNuts ? " + Mix Nuts" : ""}`,
      description: "100% gluten-free pure chocolate & fresh berries · Made on demand in Mumbai",
      image_url:
        FLAVOUR_IMAGES[item.flavour] ||
        "https://www.sensori.co.in/assets/product-berre-donut-six.png",
      product_url: "https://www.sensori.co.in/#add-to-cart-section",
      price: unitPrice * 100,
      offer_price: unitPrice * 100,
      quantity: qty,
    });
  }

  // Generate unique invoice ID server-side
  const serverInvoiceId = `BN-${new Date().getFullYear()}-${crypto
    .randomUUID()
    .slice(0, 8)
    .toUpperCase()}`;

  // 1. Persist order in Supabase FIRST so no Razorpay order is ever created without a DB record
  try {
    await supabaseInsertOrder(env, {
      invoice_id: serverInvoiceId,
      razorpay_order_id: null,
      status: "created",
      payment_method: "razorpay",
      customer_name: cleanName,
      customer_phone: cleanPhone,
      customer_email: cleanEmail,
      delivery_address: cleanAddress,
      pincode: cleanPin,
      items: sanitizedItems,
      amount_inr: totalInr,
    });
  } catch {
    return jsonResponse({ error: "Unable to record order. Please try again." }, 502, cors);
  }

  // 2. Create the Razorpay order after DB row is safely stored
  const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
  const itemsSummary = sanitizedItems
    .map((it) => `${it.boxLabel} (${it.flavour})${it.nuts.length ? " + Mix Nuts" : ""} x${it.qty}`)
    .join(", ");

  const amountPaise = totalInr * 100;
  if (!Number.isInteger(amountPaise) || amountPaise < 100) {
    return jsonResponse({ error: "Order amount must be at least ₹1 (100 paise)" }, 400, cors);
  }

  let rzpRes;
  let rzpData;
  try {
    rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: serverInvoiceId,
        notes: {
          brand: "BERRÉ NOIR by Sensori",
          checkout: "standard",
          customer_name: cleanName.slice(0, 100),
          phone: cleanPhone.slice(0, 25),
          email: (cleanEmail || "").slice(0, 100),
          address: cleanAddress.slice(0, 220),
          pincode: cleanPin,
          items: itemsSummary.slice(0, 240),
        },
      }),
    });
    rzpData = await rzpRes.json();
  } catch {
    await supabaseMarkInvoiceFailed(env, serverInvoiceId);
    return jsonResponse({ error: "Unable to create payment order" }, 502, cors);
  }

  if (!rzpRes.ok || !rzpData?.id) {
    const rzpErrorDesc =
      typeof rzpData?.error?.description === "string" ? rzpData.error.description : "";
    console.error(
      JSON.stringify({
        event: "razorpay_create_failed",
        status: rzpRes.status,
        code: rzpData?.error?.code,
        description: rzpErrorDesc,
      }),
    );
    await supabaseMarkInvoiceFailed(env, serverInvoiceId);
    if (rzpRes.status === 401) {
      return jsonResponse({ error: "Razorpay authentication failed" }, 401, cors);
    }
    return jsonResponse(
      { error: rzpErrorDesc || "Unable to create payment order" },
      500,
      cors,
    );
  }

  // 3. Link razorpay_order_id onto the stored Supabase row
  try {
    await supabaseAttachRazorpayOrderId(env, serverInvoiceId, rzpData.id);
  } catch {
    return jsonResponse({ error: "Unable to link payment order. Please try again." }, 502, cors);
  }

  return jsonResponse(
    {
      orderId: rzpData.id,
      invoiceId: serverInvoiceId,
      amount: rzpData.amount,
      currency: rzpData.currency,
      keyId: env.RAZORPAY_KEY_ID,
      amountInr: totalInr,
    },
    200,
    cors,
  );
}

async function handleVerifyPayment(request, env, origin) {
  const cors = corsHeadersForOrigin(origin);
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return jsonResponse({ verified: false, error: "Payment service is not configured" }, 500, cors);
  }

  if (!isJsonContentType(request)) {
    return jsonResponse({ verified: false, error: "Content-Type must be application/json" }, 415, cors);
  }

  const raw = await readBoundedText(request, MAX_API_BODY_BYTES);
  if (!raw.ok) {
    return jsonResponse({ verified: false, error: raw.error }, 413, cors);
  }

  let body;
  try {
    body = JSON.parse(raw.text);
  } catch {
    return jsonResponse({ verified: false, error: "Invalid JSON payload" }, 400, cors);
  }

  if (!isPlainObject(body)) {
    return jsonResponse({ verified: false, error: "Invalid request body" }, 400, cors);
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
  if (
    typeof razorpay_order_id !== "string" ||
    !/^order_[A-Za-z0-9]+$/.test(razorpay_order_id) ||
    typeof razorpay_payment_id !== "string" ||
    !/^pay_[A-Za-z0-9]+$/.test(razorpay_payment_id) ||
    typeof razorpay_signature !== "string" ||
    !/^[0-9a-f]{64}$/i.test(razorpay_signature)
  ) {
    return jsonResponse({ verified: false, error: "Invalid payment parameters" }, 400, cors);
  }

  const expected = await hmacSha256Hex(
    env.RAZORPAY_KEY_SECRET,
    `${razorpay_order_id}|${razorpay_payment_id}`,
  );
  if (!timingSafeEqualStr(expected, razorpay_signature.toLowerCase())) {
    return jsonResponse({ verified: false, error: "Invalid payment signature" }, 400, cors);
  }

  // Cross-verify payment amount, currency, order_id, and status directly with Razorpay & Supabase
  let dbOrder;
  try {
    dbOrder = await supabaseGetOrderByRazorpayId(env, razorpay_order_id);
  } catch {
    return jsonResponse({ verified: false, error: "Order lookup failed" }, 502, cors);
  }

  if (!dbOrder) {
    return jsonResponse({ verified: false, error: "Order not found" }, 404, cors);
  }

  const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
  const payRes = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`,
    { headers: { Authorization: `Basic ${auth}` } },
  );
  const payData = await payRes.json();

  if (
    !payRes.ok ||
    payData.order_id !== razorpay_order_id ||
    payData.currency !== "INR" ||
    payData.status !== "captured" ||
    payData.amount !== dbOrder.amount_inr * 100
  ) {
    console.error(
      JSON.stringify({
        event: "payment_cross_check_failed",
        orderId: razorpay_order_id,
        payStatus: payData?.status,
      }),
    );
    return jsonResponse({ verified: false, error: "Payment amount or status mismatch" }, 400, cors);
  }

  if (dbOrder.status === "created") {
    try {
      await supabaseMarkOrderPaid(env, razorpay_order_id, razorpay_payment_id, dbOrder.amount_inr);
    } catch {
      return jsonResponse({ verified: false, error: "Failed to record payment" }, 502, cors);
    }
  }

  let syncedCustomer = null;
  try {
    syncedCustomer = await syncCustomerFromRazorpayOrder(env, razorpay_order_id, auth);
  } catch {
    // Non-fatal: payment is already verified & marked paid
  }

  return jsonResponse(
    {
      verified: true,
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      invoiceId: dbOrder.invoice_id,
      ...(syncedCustomer ? { customer: syncedCustomer } : {}),
    },
    200,
    cors,
  );
}

// Fetch the customer & delivery address chosen inside Magic Checkout and persist to Supabase
async function syncCustomerFromRazorpayOrder(env, razorpayOrderId, basicAuth) {
  const orderRes = await fetch(
    `https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpayOrderId)}`,
    { headers: { Authorization: `Basic ${basicAuth}` } },
  );
  if (!orderRes.ok) return null;
  const orderData = await orderRes.json();
  const cd = orderData?.customer_details;
  const addr = cd?.shipping_address;

  const fullName =
    typeof addr?.name === "string" && addr.name.trim().length >= 2
      ? addr.name.trim().slice(0, 120)
      : typeof cd?.name === "string" && cd.name.trim().length >= 2
        ? cd.name.trim().slice(0, 120)
        : null;

  const rawContact = addr?.contact || cd?.contact || "";
  const phoneStr = typeof rawContact === "string" ? rawContact.trim().slice(0, 30) : "";
  const phoneOk = phoneStr.replace(/\D/g, "").length >= 8;

  const rawEmail = cd?.email || "";
  const emailStr =
    typeof rawEmail === "string" && isValidEmail(rawEmail.trim()) ? rawEmail.trim().slice(0, 120) : null;

  const addressParts = [addr?.line1, addr?.line2, addr?.city, addr?.state]
    .filter((p) => typeof p === "string" && p.trim().length > 0)
    .map((p) => p.trim());
  const fullAddress = addressParts.length ? addressParts.join(", ").slice(0, 300) : null;

  const rawPin = typeof addr?.zipcode === "string" ? addr.zipcode.replace(/\D/g, "").slice(0, 6) : "";
  const pinOk = /^\d{6}$/.test(rawPin);

  const patch = {};
  if (fullName) patch.customer_name = fullName;
  if (phoneOk) patch.customer_phone = phoneStr;
  if (emailStr) patch.customer_email = emailStr;
  if (fullAddress && fullAddress.length >= 6) patch.delivery_address = fullAddress;
  if (pinOk) patch.pincode = rawPin;

  if (Object.keys(patch).length > 0) {
    const base = requireSupabaseConfig(env);
    await fetch(
      `${base}/rest/v1/orders?razorpay_order_id=eq.${encodeURIComponent(razorpayOrderId)}`,
      {
        method: "PATCH",
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(patch),
      },
    );
  }

  return {
    name: fullName || "",
    phone: phoneOk ? phoneStr : "",
    email: emailStr || "",
    address: fullAddress || "",
    pincode: pinOk ? rawPin : "",
  };
}

// Magic Checkout: Shipping Info API (public, no auth required per Razorpay docs)
async function handleShippingInfo(request) {
  const raw = await readBoundedText(request, MAX_WEBHOOK_BODY_BYTES);
  if (!raw.ok) {
    return jsonResponse({ error: raw.error }, 413);
  }
  let body;
  try {
    body = JSON.parse(raw.text || "{}");
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400);
  }

  const inputAddresses = Array.isArray(body?.addresses) ? body.addresses : [];
  const addresses = inputAddresses.slice(0, 20).map((addr, idx) => {
    const id =
      typeof addr?.id === "string" || typeof addr?.id === "number" ? String(addr.id) : String(idx);
    const zipcode = String(addr?.zipcode ?? "").trim();
    const stateCode = typeof addr?.state_code === "string" ? addr.state_code.trim() : undefined;
    const rawCountry = typeof addr?.country === "string" ? addr.country.trim().toUpperCase() : "IN";
    const country = rawCountry || "IN";
    const isIndia = country === "IN" || country === "IND";
    const serviceable = isIndia && isValidMumbaiPincode(zipcode);

    return {
      id,
      zipcode,
      ...(stateCode ? { state_code: stateCode } : {}),
      country: isIndia ? "IN" : country,
      shipping_methods: [
        {
          id: "mumbai-2day",
          name: serviceable ? "Mumbai Fresh Dispatch" : "Outside Mumbai (Unavailable)",
          description: serviceable
            ? "Made on demand · Delivered within 2 days"
            : "Currently delivering only in Mumbai (400001–400107)",
          serviceable,
          shipping_fee: 0,
          cod: false,
          cod_fee: 0,
        },
      ],
    };
  });

  console.info(
    JSON.stringify({
      event: "magic_shipping_info",
      count: addresses.length,
      checks: addresses.map((a) => ({
        zipcode: a.zipcode,
        country: a.country,
        serviceable: a.shipping_methods[0].serviceable,
      })),
    }),
  );

  return jsonResponse({ addresses }, 200);
}

// Magic Checkout: Promotions APIs (safe empty defaults until promo codes are configured)
async function handleGetPromotions(request) {
  const raw = await readBoundedText(request, MAX_API_BODY_BYTES);
  if (!raw.ok) {
    return jsonResponse({ error: raw.error }, 413);
  }
  return jsonResponse({ promotions: [] }, 200);
}

async function handleApplyPromotions(request) {
  const raw = await readBoundedText(request, MAX_API_BODY_BYTES);
  if (!raw.ok) {
    return jsonResponse({ error: raw.error }, 413);
  }
  return jsonResponse(
    {
      error: {
        code: "INVALID_PROMOTION_CODE",
        description: "No active promo codes are available right now.",
      },
    },
    400,
  );
}

async function handleWebhook(request, env) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    return jsonResponse({ error: "Webhook secret is not configured" }, 500);
  }

  const sig = request.headers.get("X-Razorpay-Signature") || "";
  if (!/^[0-9a-f]{64}$/i.test(sig)) {
    return jsonResponse({ error: "Invalid webhook signature" }, 401);
  }

  const raw = await readBoundedText(request, MAX_WEBHOOK_BODY_BYTES);
  if (!raw.ok) {
    return jsonResponse({ error: raw.error }, 413);
  }
  const rawBody = raw.text;
  const expected = await hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, rawBody);

  if (!timingSafeEqualStr(expected, sig.toLowerCase())) {
    return jsonResponse({ error: "Invalid webhook signature" }, 401);
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Malformed webhook payload" }, 400);
  }

  const rawEventId = request.headers.get("X-Razorpay-Event-Id") || "";
  const eventId = /^[A-Za-z0-9_-]{1,80}$/.test(rawEventId) ? rawEventId : null;

  const paymentEntity = event?.payload?.payment?.entity;
  const orderId = paymentEntity?.order_id;
  const paymentId = paymentEntity?.id;

  if (
    (event?.event === "payment.captured" || event?.event === "order.paid") &&
    typeof orderId === "string" &&
    typeof paymentId === "string"
  ) {
    if (
      paymentEntity.currency !== "INR" ||
      !Number.isInteger(paymentEntity.amount) ||
      paymentEntity.amount % 100 !== 0 ||
      (event.event === "payment.captured" && paymentEntity.status !== "captured")
    ) {
      return jsonResponse({ error: "Invalid payment payload attributes" }, 400);
    }

    const amountInr = paymentEntity.amount / 100;
    try {
      const dbOrder = await supabaseGetOrderByRazorpayId(env, orderId);
      if (!dbOrder) {
        return jsonResponse({ error: "Order not found" }, 404);
      }
      if (eventId && dbOrder.razorpay_event_id === eventId) {
        return jsonResponse({ received: true, duplicate: true }, 200);
      }
      if (dbOrder.amount_inr !== amountInr) {
        return jsonResponse({ error: "Amount mismatch" }, 400);
      }
      if (dbOrder.status === "created") {
        await supabaseMarkOrderPaid(env, orderId, paymentId, amountInr, eventId);
      }
      if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
        const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
        await syncCustomerFromRazorpayOrder(env, orderId, auth).catch(() => { });
      }
    } catch {
      // Return 500 so Razorpay retries the webhook cleanly
      return jsonResponse({ error: "Database persistence failed" }, 500);
    }
  } else if (
    event?.event === "payment.failed" &&
    typeof orderId === "string"
  ) {
    try {
      const dbOrder = await supabaseGetOrderByRazorpayId(env, orderId);
      if (dbOrder && eventId && dbOrder.razorpay_event_id === eventId) {
        return jsonResponse({ received: true, duplicate: true }, 200);
      }
      await supabaseMarkOrderFailed(env, orderId, typeof paymentId === "string" ? paymentId : null, eventId);
    } catch {
      return jsonResponse({ error: "Database persistence failed" }, 500);
    }
  }

  return jsonResponse({ received: true }, 200);
}

// ---------------------------------------------------------------------------
// Admin Order Board (admin.sensori.co.in) — Zero-Trust Cloudflare Access JWT
// ---------------------------------------------------------------------------
const ADMIN_HOST = "admin.sensori.co.in";
const ADMIN_RATE_LIMIT_MAX = 60;
const JWKS_CACHE_TTL_MS = 10 * 60 * 1000;
const JWKS_REFRESH_COOLDOWN_MS = 30 * 1000;
const VALID_ORDER_STATUSES = new Set([
  "created",
  "paid",
  "crafting",
  "dispatched",
  "delivered",
  "failed",
]);
const ADMIN_STATUS_TRANSITIONS = {
  created: [], // Only Razorpay verify/webhook may transition created -> paid | failed
  paid: ["crafting", "dispatched", "delivered"],
  crafting: ["dispatched", "delivered", "paid"],
  dispatched: ["delivered", "crafting"],
  delivered: [], // Terminal state
  failed: [], // Terminal state
};

const ADMIN_BASE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

let jwksCache = { domain: "", keys: [], fetchedAt: 0 };

function adminJson(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...ADMIN_BASE_HEADERS,
      ...extraHeaders,
    },
  });
}

function normalizeTeamDomain(raw) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim().replace(/\/+$/, "");
  try {
    const parsed = new URL(trimmed.startsWith("https://") ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== "https:") return "";
    return parsed.origin;
  } catch {
    return "";
  }
}

function getCookie(request, name) {
  const cookieHeader = request.headers.get("Cookie") || "";
  if (!cookieHeader) return "";
  const prefix = `${name}=`;
  for (const part of cookieHeader.split(";")) {
    const item = part.trim();
    if (item.startsWith(prefix)) {
      return item.slice(prefix.length).trim();
    }
  }
  return "";
}

function base64UrlToUint8Array(input) {
  if (typeof input !== "string" || !/^[A-Za-z0-9_-]+$/.test(input)) {
    throw new Error("Invalid base64url");
  }
  const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
  const bin = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function decodeJwtJson(segment) {
  const bytes = base64UrlToUint8Array(segment);
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function fetchAccessJwks(teamDomain, forceRefresh = false) {
  const now = Date.now();
  const sameDomain = jwksCache.domain === teamDomain;
  if (sameDomain && jwksCache.keys.length > 0) {
    if (!forceRefresh && now - jwksCache.fetchedAt < JWKS_CACHE_TTL_MS) {
      return jwksCache.keys;
    }
    if (forceRefresh && now - jwksCache.fetchedAt < JWKS_REFRESH_COOLDOWN_MS) {
      return jwksCache.keys;
    }
  }

  const res = await fetch(`${teamDomain}/cdn-cgi/access/certs`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error("Unable to fetch Cloudflare Access JWKS");
  }
  const data = await res.json();
  const keys = Array.isArray(data?.keys) ? data.keys : [];
  jwksCache = { domain: teamDomain, keys, fetchedAt: now };
  return keys;
}

async function verifyAccessJwt(request, env) {
  const teamDomain = normalizeTeamDomain(env.CF_ACCESS_TEAM_DOMAIN);
  const aud = typeof env.CF_ACCESS_AUD === "string" ? env.CF_ACCESS_AUD.trim() : "";

  // Fail closed if Access secrets are not configured
  if (!teamDomain || !aud) {
    return {
      ok: false,
      status: 503,
      error: "Admin auth is not configured (set CF_ACCESS_TEAM_DOMAIN and CF_ACCESS_AUD)",
    };
  }

  const token =
    request.headers.get("Cf-Access-Jwt-Assertion") ||
    getCookie(request, "CF_Authorization") ||
    "";

  if (!token) {
    return { ok: false, status: 401, error: "Authentication required" };
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, status: 401, error: "Malformed auth token" };
  }

  let header;
  let payload;
  let sigBytes;
  try {
    header = decodeJwtJson(parts[0]);
    payload = decodeJwtJson(parts[1]);
    sigBytes = base64UrlToUint8Array(parts[2]);
  } catch {
    return { ok: false, status: 401, error: "Invalid auth token encoding" };
  }

  // Strictly require RS256 and kid (blocks alg:none & algorithm confusion)
  if (!header || header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    return { ok: false, status: 401, error: "Unsupported auth token algorithm" };
  }

  if (!payload || typeof payload !== "object") {
    return { ok: false, status: 401, error: "Invalid auth token claims" };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const skewSec = 60;
  if (payload.iss !== teamDomain) {
    return { ok: false, status: 401, error: "Invalid token issuer" };
  }
  const audList = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audList.includes(aud)) {
    return { ok: false, status: 401, error: "Invalid token audience" };
  }
  if (typeof payload.exp !== "number" || nowSec > payload.exp + skewSec) {
    return { ok: false, status: 401, error: "Auth token expired" };
  }
  if (typeof payload.nbf === "number" && nowSec + skewSec < payload.nbf) {
    return { ok: false, status: 401, error: "Auth token not yet valid" };
  }

  let jwk;
  try {
    let keys = await fetchAccessJwks(teamDomain, false);
    jwk = keys.find((k) => k && k.kid === header.kid && k.kty === "RSA");
    if (!jwk) {
      keys = await fetchAccessJwks(teamDomain, true);
      jwk = keys.find((k) => k && k.kid === header.kid && k.kty === "RSA");
    }
  } catch {
    return { ok: false, status: 502, error: "Auth key verification unavailable" };
  }

  if (!jwk) {
    return { ok: false, status: 401, error: "Signing key not found" };
  }

  let validSig = false;
  try {
    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    validSig = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sigBytes, data);
  } catch {
    validSig = false;
  }

  if (!validSig) {
    return { ok: false, status: 401, error: "Invalid token signature" };
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!email) {
    return { ok: false, status: 403, error: "Email claim missing" };
  }

  // Optional second allow-list layer in Worker secrets (comma-separated emails)
  if (typeof env.ADMIN_ALLOWED_EMAILS === "string" && env.ADMIN_ALLOWED_EMAILS.trim()) {
    const allow = new Set(
      env.ADMIN_ALLOWED_EMAILS.split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    );
    if (!allow.has(email)) {
      console.warn(JSON.stringify({ event: "admin_email_denied", email }));
      return { ok: false, status: 403, error: "Account is not authorized for Sensori Admin" };
    }
  }

  return { ok: true, email };
}

async function handleAdminListOrders(env, url) {
  let base;
  try {
    base = requireSupabaseConfig(env);
  } catch {
    return adminJson({ error: "Database is not configured" }, 500);
  }

  const statusParam = (url.searchParams.get("status") || "all").trim().toLowerCase();
  const limitRaw = Number(url.searchParams.get("limit") || 100);
  const limit = Number.isInteger(limitRaw) ? Math.min(Math.max(limitRaw, 1), 200) : 100;

  const filters = [
    "select=id,invoice_id,razorpay_order_id,razorpay_payment_id,status,customer_name,customer_phone,customer_email,delivery_address,pincode,items,amount_inr,created_at,paid_at",
    "order=created_at.desc",
    `limit=${limit}`,
  ];

  if (statusParam !== "all") {
    if (!VALID_ORDER_STATUSES.has(statusParam)) {
      return adminJson({ error: "Invalid status filter" }, 400);
    }
    filters.push(`status=eq.${encodeURIComponent(statusParam)}`);
  }

  const res = await fetch(`${base}/rest/v1/orders?${filters.join("&")}`, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(JSON.stringify({ event: "admin_list_orders_failed", status: res.status, errText }));
    return adminJson({ error: "Failed to load orders" }, 502);
  }

  const orders = await res.json();
  return adminJson({ orders: Array.isArray(orders) ? orders : [] }, 200);
}

async function handleAdminUpdateOrderStatus(request, env, actorEmail) {
  // Defense-in-depth CSRF guards on state-changing admin action
  const origin = request.headers.get("Origin") || "";
  if (origin !== `https://${ADMIN_HOST}`) {
    return adminJson({ error: "Forbidden origin" }, 403);
  }
  if (request.headers.get("X-Requested-With") !== "SensoriAdmin") {
    return adminJson({ error: "Missing CSRF guard header" }, 403);
  }
  if (!isJsonContentType(request)) {
    return adminJson({ error: "Content-Type must be application/json" }, 415);
  }

  const raw = await readBoundedText(request, MAX_API_BODY_BYTES);
  if (!raw.ok) {
    return adminJson({ error: raw.error }, 413);
  }

  let body;
  try {
    body = JSON.parse(raw.text);
  } catch {
    return adminJson({ error: "Invalid JSON payload" }, 400);
  }

  if (!isPlainObject(body)) {
    return adminJson({ error: "Invalid request body" }, 400);
  }

  const { invoice_id, status: nextStatus } = body;
  if (
    typeof invoice_id !== "string" ||
    !/^[A-Za-z0-9-]{4,40}$/.test(invoice_id) ||
    typeof nextStatus !== "string" ||
    !VALID_ORDER_STATUSES.has(nextStatus)
  ) {
    return adminJson({ error: "Invalid invoice_id or status" }, 400);
  }

  let base;
  try {
    base = requireSupabaseConfig(env);
  } catch {
    return adminJson({ error: "Database is not configured" }, 500);
  }

  // Fetch current status to enforce state machine transitions
  const getRes = await fetch(
    `${base}/rest/v1/orders?invoice_id=eq.${encodeURIComponent(invoice_id)}&select=invoice_id,status&limit=1`,
    {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    },
  );
  if (!getRes.ok) {
    return adminJson({ error: "Order lookup failed" }, 502);
  }
  const rows = await getRes.json();
  const current = Array.isArray(rows) && rows.length ? rows[0] : null;
  if (!current) {
    return adminJson({ error: "Order not found" }, 404);
  }

  const allowedNext = ADMIN_STATUS_TRANSITIONS[current.status] || [];
  if (current.status === nextStatus) {
    return adminJson({ ok: true, invoice_id, status: nextStatus, unchanged: true }, 200);
  }
  if (!allowedNext.includes(nextStatus)) {
    return adminJson(
      { error: `Transition from '${current.status}' to '${nextStatus}' is not allowed` },
      409,
    );
  }

  // Optimistic concurrency: only update if status still matches current.status
  const patchRes = await fetch(
    `${base}/rest/v1/orders?invoice_id=eq.${encodeURIComponent(invoice_id)}&status=eq.${encodeURIComponent(current.status)}`,
    {
      method: "PATCH",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({ status: nextStatus }),
    },
  );

  if (!patchRes.ok) {
    const errText = await patchRes.text();
    console.error(JSON.stringify({ event: "admin_status_patch_failed", invoice_id, status: patchRes.status, errText }));
    return adminJson({ error: "Failed to update order status" }, 502);
  }

  const updated = await patchRes.json();
  if (!Array.isArray(updated) || updated.length === 0) {
    return adminJson({ error: "Order was updated concurrently; please refresh" }, 409);
  }

  console.info(
    JSON.stringify({
      event: "admin_status_updated",
      actor: actorEmail,
      invoiceId: invoice_id,
      from: current.status,
      to: nextStatus,
      at: new Date().toISOString(),
    }),
  );

  return adminJson({ ok: true, invoice_id, status: nextStatus }, 200);
}

function escapeHtmlText(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderAdminHtml(actorEmail, nonce) {
  const safeEmail = escapeHtmlText(actorEmail);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>BERRÉ NOIR — Admin Order Board</title>
  <style>
    :root {
      --crimson: #c4111e;
      --crimson-dark: #8f0812;
      --ink: #111111;
      --muted: #5a5a5a;
      --line: #e4e4e4;
      --bg: #f6f6f5;
      --card: #ffffff;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--ink);
      -webkit-font-smoothing: antialiased;
    }
    header {
      background: var(--crimson);
      color: #fff;
      padding: 16px 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      position: sticky;
      top: 0;
      z-index: 20;
      box-shadow: 0 2px 10px rgba(0,0,0,0.12);
    }
    .brand { display: flex; flex-direction: column; }
    .brand h1 { margin: 0; font-size: 18px; letter-spacing: -0.02em; font-weight: 800; }
    .brand span { font-size: 12px; opacity: 0.9; }
    .header-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .actor { font-size: 12px; background: rgba(255,255,255,0.16); padding: 6px 10px; border-radius: 999px; }
    .btn {
      appearance: none;
      border: 1px solid rgba(255,255,255,0.5);
      background: transparent;
      color: #fff;
      padding: 7px 12px;
      border-radius: 999px;
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn:hover { background: rgba(255,255,255,0.16); }
    main { max-width: 1120px; margin: 0 auto; padding: 20px 16px 48px; }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 10px;
      margin-bottom: 16px;
    }
    .stat {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 12px;
      padding: 12px 14px;
    }
    .stat-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); font-weight: 700; }
    .stat-val { font-size: 22px; font-weight: 800; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
    }
    .filters { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip {
      appearance: none;
      border: 1px solid var(--line);
      background: var(--card);
      color: var(--ink);
      padding: 7px 13px;
      border-radius: 999px;
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .chip[aria-pressed="true"] { background: var(--ink); color: #fff; border-color: var(--ink); }
    .search {
      width: 100%;
      max-width: 300px;
      padding: 9px 14px;
      border: 1px solid #d4d4d4;
      border-radius: 999px;
      font: inherit;
      font-size: 13px;
      background: #fff;
      color: var(--ink);
    }
    .banner {
      display: none;
      padding: 10px 14px;
      border-radius: 10px;
      margin-bottom: 14px;
      font-size: 13px;
      font-weight: 600;
      background: #fdecec;
      color: #8f0812;
      border: 1px solid #f4bebe;
    }
    .banner.show { display: block; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 14px; }
    .card {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow: 0 1px 2px rgba(0,0,0,0.03);
    }
    .card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
    .inv { font-weight: 800; font-size: 14px; font-variant-numeric: tabular-nums; }
    .time { font-size: 11px; color: var(--muted); margin-top: 2px; }
    .badge {
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      white-space: nowrap;
    }
    .b-paid { background: #e6f4ea; color: #137333; }
    .b-crafting { background: #fff4e5; color: #b25c00; }
    .b-dispatched { background: #e8f0fe; color: #1967d2; }
    .b-delivered { background: #f1f3f4; color: #3c4043; }
    .b-created { background: #fef7e0; color: #8c6d00; }
    .b-failed { background: #fce8e6; color: #c5221f; }
    .amount { font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; color: var(--crimson-dark); }
    .section-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); margin-bottom: 3px; }
    .meta-block { font-size: 13px; line-height: 1.45; border-top: 1px solid #f0f0f0; padding-top: 8px; }
    .items-list { margin: 0; padding-left: 16px; font-size: 13px; line-height: 1.45; }
    .rzp { font-size: 11px; color: var(--muted); word-break: break-all; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; padding-top: 10px; border-top: 1px solid #f0f0f0; }
    .act-btn {
      appearance: none;
      border: 1px solid var(--line);
      background: #fff;
      color: var(--ink);
      padding: 7px 12px;
      border-radius: 8px;
      font: inherit;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .act-btn.primary { background: var(--crimson); color: #fff; border-color: var(--crimson); }
    .act-btn.primary:hover { background: var(--crimson-dark); }
    .act-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .wa-link {
      display: inline-flex;
      align-items: center;
      text-decoration: none;
      background: #128c7e;
      color: #fff;
      padding: 7px 12px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 700;
    }
    .empty {
      background: var(--card);
      border: 1px dashed #cfcfcf;
      border-radius: 14px;
      padding: 40px 20px;
      text-align: center;
      color: var(--muted);
      font-size: 14px;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <h1>BERRÉ NOIR · Order Board</h1>
      <span>Mumbai Kitchen &amp; Dispatch Admin</span>
    </div>
    <div class="header-actions">
      <span class="actor">${safeEmail}</span>
      <button type="button" class="btn" id="autoBtn">Auto: ON</button>
      <button type="button" class="btn" id="refreshBtn">Refresh</button>
    </div>
  </header>
  <main>
    <div class="banner" id="errorBanner" role="alert"></div>
    <section class="stats" id="stats"></section>
    <section class="controls">
      <div class="filters" id="filters"></div>
      <input type="search" class="search" id="searchInput" placeholder="Search invoice, name, phone, pincode..." autocomplete="off" />
    </section>
    <section id="board"></section>
  </main>
  <script nonce="${nonce}">
    (function () {
      var STATUSES = ["all", "paid", "crafting", "dispatched", "delivered", "created", "failed"];
      var TRANSITIONS = {
        created: [],
        paid: ["crafting", "dispatched", "delivered"],
        crafting: ["dispatched", "delivered", "paid"],
        dispatched: ["delivered", "crafting"],
        delivered: [],
        failed: []
      };
      var LABELS = {
        all: "All",
        paid: "Paid",
        crafting: "Crafting",
        dispatched: "Dispatched",
        delivered: "Delivered",
        created: "Unpaid",
        failed: "Failed"
      };
      var NEXT_LABEL = {
        paid: "Back to Paid",
        crafting: "Mark Crafting",
        dispatched: "Mark Dispatched",
        delivered: "Mark Delivered"
      };

      var state = { orders: [], filter: "all", query: "", auto: true, busyId: null };
      var boardEl = document.getElementById("board");
      var statsEl = document.getElementById("stats");
      var filtersEl = document.getElementById("filters");
      var errorEl = document.getElementById("errorBanner");
      var searchEl = document.getElementById("searchInput");
      var autoBtn = document.getElementById("autoBtn");
      var refreshBtn = document.getElementById("refreshBtn");

      function showError(msg) {
        if (!msg) {
          errorEl.textContent = "";
          errorEl.classList.remove("show");
          return;
        }
        errorEl.textContent = msg;
        errorEl.classList.add("show");
      }

      function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = String(text);
        return node;
      }

      function formatTime(iso) {
        if (!iso) return "";
        try {
          return new Date(iso).toLocaleString("en-IN", {
            day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
          });
        } catch (e) {
          return String(iso);
        }
      }

      function buildWhatsAppUrl(order) {
        var digits = String(order.customer_phone || "").replace(/\\D/g, "");
        if (digits.length === 10) digits = "91" + digits;
        if (!digits || digits.length < 10) return "";
        var statusText = LABELS[order.status] || order.status;
        var msg = "Hi " + (order.customer_name || "") + ", update on your BERRÉ NOIR order " +
          (order.invoice_id || "") + ": Status is now *" + statusText + "*.";
        return "https://wa.me/" + encodeURIComponent(digits) + "?text=" + encodeURIComponent(msg);
      }

      function renderStats() {
        statsEl.textContent = "";
        var counts = { paid: 0, crafting: 0, dispatched: 0, delivered: 0, revenue: 0 };
        state.orders.forEach(function (o) {
          if (counts[o.status] !== undefined) counts[o.status] += 1;
          if (o.status === "paid" || o.status === "crafting" || o.status === "dispatched" || o.status === "delivered") {
            counts.revenue += Number(o.amount_inr || 0);
          }
        });
        [
          ["Paid (New)", counts.paid],
          ["Crafting", counts.crafting],
          ["Dispatched", counts.dispatched],
          ["Delivered", counts.delivered],
          ["Paid Revenue", "₹" + counts.revenue.toLocaleString("en-IN")]
        ].forEach(function (pair) {
          var box = el("div", "stat");
          box.appendChild(el("div", "stat-label", pair[0]));
          box.appendChild(el("div", "stat-val", pair[1]));
          statsEl.appendChild(box);
        });
      }

      function renderFilters() {
        filtersEl.textContent = "";
        STATUSES.forEach(function (st) {
          var btn = el("button", "chip", LABELS[st]);
          btn.type = "button";
          btn.setAttribute("aria-pressed", state.filter === st ? "true" : "false");
          btn.addEventListener("click", function () {
            state.filter = st;
            renderFilters();
            renderBoard();
          });
          filtersEl.appendChild(btn);
        });
      }

      function matchesQuery(order, q) {
        if (!q) return true;
        var hay = [
          order.invoice_id,
          order.customer_name,
          order.customer_phone,
          order.pincode,
          order.delivery_address,
          order.razorpay_order_id,
          order.razorpay_payment_id
        ].join(" ").toLowerCase();
        return q.split(/\\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
      }

      async function updateStatus(invoiceId, nextStatus) {
        state.busyId = invoiceId;
        renderBoard();
        showError("");
        try {
          var res = await fetch("/api/admin/orders/status", {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              "X-Requested-With": "SensoriAdmin"
            },
            body: JSON.stringify({ invoice_id: invoiceId, status: nextStatus })
          });
          var data = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            throw new Error(data.error || "Status update failed");
          }
          await loadOrders();
        } catch (err) {
          showError(err && err.message ? err.message : "Could not update order");
        } finally {
          state.busyId = null;
          renderBoard();
        }
      }

      function renderBoard() {
        boardEl.textContent = "";
        var q = state.query.trim().toLowerCase();
        var filtered = state.orders.filter(function (o) {
          if (state.filter !== "all" && o.status !== state.filter) return false;
          return matchesQuery(o, q);
        });

        if (!filtered.length) {
          boardEl.appendChild(el("div", "empty", "No orders match this view."));
          return;
        }

        var grid = el("div", "grid");
        filtered.forEach(function (order) {
          var card = el("article", "card");

          var top = el("div", "card-top");
          var idWrap = el("div");
          idWrap.appendChild(el("div", "inv", order.invoice_id || "—"));
          idWrap.appendChild(el("div", "time", formatTime(order.paid_at || order.created_at)));
          top.appendChild(idWrap);
          top.appendChild(el("span", "badge b-" + (order.status || "created"), LABELS[order.status] || order.status));
          card.appendChild(top);

          card.appendChild(el("div", "amount", "₹" + Number(order.amount_inr || 0).toLocaleString("en-IN")));

          var itemsBlock = el("div", "meta-block");
          itemsBlock.appendChild(el("div", "section-label", "Items"));
          var ul = el("ul", "items-list");
          var items = Array.isArray(order.items) ? order.items : [];
          items.forEach(function (it) {
            var line = (it.qty || 1) + "× " + (it.flavour || "BERRÉ") +
              " (" + (it.boxSize ? "Box of " + it.boxSize : "Box") + ")" +
              (it.includeMixNuts ? " + Mix Nuts" : "");
            ul.appendChild(el("li", "", line));
          });
          if (!items.length) ul.appendChild(el("li", "", "No item details"));
          itemsBlock.appendChild(ul);
          card.appendChild(itemsBlock);

          var custBlock = el("div", "meta-block");
          custBlock.appendChild(el("div", "section-label", "Customer & Delivery"));
          custBlock.appendChild(el("div", "", (order.customer_name || "") + " · " + (order.customer_phone || "")));
          custBlock.appendChild(el("div", "", (order.delivery_address || "") + (order.pincode ? " — " + order.pincode : "")));
          if (order.customer_email) custBlock.appendChild(el("div", "time", order.customer_email));
          card.appendChild(custBlock);

          if (order.razorpay_payment_id || order.razorpay_order_id) {
            var rzp = el("div", "rzp", "RZP: " + (order.razorpay_payment_id || "—") + " · " + (order.razorpay_order_id || "—"));
            card.appendChild(rzp);
          }

          var actions = el("div", "actions");
          var nextOptions = TRANSITIONS[order.status] || [];
          nextOptions.forEach(function (nextSt, idx) {
            var btn = el("button", "act-btn" + (idx === 0 ? " primary" : ""), NEXT_LABEL[nextSt] || nextSt);
            btn.type = "button";
            btn.disabled = state.busyId === order.invoice_id;
            btn.addEventListener("click", function () { updateStatus(order.invoice_id, nextSt); });
            actions.appendChild(btn);
          });
          var waUrl = buildWhatsAppUrl(order);
          if (waUrl) {
            var wa = el("a", "wa-link", "WhatsApp");
            wa.href = waUrl;
            wa.target = "_blank";
            wa.rel = "noopener noreferrer";
            actions.appendChild(wa);
          }
          card.appendChild(actions);
          grid.appendChild(card);
        });

        boardEl.appendChild(grid);
      }

      async function loadOrders() {
        try {
          var res = await fetch("/api/admin/orders?limit=150", {
            headers: { Accept: "application/json" }
          });
          var data = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            throw new Error(data.error || "Failed to load orders (" + res.status + ")");
          }
          showError("");
          state.orders = Array.isArray(data.orders) ? data.orders : [];
          renderStats();
          renderBoard();
        } catch (err) {
          showError(err && err.message ? err.message : "Could not load orders");
        }
      }

      searchEl.addEventListener("input", function (e) {
        state.query = e.target.value || "";
        renderBoard();
      });
      refreshBtn.addEventListener("click", loadOrders);
      autoBtn.addEventListener("click", function () {
        state.auto = !state.auto;
        autoBtn.textContent = "Auto: " + (state.auto ? "ON" : "OFF");
      });

      renderFilters();
      loadOrders();
      window.setInterval(function () {
        if (state.auto && !document.hidden && !state.busyId) {
          loadOrders();
        }
      }, 30000);
    })();
  </script>
</body>
</html>`;
}

async function handleAdminRequest(request, env, url, cleanPath) {
  if (!(await checkRateLimit(request, env, "admin-api", ADMIN_RATE_LIMIT_MAX))) {
    return adminJson({ error: "Too many requests" }, 429, { "Retry-After": "60" });
  }

  const auth = await verifyAccessJwt(request, env);
  if (!auth.ok) {
    if (cleanPath.startsWith("/api/")) {
      return adminJson({ error: auth.error }, auth.status);
    }
    return new Response(
      `<!doctype html><html><head><meta charset="utf-8"><title>Access Denied</title></head><body style="font-family:Inter,sans-serif;padding:48px;max-width:520px;margin:0 auto;"><h1>${escapeHtmlText(String(auth.status))} · Unauthorized</h1><p>${escapeHtmlText(auth.error)}</p></body></html>`,
      {
        status: auth.status,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          ...ADMIN_BASE_HEADERS,
        },
      },
    );
  }

  if (cleanPath === "/api/admin/orders") {
    if (request.method !== "GET") {
      return adminJson({ error: "Method not allowed" }, 405);
    }
    return handleAdminListOrders(env, url);
  }

  if (cleanPath === "/api/admin/orders/status") {
    if (request.method !== "PATCH") {
      return adminJson({ error: "Method not allowed" }, 405);
    }
    return handleAdminUpdateOrderStatus(request, env, auth.email);
  }

  if (cleanPath.startsWith("/api/")) {
    return adminJson({ error: "Not found" }, 404);
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: ADMIN_BASE_HEADERS });
  }

  const nonce = crypto.randomUUID().replace(/-/g, "");
  const csp =
    `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none';`;

  return new Response(renderAdminHtml(auth.email, nonce), {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": csp,
      ...ADMIN_BASE_HEADERS,
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cleanPath = normalizePath(url.pathname);

    // 0. Zero-Trust Admin Order Board (strictly isolated to admin.sensori.co.in)
    if (url.hostname === ADMIN_HOST) {
      return handleAdminRequest(request, env, url, cleanPath);
    }
    if (cleanPath.startsWith("/api/admin/")) {
      return jsonResponse({ error: "Not found" }, 404);
    }

    // 1. Razorpay + Supabase API Routes
    if (cleanPath.startsWith("/api/razorpay/")) {
      // Webhook is server-to-server (no browser Origin)
      if (cleanPath === "/api/razorpay/webhook") {
        if (request.method !== "POST") {
          return jsonResponse({ error: "Method not allowed" }, 405);
        }
        return handleWebhook(request, env);
      }

      // Magic Checkout server-to-server endpoints (no auth required per Razorpay docs)
      if (cleanPath === "/api/razorpay/shipping-info") {
        if (request.method !== "POST") {
          return jsonResponse({ error: "Method not allowed" }, 405);
        }
        if (!(await checkRateLimit(request, env, "magic-shipping", 120))) {
          return jsonResponse({ error: "Too many requests" }, 429, { "Retry-After": "60" });
        }
        return handleShippingInfo(request);
      }
      if (cleanPath === "/api/razorpay/get-promotions") {
        if (request.method !== "POST") {
          return jsonResponse({ error: "Method not allowed" }, 405);
        }
        if (!(await checkRateLimit(request, env, "magic-promo", 120))) {
          return jsonResponse({ error: "Too many requests" }, 429, { "Retry-After": "60" });
        }
        return handleGetPromotions(request);
      }
      if (cleanPath === "/api/razorpay/apply-promotions") {
        if (request.method !== "POST") {
          return jsonResponse({ error: "Method not allowed" }, 405);
        }
        if (!(await checkRateLimit(request, env, "magic-promo", 120))) {
          return jsonResponse({ error: "Too many requests" }, 429, { "Retry-After": "60" });
        }
        return handleApplyPromotions(request);
      }

      // Enforce strict Origin on browser-initiated checkout endpoints
      const origin = isAllowedOrigin(request, env);
      if (!origin) {
        return jsonResponse({ error: "Forbidden origin" }, 403);
      }

      if (request.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: { ...SECURITY_HEADERS, ...corsHeadersForOrigin(origin) },
        });
      }
      if (request.method !== "POST") {
        return jsonResponse({ error: "Method not allowed" }, 405, corsHeadersForOrigin(origin));
      }
      if (cleanPath === "/api/razorpay/create-order") {
        if (!(await checkRateLimit(request, env, "create-order"))) {
          return jsonResponse(
            { error: "Too many order attempts. Please wait a minute and try again." },
            429,
            { ...corsHeadersForOrigin(origin), "Retry-After": "60" },
          );
        }
        return handleCreateOrder(request, env, origin);
      }
      if (cleanPath === "/api/razorpay/verify") {
        if (!(await checkRateLimit(request, env, "verify"))) {
          return jsonResponse(
            { verified: false, error: "Too many requests. Please wait a minute." },
            429,
            { ...corsHeadersForOrigin(origin), "Retry-After": "60" },
          );
        }
        return handleVerifyPayment(request, env, origin);
      }
      return jsonResponse({ error: "Not found" }, 404, corsHeadersForOrigin(origin));
    }

    // 2. AI Edge Router & Static Discovery
    const ua = request.headers.get("user-agent") || "";
    const bot = isAiBot(ua);
    const isAgentHost =
      url.hostname === "agent.sensori.co.in" || url.hostname === "agents.sensori.co.in";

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

    if (!bot && (isAgentHost || cleanPath === "/ai" || cleanPath.startsWith("/ai/"))) {
      return Response.redirect("https://www.sensori.co.in/", 301);
    }

    // Explicit loop guard: pass through internal mirror subrequests directly
    if (
      request.headers.get("X-Sensori-Internal") === "1" ||
      (cleanPath.startsWith("/ai/") && cleanPath.endsWith(".html"))
    ) {
      return fetch(request);
    }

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
        headers: {
          "User-Agent": "Sensori-AI-Mirror-Fetch/1.0",
          "X-Sensori-Internal": "1",
        },
      });
      const headers = new Headers(res.headers);
      Object.entries(SECURITY_HEADERS).forEach(([k, v]) => headers.set(k, v));
      headers.set("X-AI-Router", "served-static-mirror");
      headers.set("Vary", "User-Agent");
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers,
      });
    }

    // 3. Default: Human React/Vite Storefront with security headers
    const originRes = await fetch(request);
    const outHeaders = new Headers(originRes.headers);
    Object.entries(SECURITY_HEADERS).forEach(([k, v]) => outHeaders.set(k, v));
    return new Response(originRes.body, {
      status: originRes.status,
      statusText: originRes.statusText,
      headers: outHeaders,
    });
  },
};
