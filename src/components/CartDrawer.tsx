"use client";

import * as React from "react";
import {
  trackInitiateCheckout,
  trackPurchase,
  trackWhatsAppOrder,
} from "@/lib/analytics";

export type CartDrawerItem = {
  id: string;
  boxLabel: string;
  flavour: string;
  nuts: string[];
  unitPrice: number;
  qty: number;
  image?: string;
};

const FLAVOUR_THUMB: Record<string, string> = {
  "THE BERRÉ DONUT": "/assets/product-berre-donut-six.png",
  "THE ORIGINAL BERRÉ": "/assets/product-original-berre.png",
  "MIDNIGHT NOIR": "/assets/product-midnight-noir.png",
};

type CartDrawerProps = {
  open: boolean;
  onClose: () => void;
  items: CartDrawerItem[];
  onRemoveItem: (id: string) => void;
  onUpdateQty: (id: string, delta: number) => void;
};

const HERO_RED = "#8f0812";
const RAZORPAY_BLUE = "#3395FF";
const RAZORPAY_NAVY = "#072654";
const WHATSAPP_NUMBER = "918356918580";

function RazorpayMark({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path d="M14.5 2L8.2 13.4l4.1 1.7L9.8 22 19 8.7l-4.5-1.9L14.5 2z" fill="currentColor" />
      <path d="M5.2 19.6L9.7 9.9l3.1 1.3-3.5 8.4H5.2z" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

/** Mumbai pincodes: 400001 to 400107 */
export function isValidMumbaiPincode(pin: string): boolean {
  const cleaned = pin.trim();
  if (!/^\d{6}$/.test(cleaned)) return false;
  const num = Number(cleaned);
  return num >= 400001 && num <= 400107;
}

export function CartDrawer({
  open,
  onClose,
  items,
  onRemoveItem,
  onUpdateQty,
}: CartDrawerProps) {
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [pincode, setPincode] = React.useState("");
  const [orderSent, setOrderSent] = React.useState(false);
  const [paying, setPaying] = React.useState(false);
  const [paymentId, setPaymentId] = React.useState<string | null>(null);
  const [paymentError, setPaymentError] = React.useState<string | null>(null);
  const [invoiceId, setInvoiceId] = React.useState(
    () => `BN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
  );
  const payingRef = React.useRef(false);

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const totalCount = items.reduce((sum, item) => sum + item.qty, 0);

  const pinTrimmed = pincode.trim();
  const pinHas6Digits = /^\d{6}$/.test(pinTrimmed);
  const pinValid = isValidMumbaiPincode(pinTrimmed);

  const formReady =
    items.length > 0 &&
    name.trim().length > 1 &&
    phone.trim().length >= 8 &&
    address.trim().length > 5 &&
    pinValid;

  const whatsAppMessage = React.useMemo(() => {
    const itemLines = items.map((item, idx) => {
      const nutsText = item.nuts.length ? ` + ${item.nuts.join(", ")}` : "";
      return `${idx + 1}. ${item.boxLabel} — ${item.flavour}${nutsText} × ${item.qty} = ₹${(
        item.unitPrice * item.qty
      ).toLocaleString("en-IN")}`;
    });

    return [
      `*BERRÉ NOIR by Sensori — Order Invoice*`,
      `Invoice No: ${invoiceId}`,
      ``,
      `*Order Items:*`,
      ...itemLines,
      ``,
      `*Total Payable:* ₹${subtotal.toLocaleString("en-IN")}`,
      `*Delivery:* Mumbai (Within 2 Days · On-Demand Fresh Batch)`,
      ``,
      `*Customer & Delivery Address:*`,
      `Name: ${name.trim() || "-"}`,
      `Phone: ${phone.trim() || "-"}`,
      `Address: ${address.trim() || "-"}`,
      `Pincode: ${pinTrimmed || "-"} (Mumbai Verified)`,
      ``,
      paymentId
        ? `Payment Status: PAID ONLINE (Razorpay ID: ${paymentId})`
        : `Status: Awaiting WhatsApp Order Confirmation`,
    ].join("\n");
  }, [items, invoiceId, subtotal, name, phone, address, pinTrimmed, paymentId]);

  const handleRazorpayPay = async () => {
    if (!formReady || payingRef.current || paymentId) return;
    payingRef.current = true;
    setPaymentError(null);
    setPaying(true);

    const analyticsItems = items.map((it) => ({
      id: it.id,
      name: `${it.boxLabel} — ${it.flavour}${it.nuts.length ? ` + ${it.nuts.join(", ")}` : ""}`,
      variant: it.flavour,
      price: it.unitPrice,
      quantity: it.qty,
    }));
    trackInitiateCheckout(analyticsItems, subtotal);

    try {
      const res = await fetch("/api/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((it) => ({
            boxLabel: it.boxLabel,
            flavour: it.flavour,
            nuts: it.nuts,
            qty: it.qty,
          })),
          customerName: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          pincode: pinTrimmed,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.orderId) {
        throw new Error(data.error || "Unable to start Razorpay checkout.");
      }

      if (typeof data.invoiceId === "string" && data.invoiceId) {
        setInvoiceId(data.invoiceId);
      }

      const RazorpayCtor = (
        window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => {
            open: () => void;
            on: (event: string, callback: (res: unknown) => void) => void;
          };
        }
      ).Razorpay;

      if (!RazorpayCtor) {
        throw new Error("Razorpay checkout script is still loading. Please try again.");
      }

      const activeInvoice = data.invoiceId || invoiceId;
      const publicKeyId =
        data.keyId || (import.meta.env.VITE_RAZORPAY_KEY_ID as string | undefined);
      if (!publicKeyId) {
        throw new Error("Razorpay key is not configured.");
      }

      const rzp = new RazorpayCtor({
        key: publicKeyId,
        amount: data.amount,
        currency: data.currency || "INR",
        name: "BERRÉ NOIR by Sensori",
        description: `Order ${activeInvoice} · Mumbai 2-Day Delivery`,
        order_id: data.orderId,
        prefill: {
          name: name.trim(),
          contact: phone.trim(),
          email: email.trim() || undefined,
        },
        notes: {
          invoice_id: activeInvoice,
          pincode: pinTrimmed,
          address: address.trim(),
        },
        theme: {
          color: RAZORPAY_BLUE,
          backdrop_color: "rgba(7, 38, 84, 0.55)",
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch("/api/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(response),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.verified) {
              throw new Error(verifyData.error || "Payment verification failed.");
            }
            const verifiedInvoice =
              typeof verifyData.invoiceId === "string" && verifyData.invoiceId
                ? verifyData.invoiceId
                : activeInvoice;
            setInvoiceId(verifiedInvoice);
            if (verifyData.customer) {
              if (verifyData.customer.name) setName(verifyData.customer.name);
              if (verifyData.customer.phone) setPhone(verifyData.customer.phone);
              if (verifyData.customer.email) setEmail(verifyData.customer.email);
              if (verifyData.customer.address) setAddress(verifyData.customer.address);
              if (verifyData.customer.pincode) setPincode(verifyData.customer.pincode);
            }
            trackPurchase(verifiedInvoice, analyticsItems, subtotal, verifyData.paymentId);
            setPaymentId(verifyData.paymentId);
            setOrderSent(true);
          } catch (err) {
            setPaymentError(err instanceof Error ? err.message : "Verification failed.");
          } finally {
            payingRef.current = false;
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            payingRef.current = false;
            setPaying(false);
            setPaymentError((prev) =>
              prev ? prev : "Payment cancelled. Your bag is saved — you can try again anytime.",
            );
          },
        },
      });

      rzp.on("payment.failed", (failure: unknown) => {
        const errObj = (failure as { error?: { description?: string; reason?: string } })?.error;
        const msg =
          errObj?.description ||
          errObj?.reason ||
          "Payment failed. Please try another payment method.";
        setPaymentError(msg);
        payingRef.current = false;
        setPaying(false);
      });

      rzp.open();
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Payment could not be started.");
      payingRef.current = false;
      setPaying(false);
    }
  };

  const whatsAppHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    whatsAppMessage,
  )}`;

  const handlePrintInvoice = () => {
    const win = window.open("", "_blank", "width=680,height=820");
    if (!win) return;
    win.opener = null;

    const doc = win.document;
    doc.title = `Invoice ${invoiceId}`;

    const body = doc.body;
    body.setAttribute(
      "style",
      "font-family:system-ui,sans-serif;padding:32px;color:#121010;max-width:600px;margin:0 auto",
    );

    const h2 = doc.createElement("h2");
    h2.setAttribute("style", "margin:0 0 4px;color:#8f0812");
    h2.textContent = "BERRÉ NOIR by Sensori";
    body.appendChild(h2);

    const sub = doc.createElement("p");
    sub.setAttribute("style", "margin:0 0 20px;font-size:13px;color:#555");
    sub.textContent = `Order Invoice · ${invoiceId} · ${new Date().toLocaleDateString("en-IN")}`;
    body.appendChild(sub);

    const cust = doc.createElement("p");
    cust.setAttribute("style", "font-size:13px;line-height:1.6;white-space:pre-line");
    cust.textContent = [
      `Customer: ${name.trim()}`,
      `Phone: ${phone.trim()}`,
      ...(email.trim() ? [`Email: ${email.trim()}`] : []),
      `Delivery Address: ${address.trim()}, Mumbai ${pinTrimmed}`,
    ].join("\n");
    body.appendChild(cust);

    const table = doc.createElement("table");
    table.setAttribute("style", "width:100%;border-collapse:collapse;margin:20px 0;font-size:13px");

    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    for (const [label, align] of [
      ["Item", "left"],
      ["Qty", "center"],
      ["Amount", "right"],
    ] as const) {
      const th = doc.createElement("th");
      th.setAttribute("style", `text-align:${align};padding:8px;border-bottom:2px solid #121010`);
      th.textContent = label;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    for (const it of items) {
      const tr = doc.createElement("tr");
      const tdItem = doc.createElement("td");
      tdItem.setAttribute("style", "padding:8px;border-bottom:1px solid #eee");
      tdItem.textContent = `${it.boxLabel} — ${it.flavour}${
        it.nuts.length ? ` (+ ${it.nuts.join(", ")})` : ""
      }`;

      const tdQty = doc.createElement("td");
      tdQty.setAttribute("style", "padding:8px;border-bottom:1px solid #eee;text-align:center");
      tdQty.textContent = String(it.qty);

      const tdAmt = doc.createElement("td");
      tdAmt.setAttribute("style", "padding:8px;border-bottom:1px solid #eee;text-align:right");
      tdAmt.textContent = `₹${(it.unitPrice * it.qty).toLocaleString("en-IN")}`;

      tr.append(tdItem, tdQty, tdAmt);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    body.appendChild(table);

    const totalEl = doc.createElement("p");
    totalEl.setAttribute("style", "text-align:right;font-size:16px;font-weight:700");
    totalEl.textContent = `Total: ₹${subtotal.toLocaleString("en-IN")}`;
    body.appendChild(totalEl);

    const footer = doc.createElement("p");
    footer.setAttribute("style", "font-size:12px;color:#555;border-top:1px solid #eee;padding-top:12px");
    footer.textContent = `${
      paymentId ? `Paid Online (Razorpay ID: ${paymentId})` : "Confirmed via WhatsApp"
    } · Delivery within 2 days across Mumbai.`;
    body.appendChild(footer);

    win.focus();
    win.print();
  };

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const freeDeliveryThreshold = 799;
  const remainingForPerk = Math.max(0, freeDeliveryThreshold - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / freeDeliveryThreshold) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Your Order Cart and Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="relative flex h-full w-full max-w-[460px] flex-col bg-white text-[#231915] shadow-2xl">
        {/* Editorial Header (CART (n) + Close) */}
        <div className="flex items-start justify-between px-6 pt-5 pb-3">
          <div className="flex items-start gap-1">
            <h3
              style={{ fontFamily: "var(--font-display)" }}
              className="m-0 text-[2.15rem] leading-none font-normal tracking-[-0.03em] text-[#231915]"
            >
              CART
            </h3>
            <span className="mt-0.5 text-xs font-medium text-[#231915]/75">
              ({totalCount})
            </span>
          </div>
          <button
            type="button"
            aria-label="Close cart drawer"
            onClick={onClose}
            className="cursor-pointer border-0 bg-transparent px-1 py-1 text-xs font-medium text-[#231915]/80 transition-colors hover:text-[#8f0812]"
          >
            Close
          </button>
        </div>

        {/* Free Delivery Progress Bar */}
        {items.length > 0 && (
          <div className="px-6 pb-4">
            <p className="m-0 mb-2 text-center text-xs text-[#231915]/85">
              {remainingForPerk === 0
                ? "Free Mumbai 2-day fresh dispatch unlocked!"
                : `You are only ₹${remainingForPerk.toLocaleString("en-IN")} away from free Mumbai delivery!`}
            </p>
            <div className="h-[5px] w-full overflow-hidden rounded-full bg-[#e8e6e3]">
              <div
                className="h-full rounded-full bg-[#231915] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {items.length === 0 ? (
            <div className="py-20 text-center text-sm text-[#231915]/55">
              Your cart is empty. Select a box and flavour to begin.
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* 1. Cart Product Cards (Reference Style) */}
              <ul className="m-0 flex flex-col gap-3 p-0 list-none">
                {items.map((item) => {
                  const thumb = item.image || FLAVOUR_THUMB[item.flavour] || "/assets/product-berre-donut-six.png";
                  return (
                    <li
                      key={item.id}
                      className="flex items-stretch gap-3.5 bg-[#f4f3f1] p-3"
                    >
                      <div
                        style={{
                          background:
                            "radial-gradient(circle at 50% 42%, #c4111e 0%, #8f0812 58%, #450208 100%)",
                        }}
                        className="flex h-[96px] w-[96px] shrink-0 items-center justify-center overflow-hidden p-2"
                      >
                        <img
                          src={thumb}
                          alt={`${item.flavour} ${item.boxLabel}`}
                          className="h-full w-full object-contain drop-shadow-md"
                        />
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-medium leading-snug text-[#231915]">
                              {item.flavour}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#231915]/60">
                              {item.boxLabel} · Bite-Size Donut
                              {item.nuts.length ? ` · + ${item.nuts.join(", ")}` : ""}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-[11px] text-[#231915]/45 transition-colors hover:text-[#8f0812]"
                          >
                            Remove
                          </button>
                        </div>

                        <div className="mt-3 flex items-end justify-between gap-2">
                          <span
                            style={{ color: HERO_RED }}
                            className="text-xs font-semibold"
                          >
                            ₹{(item.unitPrice * item.qty).toLocaleString("en-IN")}
                          </span>

                          <div className="inline-flex items-center gap-2 border border-[#231915]/20 bg-white px-2 py-1 text-[11px] text-[#231915]">
                            <span className="text-[#231915]/65">Qty</span>
                            <button
                              type="button"
                              aria-label="Decrease item quantity"
                              disabled={paying || Boolean(paymentId)}
                              onClick={() => onUpdateQty(item.id, -1)}
                              className="cursor-pointer border-0 bg-transparent px-0.5 font-semibold text-[#231915] hover:text-[#8f0812] disabled:opacity-40"
                            >
                              −
                            </button>
                            <span className="min-w-[14px] text-center font-semibold">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase item quantity"
                              disabled={paying || Boolean(paymentId)}
                              onClick={() => onUpdateQty(item.id, 1)}
                              className="cursor-pointer border-0 bg-transparent px-0.5 font-semibold text-[#231915] hover:text-[#8f0812] disabled:opacity-40"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* 2. Mumbai Delivery Details */}
              <div className="border-t border-[#231915]/12 pt-4">
                <span className="mb-2.5 block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#231915]">
                  Delivery Details · Mumbai Only
                </span>

                <div className="grid grid-cols-1 gap-2">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Full Name *"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full border border-[#231915]/20 bg-white px-3 py-2 text-xs text-[#231915] outline-none placeholder:text-[#231915]/40 focus:border-[#231915]"
                    />
                    <input
                      type="tel"
                      placeholder="WhatsApp / Phone *"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full border border-[#231915]/20 bg-white px-3 py-2 text-xs text-[#231915] outline-none placeholder:text-[#231915]/40 focus:border-[#231915]"
                    />
                  </div>

                  <input
                    type="email"
                    placeholder="Email (optional, for receipt)"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-[#231915]/20 bg-white px-3 py-2 text-xs text-[#231915] outline-none placeholder:text-[#231915]/40 focus:border-[#231915]"
                  />

                  <textarea
                    rows={2}
                    placeholder="Flat / Building / Street / Landmark *"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full resize-none border border-[#231915]/20 bg-white px-3 py-2 text-xs text-[#231915] outline-none placeholder:text-[#231915]/40 focus:border-[#231915]"
                  />

                  <div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Mumbai Pincode (400001–400107) *"
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        className="w-full border border-[#231915]/20 bg-white px-3 py-2 text-xs text-[#231915] outline-none placeholder:text-[#231915]/40 focus:border-[#231915]"
                      />
                      <span
                        className={`shrink-0 border px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.06em] ${
                          !pinHas6Digits
                            ? "border-[#231915]/15 text-[#231915]/45"
                            : pinValid
                              ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                              : "border-[#8f0812]/30 bg-[#8f0812]/5 text-[#8f0812]"
                        }`}
                      >
                        {!pinHas6Digits ? "6 Digits" : pinValid ? "Mumbai ✓" : "Invalid"}
                      </span>
                    </div>
                    {pinHas6Digits && !pinValid && (
                      <p style={{ color: HERO_RED }} className="mt-1 mb-0 text-[11px] font-medium">
                        Currently delivering only within Mumbai (pincodes 400001–400107).
                      </p>
                    )}
                    {pinValid && (
                      <p className="mt-1 mb-0 text-[11px] font-medium text-emerald-800">
                        ✓ Pincode {pinTrimmed} verified for 2-day fresh Mumbai dispatch.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. ORDER SUMMARY (Editorial Hairlines) */}
              <div>
                <div className="flex items-center justify-between pb-2">
                  <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#231915]">
                    Order Summary
                  </span>
                  <span className="text-[10px] font-semibold text-[#231915]/55">
                    {invoiceId}
                  </span>
                </div>

                <div className="border-t border-[#231915]/25 py-2.5 text-xs">
                  <div className="flex items-center justify-between text-[#231915]/85">
                    <span>
                      Subtotal ({totalCount} {totalCount === 1 ? "Item" : "Items"})
                    </span>
                    <span>₹{subtotal.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[#231915]/65">
                    <span>Mumbai Delivery (2 Days)</span>
                    <span>Free</span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#231915]/15 pt-2.5 text-sm font-medium text-[#231915]">
                  <span>Cart Total</span>
                  <span>₹{subtotal.toLocaleString("en-IN")}</span>
                </div>

                {(paymentId || orderSent) && (
                  <div className="mt-2.5 flex items-center justify-between border-t border-[#231915]/10 pt-2 text-[10px] font-semibold uppercase tracking-[0.1em]">
                    <span style={{ color: paymentId ? "#15803d" : HERO_RED }}>
                      {paymentId
                        ? `Paid Online · ${paymentId}`
                        : "Confirmed via WhatsApp"}
                    </span>
                    <span className="text-[#231915]/55">2. Crafted Fresh · 3. 2-Day Dispatch</span>
                  </div>
                )}
              </div>

              {/* 4. Checkout CTA — Official Razorpay Theme */}
              <div className="flex flex-col gap-2.5">
                <div className="overflow-hidden border border-[#3395FF]/35 bg-white">
                  <div className="flex items-center justify-between border-b border-[#3395FF]/20 bg-[#F0F7FF] px-3.5 py-2">
                    <div className="flex items-center gap-1.5" style={{ color: RAZORPAY_NAVY }}>
                      <RazorpayMark className="h-3.5 w-3.5 text-[#3395FF]" />
                      <span className="text-[11px] font-extrabold tracking-[-0.01em]">
                        Razorpay
                      </span>
                      <span className="rounded bg-[#3395FF]/15 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.06em] uppercase text-[#0B5CC4]">
                        Secured
                      </span>
                    </div>
                    <span className="text-[10px] font-medium text-[#072654]/70">
                      UPI · Cards · Netbanking
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!formReady || paying || Boolean(paymentId)}
                    onClick={handleRazorpayPay}
                    style={{
                      backgroundColor: paymentId
                        ? "#15803d"
                        : formReady
                          ? "#231915"
                          : "rgba(35,25,21,0.28)",
                    }}
                    className={`flex w-full items-center justify-center gap-2 px-4 py-3.5 text-xs font-semibold tracking-[0.04em] text-white transition-opacity ${
                      formReady && !paying && !paymentId
                        ? "cursor-pointer hover:opacity-92"
                        : "cursor-not-allowed"
                    }`}
                  >
                    {!paymentId && <RazorpayMark className="h-3.5 w-3.5 text-[#3395FF]" />}
                    <span>
                      {paymentId
                        ? `Payment Confirmed (${paymentId}) ✓`
                        : paying
                          ? "Opening Razorpay..."
                          : formReady
                            ? `Checkout · ₹${subtotal.toLocaleString("en-IN")}`
                            : "Enter Address & Mumbai Pincode"}
                    </span>
                  </button>
                </div>

                {paymentError && (
                  <p style={{ color: HERO_RED }} className="m-0 text-center text-[11px] font-medium">
                    {paymentError}
                  </p>
                )}

                <p className="m-0 text-center text-[10px] text-[#231915]/55">
                  Delivery included across Mumbai · 256-bit SSL via Razorpay
                </p>

                <a
                  href={formReady ? whatsAppHref : undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (!formReady) {
                      e.preventDefault();
                      return;
                    }
                    trackWhatsAppOrder(
                      invoiceId,
                      items.map((it) => ({
                        id: it.id,
                        name: `${it.boxLabel} — ${it.flavour}`,
                        variant: it.flavour,
                        price: it.unitPrice,
                        quantity: it.qty,
                      })),
                      subtotal,
                    );
                    setOrderSent(true);
                  }}
                  className={`inline-flex w-full items-center justify-center border border-[#231915]/25 bg-white px-4 py-2.5 text-center text-xs font-semibold tracking-[0.06em] uppercase text-[#231915] transition-colors ${
                    formReady
                      ? "cursor-pointer hover:border-[#8f0812] hover:bg-[#8f0812] hover:text-white"
                      : "cursor-not-allowed opacity-45"
                  }`}
                >
                  {orderSent
                    ? "Order Sent on WhatsApp ✓"
                    : "Send Order on WhatsApp →"}
                </a>

                {(paymentId || orderSent) && (
                  <button
                    type="button"
                    onClick={handlePrintInvoice}
                    className="w-full cursor-pointer border border-[#231915]/20 bg-[#f4f3f1] px-4 py-2.5 text-xs font-semibold tracking-[0.06em] uppercase text-[#231915] transition-colors hover:bg-[#231915] hover:text-white"
                  >
                    Download / Print Invoice ({invoiceId})
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

export default CartDrawer;
