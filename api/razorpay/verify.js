export default function handler(req, res) {
  return res.status(410).json({
    error: "Endpoint retired. Payment verification is handled by www.sensori.co.in.",
  });
}
