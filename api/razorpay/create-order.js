export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return res.status(500).json({
      error:
        "Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel Environment Variables.",
    });
  }

  try {
    const { amountInr, invoiceId, customerName, phone, address, pincode, itemsSummary } =
      req.body || {};

    const amountPaise = Math.round(Number(amountInr) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return res.status(400).json({ error: "Invalid order amount" });
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: String(invoiceId || `BN-${Date.now()}`).slice(0, 40),
        notes: {
          brand: "BERRÉ NOIR by Sensori",
          customer_name: String(customerName || "").slice(0, 100),
          phone: String(phone || "").slice(0, 30),
          address: String(address || "").slice(0, 220),
          pincode: String(pincode || "").slice(0, 10),
          items: String(itemsSummary || "").slice(0, 240),
        },
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.description || "Failed to create Razorpay order",
      });
    }

    return res.status(200).json({
      orderId: data.id,
      amount: data.amount,
      currency: data.currency,
      keyId,
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Unexpected server error",
    });
  }
}
