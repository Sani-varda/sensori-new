export default function handler(req, res) {
  return res.status(410).json({
    error: "Endpoint retired. Orders must be created through www.sensori.co.in.",
  });
}
