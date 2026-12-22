export type AnalyticsItem = {
  id: string;
  name: string;
  variant?: string;
  price: number;
  quantity: number;
};

type AnalyticsWindow = Window & {
  fbq?: (...args: unknown[]) => void;
  gtag?: (...args: unknown[]) => void;
  dataLayer?: Record<string, unknown>[];
};

function getWin(): AnalyticsWindow | null {
  return typeof window !== "undefined" ? (window as AnalyticsWindow) : null;
}

function toGa4Items(items: AnalyticsItem[]) {
  return items.map((it) => ({
    item_id: it.id,
    item_name: it.name,
    item_variant: it.variant,
    price: it.price,
    quantity: it.quantity,
  }));
}

export function trackAddToCart(item: AnalyticsItem) {
  const win = getWin();
  if (!win) return;
  const value = item.price * item.quantity;

  try {
    win.fbq?.("track", "AddToCart", {
      content_ids: [item.id],
      content_name: item.name,
      content_type: "product",
      value,
      currency: "INR",
    });
    win.gtag?.("event", "add_to_cart", {
      currency: "INR",
      value,
      items: toGa4Items([item]),
    });
    win.dataLayer?.push({
      event: "add_to_cart",
      ecommerce: { currency: "INR", value, items: toGa4Items([item]) },
    });
  } catch {
    // Never break storefront UX if analytics is blocked
  }
}

export function trackInitiateCheckout(items: AnalyticsItem[], totalInr: number) {
  const win = getWin();
  if (!win) return;
  const numItems = items.reduce((sum, it) => sum + it.quantity, 0);

  try {
    win.fbq?.("track", "InitiateCheckout", {
      content_ids: items.map((it) => it.id),
      content_type: "product",
      num_items: numItems,
      value: totalInr,
      currency: "INR",
    });
    win.gtag?.("event", "begin_checkout", {
      currency: "INR",
      value: totalInr,
      items: toGa4Items(items),
    });
    win.dataLayer?.push({
      event: "begin_checkout",
      ecommerce: { currency: "INR", value: totalInr, items: toGa4Items(items) },
    });
  } catch {
    // Never break checkout UX if analytics is blocked
  }
}

export function trackPurchase(
  transactionId: string,
  items: AnalyticsItem[],
  totalInr: number,
  paymentId?: string,
) {
  const win = getWin();
  if (!win) return;
  const numItems = items.reduce((sum, it) => sum + it.quantity, 0);

  try {
    win.fbq?.("track", "Purchase", {
      content_ids: items.map((it) => it.id),
      content_type: "product",
      num_items: numItems,
      value: totalInr,
      currency: "INR",
      order_id: transactionId,
    });
    win.gtag?.("event", "purchase", {
      transaction_id: transactionId,
      currency: "INR",
      value: totalInr,
      ...(paymentId ? { payment_type: "razorpay" } : {}),
      items: toGa4Items(items),
    });
    win.dataLayer?.push({
      event: "purchase",
      ecommerce: {
        transaction_id: transactionId,
        currency: "INR",
        value: totalInr,
        items: toGa4Items(items),
      },
    });
  } catch {
    // Never break post-payment confirmation if analytics is blocked
  }
}

export function trackWhatsAppOrder(
  invoiceId: string,
  items: AnalyticsItem[],
  totalInr: number,
) {
  const win = getWin();
  if (!win) return;

  try {
    win.fbq?.("track", "Contact", {
      content_name: "WhatsApp Order",
      value: totalInr,
      currency: "INR",
      order_id: invoiceId,
    });
    win.gtag?.("event", "generate_lead", {
      currency: "INR",
      value: totalInr,
      lead_source: "whatsapp",
      items: toGa4Items(items),
    });
    win.dataLayer?.push({
      event: "whatsapp_order",
      invoice_id: invoiceId,
      value: totalInr,
      currency: "INR",
    });
  } catch {
    // Never break WhatsApp handoff if analytics is blocked
  }
}
