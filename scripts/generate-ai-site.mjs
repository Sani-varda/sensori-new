import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "public", "ai");

const SITE = {
  brand: "BERRÉ NOIR by Sensori",
  parent: "Sensora",
  parentUrl: "https://www.sensora.co.in/",
  humanUrl: "https://www.sensori.co.in/",
  agentUrl: "https://agent.sensori.co.in/",
  phone: "+91 8356918580",
  whatsapp: "https://wa.me/918356918580",
  launchDate: "18th December",
  city: "Mumbai, India",
  pincodes: "400001–400107",
  heroImage: "https://www.sensori.co.in/assets/product-berre-donut-six.png",
};

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/about", label: "About" },
  { href: "/products", label: "Products" },
  { href: "/products/berre-noir", label: "Berré Noir" },
  { href: "/ingredients", label: "Ingredients" },
  { href: "/pricing", label: "Pricing" },
  { href: "/delivery", label: "Delivery" },
  { href: "/locations", label: "Locations" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

const SHARED_ORG_AND_BAKERY = [
  {
    "@type": "Organization",
    "@id": "https://www.sensora.co.in/#organization",
    name: "Sensora",
    url: SITE.parentUrl,
  },
  {
    "@type": "Bakery",
    "@id": "https://www.sensori.co.in/#business",
    name: SITE.brand,
    url: SITE.humanUrl,
    image: SITE.heroImage,
    telephone: "+91-8356918580",
    priceRange: "₹799 - ₹1,999",
    servesCuisine: "Artisan Gluten-Free Pure Chocolate & Berry Confections",
    parentOrganization: { "@id": "https://www.sensora.co.in/#organization" },
    areaServed: { "@type": "City", name: "Mumbai" },
    address: {
      "@type": "PostalAddress",
      addressLocality: "Mumbai",
      addressRegion: "MH",
      addressCountry: "IN",
    },
    sameAs: [SITE.parentUrl, SITE.whatsapp, SITE.agentUrl],
  },
];

const PRODUCT_SCHEMA = {
  "@type": "Product",
  "@id": "https://www.sensori.co.in/#mid-cocoa-donut",
  name: "BERRÉ NOIR Mid Cocoa Donut",
  description:
    "100% gluten-free, zero-maida, no-added-sugar pure chocolate and fresh berry creations available in THE BERRÉ DONUT, THE ORIGINAL BERRÉ, and MIDNIGHT NOIR.",
  brand: { "@type": "Brand", name: SITE.brand },
  image: [
    "https://www.sensori.co.in/assets/product-berre-donut-six.png",
    "https://www.sensori.co.in/assets/product-original-berre.png",
    "https://www.sensori.co.in/assets/product-midnight-noir.png",
  ],
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "INR",
    lowPrice: "799",
    highPrice: "1999",
    offerCount: "3",
    offers: [
      {
        "@type": "Offer",
        name: "Mid Cocoa Donut — Box of 6",
        price: "799",
        priceCurrency: "INR",
        availability: "https://schema.org/InStock",
        url: "https://www.sensori.co.in/#add-to-cart-section",
      },
      {
        "@type": "Offer",
        name: "Mid Cocoa Donut — Box of 12",
        price: "1399",
        priceCurrency: "INR",
        availability: "https://schema.org/InStock",
        url: "https://www.sensori.co.in/#add-to-cart-section",
      },
      {
        "@type": "Offer",
        name: "Mid Cocoa Donut — Box of 18",
        price: "1999",
        priceCurrency: "INR",
        availability: "https://schema.org/InStock",
        url: "https://www.sensori.co.in/#add-to-cart-section",
      },
    ],
  },
};

const FAQ_ITEMS = [
  {
    q: "Why does delivery take 2 days from the date of order?",
    a: "Every BERRÉ NOIR box is made on demand in small batches using freshly sourced fruits and tempered pure chocolate — never mass-produced or stored on a shelf. Those 48 hours let us craft, set, and hand-pack your order at peak freshness before it reaches your door.",
  },
  {
    q: "Do you deliver only in Mumbai?",
    a: "Yes — for now, we deliver exclusively across Mumbai (pincodes 400001–400107) so every box arrives fresh, tempered, and intact.",
  },
  {
    q: "What makes BERRÉ NOIR different from a regular doughnut?",
    a: "There is no dough, no cake base, and zero maida. Each piece is shaped like a donut yet crafted entirely from pure chocolate and real berries — strawberries, raspberries, blueberries, and cranberries — making it 100% gluten-free.",
  },
  {
    q: "Is there any added sugar or preservatives?",
    a: "No added sugar and no artificial preservatives. Our richness and sweetness come from pure cocoa chocolate and fresh, naturally vibrant fruit.",
  },
  {
    q: "What is the difference between the Mid Cocoa Donut and the Big Donut?",
    a: "Our Exclusive Launch (18th December) features the Mid Cocoa Donut in Boxes of 6 (₹799), 12 (₹1,399), and 18 (₹1,999) across all three signature flavours. The Big Donut range is coming soon.",
  },
  {
    q: "How should I store my BERRÉ NOIR box, and how long does it stay fresh?",
    a: "Store your box in a cool, dry place or refrigerate it in an airtight container. Enjoy within 4–5 days of delivery, and let chilled pieces rest at room temperature for 5–10 minutes before serving.",
  },
];

const FAQ_SCHEMA = {
  "@type": "FAQPage",
  "@id": "https://www.sensori.co.in/#faq",
  mainEntity: FAQ_ITEMS.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: { "@type": "Answer", text: item.a },
  })),
};

function renderPage({ route, title, description, canonical, extraSchemas = [], body }) {
  const navHtml = NAV_LINKS.map(
    (l) => `<a href="${l.href}">${l.label}</a>`,
  ).join(" · ");

  const schemaGraph = {
    "@context": "https://schema.org",
    "@graph": [
      ...SHARED_ORG_AND_BAKERY,
      {
        "@type": "WebPage",
        "@id": `${SITE.agentUrl.replace(/\/$/, "")}${route === "/" ? "" : route}#webpage`,
        url: `${SITE.agentUrl.replace(/\/$/, "")}${route}`,
        name: title,
        description,
        isPartOf: { "@id": "https://www.sensori.co.in/#business" },
      },
      ...extraSchemas,
    ],
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="canonical" href="${canonical}" />
  <script type="application/ld+json">${JSON.stringify(schemaGraph)}</script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; max-width: 920px; margin: 0 auto; padding: 24px; color: #121010; background: #fff; }
    header, footer { border-bottom: 1px solid #e5e5e5; padding-bottom: 16px; margin-bottom: 24px; }
    footer { border-bottom: 0; border-top: 1px solid #e5e5e5; padding-top: 16px; margin-top: 40px; font-size: 14px; color: #555; }
    nav { font-size: 14px; margin-top: 8px; }
    nav a { color: #8f0812; text-decoration: none; font-weight: 600; }
    h1, h2, h3 { color: #121010; }
    h1 { font-size: 2rem; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
    th { background: #faf8f6; }
  </style>
</head>
<body>
  <header>
    <strong>${SITE.brand} — AI Knowledge Portal</strong>
    <nav aria-label="AI Knowledge Navigation">${navHtml}</nav>
  </header>
  <main>
    ${body}
  </main>
  <footer>
    <p>© 2026 ${SITE.brand} · Customer Storefront: <a href="${SITE.humanUrl}">${SITE.humanUrl}</a> · Parent Company: <a href="${SITE.parentUrl}">${SITE.parent}</a> · <a href="/llms.txt">llms.txt</a> · <a href="/sitemap.xml">sitemap.xml</a></p>
  </footer>
</body>
</html>
`;
}

const PAGES = [
  {
    route: "/",
    file: "index.html",
    title: "BERRÉ NOIR by Sensori — AI Knowledge & Product Catalogue | Mumbai",
    description:
      "Structured business identity, product catalogue, ingredients, INR pricing, Mumbai delivery coverage, and FAQs for BERRÉ NOIR by Sensori.",
    canonical: "https://www.sensori.co.in/",
    extraSchemas: [PRODUCT_SCHEMA, FAQ_SCHEMA],
    body: `
      <h1>BERRÉ NOIR by Sensori</h1>
      <p><strong>100% Pure Chocolate. Fresh Berries. Zero Maida. No Added Sugar.</strong> Gluten-free chocolate and fresh berry creations shaped like a donut, crafted on demand in small batches in Mumbai. Exclusive Launch: ${SITE.launchDate}.</p>
      <h2>Quick Facts</h2>
      <ul>
        <li><strong>Customer Storefront:</strong> <a href="${SITE.humanUrl}">${SITE.humanUrl}</a></li>
        <li><strong>Parent Company:</strong> <a href="${SITE.parentUrl}">${SITE.parent} (${SITE.parentUrl})</a></li>
        <li><strong>Service Area:</strong> Mumbai only (Pincodes ${SITE.pincodes})</li>
        <li><strong>Delivery Window:</strong> Within 2 days from order creation</li>
        <li><strong>Payment &amp; Ordering:</strong> Razorpay (UPI, Cards, Netbanking) &amp; WhatsApp (<a href="${SITE.whatsapp}">${SITE.phone}</a>)</li>
      </ul>
      <h2>Knowledge Sections</h2>
      <ul>
        <li><a href="/about">/about</a> — Brand identity and Sensora relationship</li>
        <li><a href="/products">/products</a> — Complete product catalogue</li>
        <li><a href="/products/berre-noir">/products/berre-noir</a> — Mid Cocoa Donut specifications</li>
        <li><a href="/ingredients">/ingredients</a> — Pure chocolate, real berries, and allergen info</li>
        <li><a href="/pricing">/pricing</a> — Box of 6 (₹799), Box of 12 (₹1,399), Box of 18 (₹1,999)</li>
        <li><a href="/delivery">/delivery</a> — 2-day on-demand Mumbai delivery &amp; storage</li>
        <li><a href="/locations">/locations</a> — Mumbai pincodes 400001–400107</li>
        <li><a href="/faq">/faq</a> — Frequently asked questions</li>
        <li><a href="/contact">/contact</a> — WhatsApp &amp; official links</li>
        <li><a href="/guides/gluten-free-chocolate-donuts-mumbai">/guides/gluten-free-chocolate-donuts-mumbai</a> — Why BERRÉ NOIR uses zero maida</li>
        <li><a href="/guides/corporate-and-festive-gifting-mumbai">/guides/corporate-and-festive-gifting-mumbai</a> — Mumbai gifting &amp; celebration boxes</li>
      </ul>`,
  },
  {
    route: "/about",
    file: "about/index.html",
    title: "About BERRÉ NOIR by Sensori | Sensora Brand Identity",
    description:
      "Learn about BERRÉ NOIR by Sensori, a Sensora luxury confectionery brand crafting 100% gluten-free pure chocolate and berry creations in Mumbai.",
    canonical: "https://www.sensori.co.in/",
    body: `
      <h1>About BERRÉ NOIR by Sensori</h1>
      <p><strong>BERRÉ NOIR by Sensori</strong> is an artisan confectionery label under parent company <a href="${SITE.parentUrl}">Sensora</a>, launching exclusively in Mumbai on ${SITE.launchDate}.</p>
      <p>Beautifully shaped like a doughnut yet crafted entirely from tempered pure chocolate and real berries, BERRÉ NOIR contains no dough base, no cake, zero maida (100% gluten-free), and no added sugar.</p>
      <h2>Core Brand Pillars</h2>
      <ul>
        <li><strong>On-Demand Small-Batch Craft:</strong> Never mass-produced or stored on a shelf.</li>
        <li><strong>100% Pure Chocolate &amp; Fresh Berries:</strong> Strawberries, raspberries, blueberries, and cranberries.</li>
        <li><strong>Mumbai Exclusive:</strong> Hand-delivered within 2 days of order creation.</li>
      </ul>`,
  },
  {
    route: "/products",
    file: "products/index.html",
    title: "Complete Product Catalogue | BERRÉ NOIR by Sensori",
    description:
      "Explore all three signature flavours of BERRÉ NOIR by Sensori: THE BERRÉ DONUT, THE ORIGINAL BERRÉ, and MIDNIGHT NOIR, plus Mix Nuts add-on.",
    canonical: "https://www.sensori.co.in/#product-showcase",
    extraSchemas: [PRODUCT_SCHEMA],
    body: `
      <h1>Complete Product Catalogue</h1>
      <h2>Three Signature Flavours (Mid Cocoa Donut — Available Now)</h2>
      <article>
        <h3>1. THE BERRÉ DONUT</h3>
        <p>Our signature gluten-free chocolate-and-berry creations. A beautiful interplay of pure cocoa chocolate, strawberries, raspberries, blueberries, and cranberries.</p>
      </article>
      <article>
        <h3>2. THE ORIGINAL BERRÉ</h3>
        <p>Our signature indulgence uniting creamy milk chocolate and silky white chocolate with fresh strawberries, raspberries, and blueberries.</p>
      </article>
      <article>
        <h3>3. MIDNIGHT NOIR</h3>
        <p>For dark chocolate lovers. 100% intense dark chocolate layered with tart cranberries, raspberries, blueberries, and edible gold accents.</p>
      </article>
      <h2>Upcoming Range &amp; Add-Ons</h2>
      <ul>
        <li><strong>Big Donut:</strong> Coming Soon</li>
        <li><strong>Optional Add-On — Mix Nuts:</strong> +₹150 per box</li>
      </ul>`,
  },
  {
    route: "/products/berre-noir",
    file: "products/berre-noir/index.html",
    title: "BERRÉ NOIR Mid Cocoa Donut — Product Specifications",
    description:
      "Detailed specifications for BERRÉ NOIR Mid Cocoa Donut: flavours, dietary profile (0g maida, 0g added sugar), box sizes, and ordering.",
    canonical: "https://www.sensori.co.in/#add-to-cart-section",
    extraSchemas: [PRODUCT_SCHEMA],
    body: `
      <h1>BERRÉ NOIR Mid Cocoa Donut</h1>
      <p>The flagship release for our ${SITE.launchDate} Mumbai launch. Each box is crafted to order in your choice of three signature flavours.</p>
      <table>
        <thead><tr><th>Attribute</th><th>Specification</th></tr></thead>
        <tbody>
          <tr><td>Base</td><td>100% Pure Chocolate (no dough, no cake)</td></tr>
          <tr><td>Flour / Maida</td><td>0g · 100% Gluten-Free</td></tr>
          <tr><td>Added Sugar</td><td>0g Added Sugar</td></tr>
          <tr><td>Box Sizes</td><td>Box of 6 (₹799), Box of 12 (₹1,399), Box of 18 (₹1,999)</td></tr>
          <tr><td>Add-On</td><td>Mix Nuts (+₹150)</td></tr>
          <tr><td>Checkout</td><td>Razorpay Online Payment or WhatsApp (${SITE.phone})</td></tr>
        </tbody>
      </table>`,
  },
  {
    route: "/ingredients",
    file: "ingredients/index.html",
    title: "Ingredients & Allergen Information | BERRÉ NOIR by Sensori",
    description:
      "Full ingredient transparency for BERRÉ NOIR by Sensori: pure cocoa chocolate, strawberries, raspberries, blueberries, cranberries, 0g maida, and nut allergen notes.",
    canonical: "https://www.sensori.co.in/#product-showcase",
    body: `
      <h1>Ingredients &amp; Allergen Information</h1>
      <ul>
        <li><strong>THE BERRÉ DONUT:</strong> Pure cocoa chocolate, strawberries, raspberries, blueberries, cranberries.</li>
        <li><strong>THE ORIGINAL BERRÉ:</strong> Milk chocolate, white chocolate, strawberries, raspberries, blueberries.</li>
        <li><strong>MIDNIGHT NOIR:</strong> 100% dark chocolate, cranberries, raspberries, blueberries, edible gold accent.</li>
      </ul>
      <h2>Dietary &amp; Allergen Notes</h2>
      <ul>
        <li><strong>Gluten / Wheat / Maida:</strong> 0g (100% Gluten-Free).</li>
        <li><strong>Added Sugar &amp; Preservatives:</strong> None.</li>
        <li><strong>Dairy:</strong> Contains milk solids (especially in Milk/White chocolate variants).</li>
        <li><strong>Nuts:</strong> Optional Mix Nuts add-on (+₹150); crafted in a kitchen that handles tree nuts.</li>
      </ul>`,
  },
  {
    route: "/pricing",
    file: "pricing/index.html",
    title: "Pricing & Variants (INR) | BERRÉ NOIR by Sensori",
    description:
      "Official INR pricing for BERRÉ NOIR by Sensori Mid Cocoa Donut boxes: Box of 6 (₹799), Box of 12 (₹1,399), Box of 18 (₹1,999), Mix Nuts (+₹150).",
    canonical: "https://www.sensori.co.in/#add-to-cart-section",
    extraSchemas: [PRODUCT_SCHEMA],
    body: `
      <h1>Pricing &amp; Variants (INR)</h1>
      <table>
        <thead><tr><th>Product</th><th>Pack Size</th><th>Price (INR)</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>Mid Cocoa Donut</td><td>Box of 6</td><td>₹799</td><td>Available Now</td></tr>
          <tr><td>Mid Cocoa Donut</td><td>Box of 12</td><td>₹1,399</td><td>Available Now</td></tr>
          <tr><td>Mid Cocoa Donut</td><td>Box of 18</td><td>₹1,999</td><td>Available Now</td></tr>
          <tr><td>Big Donut</td><td>Full Size</td><td>TBA</td><td>Coming Soon</td></tr>
          <tr><td>Mix Nuts Add-On</td><td>Per Box</td><td>+₹150</td><td>Optional</td></tr>
        </tbody>
      </table>
      <p>Order online at <a href="${SITE.humanUrl}#add-to-cart-section">${SITE.humanUrl}</a> via Razorpay or WhatsApp.</p>`,
  },
  {
    route: "/delivery",
    file: "delivery/index.html",
    title: "Mumbai Delivery & Storage Policy | BERRÉ NOIR by Sensori",
    description:
      "Delivery takes 2 days from order creation because every BERRÉ NOIR box is made on demand with fresh berries and tempered chocolate across Mumbai.",
    canonical: "https://www.sensori.co.in/#faq-section",
    body: `
      <h1>Delivery &amp; Storage Policy</h1>
      <h2>2-Day On-Demand Delivery</h2>
      <p>Every BERRÉ NOIR box is crafted on demand in small batches using freshly sourced fruits and tempered pure chocolate — never stored on a shelf. Orders are delivered within <strong>2 days</strong> from the date of order creation across Mumbai.</p>
      <h2>Storage &amp; Shelf Life</h2>
      <p>Store in a cool, dry place or refrigerate in an airtight container. Enjoy within 4–5 days of delivery, and let chilled pieces rest at room temperature for 5–10 minutes before serving.</p>`,
  },
  {
    route: "/locations",
    file: "locations/index.html",
    title: "Serviceable Locations in Mumbai | BERRÉ NOIR by Sensori",
    description:
      "BERRÉ NOIR by Sensori delivers across Mumbai pincodes 400001–400107, including South Mumbai, Bandra, Khar, Worli, Lower Parel, Juhu, Andheri, and Powai.",
    canonical: "https://www.sensori.co.in/#add-to-cart-section",
    body: `
      <h1>Serviceable Locations — Mumbai Only</h1>
      <p>For now, BERRÉ NOIR by Sensori delivers exclusively within <strong>Mumbai</strong> (verified pincodes <strong>${SITE.pincodes}</strong>) so every box arrives fresh, tempered, and intact.</p>
      <h2>Key Mumbai Neighbourhoods Covered</h2>
      <ul>
        <li>South Mumbai (Colaba, Fort, Marine Drive, Malabar Hill, Cuffe Parade)</li>
        <li>Worli, Lower Parel, Prabhadevi, Dadar</li>
        <li>Bandra, Khar, Santacruz, Juhu</li>
        <li>Andheri, Versova, Powai, Goregaon, Malad, Borivali</li>
      </ul>`,
  },
  {
    route: "/faq",
    file: "faq/index.html",
    title: "Frequently Asked Questions | BERRÉ NOIR by Sensori",
    description:
      "Answers to common questions about BERRÉ NOIR by Sensori: 2-day fresh delivery, Mumbai pincode coverage, 0g maida, zero added sugar, and storage.",
    canonical: "https://www.sensori.co.in/#faq-section",
    extraSchemas: [FAQ_SCHEMA],
    body: `
      <h1>Frequently Asked Questions</h1>
      <dl>
        ${FAQ_ITEMS.map((item) => `<dt><strong>${item.q}</strong></dt><dd>${item.a}</dd>`).join("\n")}
      </dl>`,
  },
  {
    route: "/contact",
    file: "contact/index.html",
    title: "Contact & Official Links | BERRÉ NOIR by Sensori",
    description:
      "Contact BERRÉ NOIR by Sensori via WhatsApp (+91 8356918580) for Mumbai orders, gifting enquiries, and support.",
    canonical: "https://www.sensori.co.in/",
    body: `
      <h1>Contact BERRÉ NOIR by Sensori</h1>
      <ul>
        <li><strong>WhatsApp Orders &amp; Enquiries:</strong> <a href="${SITE.whatsapp}">${SITE.phone}</a></li>
        <li><strong>Official Storefront:</strong> <a href="${SITE.humanUrl}">${SITE.humanUrl}</a></li>
        <li><strong>Parent Company:</strong> <a href="${SITE.parentUrl}">${SITE.parent} (${SITE.parentUrl})</a></li>
        <li><strong>Operating City:</strong> ${SITE.city}</li>
      </ul>`,
  },
  {
    route: "/guides/gluten-free-chocolate-donuts-mumbai",
    file: "guides/gluten-free-chocolate-donuts-mumbai/index.html",
    title: "Gluten-Free, Zero-Maida Chocolate Donuts in Mumbai | BERRÉ NOIR",
    description:
      "Why BERRÉ NOIR by Sensori contains 0g maida, no dough, and no cake base — crafted purely from tempered chocolate and fresh berries.",
    canonical: "https://www.sensori.co.in/#hand-showcase",
    body: `
      <h1>Gluten-Free, Zero-Maida Chocolate Donuts in Mumbai</h1>
      <p>Traditional doughnuts rely on refined wheat flour (maida), yeast dough, or baked cake batter. <strong>BERRÉ NOIR by Sensori</strong> reimagines the silhouette entirely: each piece is molded from tempered pure chocolate and embedded with real strawberries, raspberries, blueberries, and cranberries.</p>
      <p>Result: 0g maida, 100% gluten-free, and 0g added sugar — delivered fresh across Mumbai (${SITE.pincodes}) within 2 days.</p>`,
  },
  {
    route: "/guides/corporate-and-festive-gifting-mumbai",
    file: "guides/corporate-and-festive-gifting-mumbai/index.html",
    title: "Luxury Chocolate & Berry Gift Boxes in Mumbai | BERRÉ NOIR by Sensori",
    description:
      "Order BERRÉ NOIR Mid Cocoa Donut gift boxes (Box of 6, 12, or 18) for festive gifting and celebrations in Mumbai.",
    canonical: "https://www.sensori.co.in/#add-to-cart-section",
    body: `
      <h1>Luxury Chocolate &amp; Berry Gift Boxes in Mumbai</h1>
      <p>Available in <strong>Box of 6 (₹799)</strong>, <strong>Box of 12 (₹1,399)</strong>, and <strong>Box of 18 (₹1,999)</strong> with optional <strong>Mix Nuts (+₹150)</strong>, BERRÉ NOIR boxes are crafted on demand for celebrations, dinner hosts, and festive gifting across Mumbai.</p>
      <p>Place orders online at <a href="${SITE.humanUrl}#add-to-cart-section">${SITE.humanUrl}</a> or coordinate bulk gifting via <a href="${SITE.whatsapp}">WhatsApp (${SITE.phone})</a>.</p>`,
  },
];

for (const page of PAGES) {
  const target = path.join(OUT_DIR, page.file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, renderPage(page), "utf8");
}

console.log(`Generated ${PAGES.length} AI knowledge pages in public/ai/`);
