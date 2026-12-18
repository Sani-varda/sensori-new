"use client";

import * as React from "react";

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
const WHATSAPP_NUMBER = "918356918580";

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
  const [address, setAddress] = React.useState("");
  const [pincode, setPincode] = React.useState("");
  const [orderSent, setOrderSent] = React.useState(false);
  const [paying, setPaying] = React.useState(false);
  const [paymentId, setPaymentId] = React.useState<string | null>(null);
  const [paymentError, setPaymentError] = React.useState<string | null>(null);
  const [invoiceId] = React.useState(
    () => `BN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
  );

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
    if (!formReady || paying) return;
    setPaymentError(null);
    setPaying(true);

    try {
      const itemsSummary = items
        .map((it) => `${it.boxLabel} (${it.flavour}) x${it.qty}`)
        .join(", ");

      const res = await fetch("/api/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountInr: subtotal,
          invoiceId,
          customerName: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          pincode: pinTrimmed,
          itemsSummary,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.orderId) {
        throw new Error(data.error || "Unable to start Razorpay checkout.");
      }

      const RazorpayCtor = (
        window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        }
      ).Razorpay;

      if (!RazorpayCtor) {
        throw new Error("Razorpay checkout script is still loading. Please try again.");
      }

      const rzp = new RazorpayCtor({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency || "INR",
        name: "BERRÉ NOIR by Sensori",
        description: `Order ${invoiceId} · Mumbai 2-Day Delivery`,
        order_id: data.orderId,
        prefill: {
          name: name.trim(),
          contact: phone.trim(),
        },
        notes: {
          invoice_id: invoiceId,
          pincode: pinTrimmed,
          address: address.trim(),
        },
        theme: {
          color: HERO_RED,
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
            setPaymentId(verifyData.paymentId);
            setOrderSent(true);
          } catch (err) {
            setPaymentError(err instanceof Error ? err.message : "Verification failed.");
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });

      rzp.open();
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Payment could not be started.");
      setPaying(false);
    }
  };

  const whatsAppHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    whatsAppMessage,
  )}`;

  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=168x168&margin=6&data=${encodeURIComponent(
    whatsAppHref,
  )}`;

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
                            onClick={() => onUpdateQty(item.id, -1)}
                            className="px-2 py-0.5 font-semibold hover:bg-[#121010]/5"
                          >
                            −
                          </button>
                          <span className="px-2.5 py-0.5 font-semibold">{item.qty}</span>
                          <button
                            type="button"
                            aria-label="Increase item quantity"
                            onClick={() => onUpdateQty(item.id, 1)}
                            className="px-2 py-0.5 font-semibold hover:bg-[#121010]/5"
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

              {/* 4. Online Payment (Razorpay) */}
              <div className="border border-[#121010]/15 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#121010]">
                    Pay Online · UPI / Cards / Netbanking
                  </span>
                  <span className="text-[10px] font-semibold uppercase text-[#121010]/55">
                    Razorpay Secured
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!formReady || paying}
                  onClick={handleRazorpayPay}
                  style={{
                    backgroundColor: paymentId
                      ? "#15803d"
                      : formReady
                        ? "#121010"
                        : "rgba(18,16,16,0.22)",
                  }}
                  className={`w-full px-4 py-3 text-xs font-bold tracking-[0.1em] uppercase text-white transition-opacity ${
                    formReady && !paying ? "cursor-pointer hover:opacity-90" : "cursor-not-allowed"
                  }`}
                >
                  {paymentId
                    ? `Payment Confirmed (${paymentId}) ✓`
                    : paying
                      ? "Opening Razorpay..."
                      : formReady
                        ? `Pay ₹${subtotal.toLocaleString("en-IN")} with Razorpay →`
                        : "Enter Address & Mumbai Pincode to Pay"}
                </button>
                {paymentError && (
                  <p style={{ color: HERO_RED }} className="mt-2 mb-0 text-[11px] font-medium">
                    {paymentError}
                  </p>
                )}
              </div>

              {/* 5. WhatsApp QR Code + Send CTA */}
              <div className="flex flex-col gap-3 border border-[#121010]/12 p-4 sm:flex-row sm:items-center">
                <div className="flex shrink-0 flex-col items-center">
                  <div className="border border-[#121010]/15 bg-white p-1.5">
                    <img
                      src={qrSrc}
                      alt="Scan QR code to send order on WhatsApp"
                      width={116}
                      height={116}
                      className="block h-[116px] w-[116px]"
                    />
                  </div>
                  <span className="mt-1 text-[10px] font-medium text-[#121010]/60">
                    Scan to order on mobile
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2">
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
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

export default CartDrawer;
