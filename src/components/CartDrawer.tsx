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

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Your Order Cart and WhatsApp Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="relative flex h-full w-full max-w-[500px] flex-col bg-white text-[#121010] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#121010]/12 px-6 py-4">
          <div>
            <p
              style={{ color: HERO_RED }}
              className="m-0 text-[10px] font-bold tracking-[0.2em] uppercase"
            >
              BERRÉ NOIR by Sensori
            </p>
            <h3 className="m-0 text-lg font-bold tracking-[-0.02em]">
              Order Bag ({totalCount})
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close cart drawer"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center border border-[#121010]/20 text-lg leading-none text-[#121010] transition-colors hover:bg-[#121010] hover:text-white"
          >
            ×
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#121010]/60">
              Your order bag is empty. Select a box and flavour to begin.
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* 1. Cart Items */}
              <div>
                <span className="mb-2.5 block text-[11px] font-bold tracking-[0.16em] uppercase text-[#121010]/55">
                  1 · Selected Creations
                </span>
                <ul className="m-0 divide-y divide-[#121010]/10 border-y border-[#121010]/10 p-0 list-none">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-3 py-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#121010]">{item.boxLabel}</div>
                        <div className="mt-0.5 text-[#121010]/70">
                          {item.flavour}
                          {item.nuts.length ? ` · + ${item.nuts.join(", ")}` : ""}
                        </div>
                        <div className="mt-2 inline-flex items-center border border-[#121010]/20">
                          <button
                            type="button"
                            aria-label="Decrease item quantity"
                            disabled={paying || Boolean(paymentId)}
                            onClick={() => onUpdateQty(item.id, -1)}
                            className="px-2 py-0.5 font-semibold hover:bg-[#121010]/5 disabled:opacity-40"
                          >
                            −
                          </button>
                          <span className="px-2.5 py-0.5 font-semibold">{item.qty}</span>
                          <button
                            type="button"
                            aria-label="Increase item quantity"
                            disabled={paying || Boolean(paymentId)}
                            onClick={() => onUpdateQty(item.id, 1)}
                            className="px-2 py-0.5 font-semibold hover:bg-[#121010]/5 disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <span className="text-sm font-bold text-[#121010]">
                          ₹{(item.unitPrice * item.qty).toLocaleString("en-IN")}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          className="text-[11px] font-medium text-[#121010]/50 underline underline-offset-2 hover:text-[#8f0812]"
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* 2. Delivery Address & Mumbai Pincode Verification */}
              <div>
                <span className="mb-2.5 block text-[11px] font-bold tracking-[0.16em] uppercase text-[#121010]/55">
                  2 · Mumbai Delivery Address &amp; Pincode Verification
                </span>

                <div className="grid grid-cols-1 gap-2.5">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Full Name *"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full border border-[#121010]/20 px-3 py-2 text-xs text-[#121010] outline-none focus:border-[#8f0812]"
                    />
                    <input
                      type="tel"
                      placeholder="WhatsApp / Phone *"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full border border-[#121010]/20 px-3 py-2 text-xs text-[#121010] outline-none focus:border-[#8f0812]"
                    />
                  </div>

                  <input
                    type="email"
                    placeholder="Email (optional, for payment receipt)"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-[#121010]/20 px-3 py-2 text-xs text-[#121010] outline-none focus:border-[#8f0812]"
                  />

                  <textarea
                    rows={2}
                    placeholder="Flat / Building / Street / Landmark *"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full resize-none border border-[#121010]/20 px-3 py-2 text-xs text-[#121010] outline-none focus:border-[#8f0812]"
                  />

                  <div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Mumbai Pincode (e.g. 400001) *"
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        className="w-full border border-[#121010]/20 px-3 py-2 text-xs text-[#121010] outline-none focus:border-[#8f0812]"
                      />
                      <span
                        className={`shrink-0 border px-2.5 py-2 text-[11px] font-semibold uppercase ${
                          !pinHas6Digits
                            ? "border-[#121010]/15 text-[#121010]/50"
                            : pinValid
                              ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                              : "border-[#8f0812]/30 bg-[#8f0812]/5 text-[#8f0812]"
                        }`}
                      >
                        {!pinHas6Digits ? "6 Digits" : pinValid ? "Mumbai ✓" : "Invalid"}
                      </span>
                    </div>

                    {pinHas6Digits && !pinValid && (
                      <p style={{ color: HERO_RED }} className="mt-1.5 mb-0 text-[11px] font-medium">
                        Sorry — we currently deliver only within Mumbai (pincodes 400001–400107).
                      </p>
                    )}
                    {pinValid && (
                      <p className="mt-1.5 mb-0 text-[11px] font-medium text-emerald-800">
                        ✓ Pincode {pinTrimmed} verified for Mumbai 2-day on-demand delivery.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. Invoice, Order Confirmation & Delivery Status */}
              <div className="border border-[#121010]/15 bg-[#faf9f8] p-4">
                <div className="flex items-center justify-between border-b border-[#121010]/10 pb-2.5">
                  <div>
                    <span className="block text-[10px] font-bold tracking-[0.16em] uppercase text-[#121010]/55">
                      Order Invoice
                    </span>
                    <span className="text-xs font-bold text-[#121010]">{invoiceId}</span>
                  </div>
                  <span
                    style={{ color: paymentId ? "#15803d" : HERO_RED }}
                    className="border border-[#8f0812]/25 bg-white px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] uppercase"
                  >
                    {paymentId
                      ? `Paid · ${paymentId}`
                      : orderSent
                        ? "Confirmed via WhatsApp"
                        : "Ready to Confirm"}
                  </span>
                </div>

                <div className="mt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#121010]/75">
                    <span>Items ({totalCount})</span>
                    <span>₹{subtotal.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex justify-between text-[#121010]/75">
                    <span>Mumbai Delivery (2 Days)</span>
                    <span>Included</span>
                  </div>
                  <div className="flex justify-between border-t border-[#121010]/10 pt-2 text-sm font-bold text-[#121010]">
                    <span>Total Payable</span>
                    <span style={{ color: HERO_RED }}>₹{subtotal.toLocaleString("en-IN")}</span>
                  </div>
                </div>

                {/* Delivery Status Pipeline */}
                <div className="mt-4 border-t border-[#121010]/10 pt-3">
                  <span className="mb-2 block text-[10px] font-bold tracking-[0.16em] uppercase text-[#121010]/55">
                    Delivery Status Timeline
                  </span>
                  <div className="grid grid-cols-3 gap-2 text-[10px]">
                    <div className="border-t-2 border-[#8f0812] pt-1.5 font-semibold text-[#121010]">
                      {paymentId ? "1. Paid Online ✓" : "1. Order / Pay"}
                    </div>
                    <div className="border-t-2 border-[#121010]/15 pt-1.5 text-[#121010]/65">
                      2. Crafted Fresh
                    </div>
                    <div className="border-t-2 border-[#121010]/15 pt-1.5 text-[#121010]/65">
                      3. Delivered (2 Days)
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Online Payment — Official Razorpay Magic Checkout Theme */}
              <div className="overflow-hidden rounded-md border border-[#3395FF]/35 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-[#3395FF]/20 bg-[#F0F7FF] px-4 py-2.5">
                  <div className="flex items-center gap-1.5" style={{ color: RAZORPAY_NAVY }}>
                    <RazorpayMark className="h-4 w-4 text-[#3395FF]" />
                    <span className="text-xs font-extrabold tracking-[-0.01em]">
                      Razorpay
                    </span>
                    <span className="rounded bg-[#3395FF]/15 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.06em] uppercase text-[#0B5CC4]">
                      Checkout
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#072654]/75">
                    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-3 w-3 text-[#15803d]">
                      <path
                        d="M4.5 7V5a3.5 3.5 0 1 1 7 0v2M3.5 7h9v6.5h-9V7z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    Secured
                  </span>
                </div>

                <div className="p-4">
                  <div className="mb-3 flex flex-wrap items-center gap-1.5">
                    {["UPI", "Cards", "Netbanking", "Wallets"].map((method) => (
                      <span
                        key={method}
                        className="rounded border border-[#072654]/12 bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-semibold text-[#072654]/80"
                      >
                        {method}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={!formReady || paying || Boolean(paymentId)}
                    onClick={handleRazorpayPay}
                    style={{
                      backgroundColor: paymentId
                        ? "#15803d"
                        : formReady
                          ? RAZORPAY_BLUE
                          : "rgba(7,38,84,0.22)",
                    }}
                    className={`flex w-full items-center justify-center gap-2 rounded px-4 py-3 text-xs font-bold tracking-[0.04em] text-white shadow-sm transition-colors ${
                      formReady && !paying && !paymentId
                        ? "cursor-pointer hover:bg-[#1D7BE5]"
                        : "cursor-not-allowed"
                    }`}
                  >
                    {!paymentId && <RazorpayMark className="h-4 w-4 text-white" />}
                    <span>
                      {paymentId
                        ? `Payment Confirmed (${paymentId}) ✓`
                        : paying
                          ? "Opening Razorpay..."
                          : formReady
                            ? `Pay ₹${subtotal.toLocaleString("en-IN")} via Razorpay`
                            : "Enter Address & Mumbai Pincode to Pay"}
                    </span>
                  </button>

                  <p className="mt-2.5 mb-0 text-center text-[10px] font-medium text-[#072654]/60">
                    256-bit SSL encrypted · Secured by Razorpay Standard Checkout
                  </p>

                  {paymentError && (
                    <p style={{ color: HERO_RED }} className="mt-2 mb-0 text-center text-[11px] font-medium">
                      {paymentError}
                    </p>
                  )}
                </div>
              </div>

              {/* 5. WhatsApp Order Confirmation CTA (No QR Code) */}
              <div className="flex flex-col gap-2.5 border border-[#121010]/12 p-4">
                <p className="m-0 text-xs leading-relaxed text-[#121010]/75">
                  All order items, invoice <strong>{invoiceId}</strong>, and your verified Mumbai address will be sent directly to our WhatsApp atelier.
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
                  style={{
                    backgroundColor: formReady ? HERO_RED : "rgba(18,16,16,0.22)",
                  }}
                  className={`inline-flex w-full items-center justify-center px-4 py-3 text-center text-xs font-bold tracking-[0.1em] uppercase text-white transition-opacity ${
                    formReady ? "cursor-pointer hover:opacity-90" : "cursor-not-allowed"
                  }`}
                >
                  {orderSent
                    ? "Order Sent on WhatsApp ✓"
                    : formReady
                      ? "Send Order on WhatsApp →"
                      : "Enter Address & Mumbai Pincode"}
                </a>

                {(paymentId || orderSent) && (
                  <button
                    type="button"
                    onClick={handlePrintInvoice}
                    className="w-full border border-[#121010]/25 bg-white px-4 py-2.5 text-xs font-semibold tracking-[0.08em] uppercase text-[#121010] transition-colors hover:bg-[#121010] hover:text-white"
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
