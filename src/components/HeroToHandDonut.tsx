"use client";

import * as React from "react";
import SlitTypeFaq, { type FaqItem } from "@/components/ui/slit-type-faq";
import CartDrawer, { type CartDrawerItem } from "@/components/CartDrawer";
import { trackAddToCart } from "@/lib/analytics";

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const HERO_RED = "#8f0812";

const isBerreNoirWord = (word: string) =>
  word === "Berre" || word === "Berré" || word === "Noir" || word === "Noir.";

const SEC2_HEADING =
  "Meet Berré Noir – Where Extraordinary Chocolate Meets the Beauty of Nature.";
const SEC2_HEADING_WORDS = SEC2_HEADING.split(" ");

const SEC2_PARAGRAPHS = [
  "Some moments deserve more than ordinary chocolate. They deserve something unforgettable.",
  "Introducing Berre Noir by Sensori, an exquisite creation crafted for those who appreciate the finer things in life.",
  "Beautifully shaped like a donut, yet made entirely from chocolate, Berre Noir brings together the richness of premium chocolate and the freshness of carefully selected fruits in a creation that is as captivating to look at as it is delightful to experience.",
  "No dough base. No cake. No ordinary confectionery.",
  "Just an extraordinary chocolate creation designed to make every bite special.",
];
const SEC2_PARA_WORDS = SEC2_PARAGRAPHS.map((p) => p.split(" "));
const SEC2_TOTAL_WORDS =
  SEC2_HEADING_WORDS.length + SEC2_PARA_WORDS.reduce((acc, w) => acc + w.length, 0);

const SIGNATURE_COLLECTION = [
  {
    title: "THE BERRÉ DONUT",
    desc: "Our signature gluten-free chocolate-and-berry creations. A beautiful interplay of chocolate, berries, textures and flavours.",
  },
  {
    title: "THE ORIGINAL BERRÉ",
    desc: "Our signature indulgence. A delicious combination of milk chocolate, white chocolate and berry goodness.",
  },
  {
    title: "MIDNIGHT NOIR",
    desc: "For dark chocolate lovers. Deep, rich chocolate with the beautiful tartness of berries.",
  },
];

const PRODUCT_SHOWCASE = [
  {
    name: "THE BERRÉ DONUT",
    flavourTitle: "THE BERRÉ DONUT",
    meta: "Bite-Size Donut · Box of 6",
    price: 799,
    image: "/assets/product-berre-donut-six.png",
    subtitle: "Signature Chocolate & Berry Creation",
    description:
      "Bite-size donuts crafted entirely from tempered chocolate and jewel-like berries — zero dough, pure velvety snap and bright fruit tartness in every bite.",
    ingredients: [
      "Pure Cocoa Chocolate",
      "Strawberries",
      "Raspberries",
      "Blueberries",
      "Cranberries",
    ],
    notes: "Bite-Size Donut · Gluten-Free · No Added Sugar · Small-Batch Crafted",
  },
  {
    name: "THE ORIGINAL BERRÉ",
    flavourTitle: "THE ORIGINAL BERRÉ",
    meta: "Bite-Size Donut · Box of 6",
    price: 799,
    image: "/assets/product-original-berre.png",
    subtitle: "Milk, White Chocolate & Berry Swirl",
    description:
      "Our signature marbled indulgence uniting creamy milk chocolate and silky white chocolate with vibrant berry inclusions for a balanced, melt-in-the-mouth finish.",
    ingredients: [
      "Milk Chocolate",
      "White Chocolate",
      "Strawberries",
      "Raspberries",
      "Blueberries",
    ],
    notes: "Bite-Size Donut · Gluten-Free · No Added Sugar · Small-Batch Crafted",
  },
  {
    name: "MIDNIGHT NOIR",
    flavourTitle: "MIDNIGHT NOIR",
    meta: "Bite-Size Donut · Box of 6",
    price: 799,
    image: "/assets/product-midnight-noir.png",
    subtitle: "100% Intense Dark Chocolate & Berries",
    description:
      "For dark chocolate purists. Deep, high-cocoa dark chocolate layered with tart berries and subtle gold accents for an unapologetically bold finish.",
    ingredients: [
      "100% Dark Chocolate",
      "Cranberries",
      "Raspberries",
      "Blueberries",
      "Edible Gold Accent",
    ],
    notes: "Bite-Size Donut · Gluten-Free · No Added Sugar · Small-Batch Crafted",
  },
] as const;

const CART_BOXES = [
  { id: "box-4", label: "Box of 4", detail: "Bite-Size Donut", price: 499 },
  { id: "box-6", label: "Box of 6", detail: "Bite-Size Donut", price: 799 },
  { id: "box-12", label: "Box of 12", detail: "Bite-Size Donut", price: 1399 },
  { id: "box-18", label: "Box of 18", detail: "Bite-Size Donut", price: 1999 },
] as const;

const CART_NUTS = [{ id: "mix-nuts", label: "Mix Nuts", price: 150 }] as const;

type CartEntry = {
  id: string;
  boxLabel: string;
  flavour: string;
  nuts: string[];
  unitPrice: number;
  qty: number;
};

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Why does delivery take 2 days from the date of order?",
    answer:
      "Every BERRÉ NOIR box is made on demand in small batches using freshly sourced fruits and tempered pure chocolate — never mass-produced or stored on a shelf. Those 48 hours let us craft, set, and hand-pack your order at peak freshness before it reaches your door.",
    category: "Freshness",
  },
  {
    question: "Do you deliver only in Mumbai?",
    answer:
      "Yes — for now, we deliver exclusively across Mumbai so every box arrives fresh, tempered, and intact. We are working on expanding to other cities soon.",
    category: "Delivery",
  },
  {
    question: "What makes BERRÉ NOIR different from a regular doughnut?",
    answer:
      "There is no dough and no cake base. Each bite-size donut is crafted entirely from pure chocolate and real berries — strawberries, raspberries, blueberries, and cranberries — making it 100% gluten-free.",
    category: "Ingredients",
  },
  {
    question: "Is there any added sugar or preservatives?",
    answer:
      "No added sugar and no artificial preservatives. Our richness and sweetness come from pure cocoa chocolate and fresh, naturally vibrant fruit.",
    category: "Ingredients",
  },
  {
    question: "What is the difference between the Mid Cocoa Bite-Size Donut and the Big Donut?",
    answer:
      "Our Exclusive Launch (18th December) features the Mid Cocoa Bite-Size Donut in Boxes of 4 (₹499), 6 (₹799), 12 (₹1,399), and 18 (₹1,999) across all three signature flavours. The Big Donut range is coming soon.",
    category: "Launch",
  },
  {
    question: "How should I store my BERRÉ NOIR box, and how long does it stay fresh?",
    answer:
      "Store your box in a cool, dry place or refrigerate it in an airtight container. For the best texture and berry freshness, enjoy within 4–5 days of delivery, and let chilled pieces rest at room temperature for 5–10 minutes before serving.",
    category: "Freshness",
  },
];

export function HandShowcaseSection() {
  const flyingRef = React.useRef<HTMLDivElement | null>(null);
  const endFrameRef = React.useRef<HTMLImageElement | null>(null);
  const targetRef = React.useRef<HTMLDivElement | null>(null);
  const cartTargetRef = React.useRef<HTMLDivElement | null>(null);
  const cartLandedRef = React.useRef<HTMLImageElement | null>(null);
  const cartBasketRef = React.useRef<HTMLDivElement | null>(null);
  const sectionRef = React.useRef<HTMLElement | null>(null);
  const cartSectionRef = React.useRef<HTMLElement | null>(null);
  const sec2WordRefs = React.useRef<(HTMLSpanElement | null)[]>([]);

  const [selectedBoxId, setSelectedBoxId] = React.useState<string>("box-6");
  const [selectedFlavour, setSelectedFlavour] = React.useState<string>(SIGNATURE_COLLECTION[0].title);
  const [selectedNutIds, setSelectedNutIds] = React.useState<string[]>([]);
  const [qty, setQty] = React.useState<number>(1);
  const [cartItems, setCartItems] = React.useState<CartDrawerItem[]>([]);
  const [justAdded, setJustAdded] = React.useState<boolean>(false);
  const [isCartOpen, setIsCartOpen] = React.useState<boolean>(false);
  const [nutritionOpen, setNutritionOpen] = React.useState<boolean>(true);
  const [ingredientsOpen, setIngredientsOpen] = React.useState<boolean>(false);
  const [onLight, setOnLight] = React.useState<boolean>(false);

  const activeBox = CART_BOXES.find((b) => b.id === selectedBoxId) ?? CART_BOXES[0];
  const activeProduct =
    PRODUCT_SHOWCASE.find((p) => p.flavourTitle === selectedFlavour) ?? PRODUCT_SHOWCASE[0];
  const activeDonutImage =
    selectedFlavour === "THE ORIGINAL BERRÉ"
      ? "/assets/chocolate-berry-cream-donut.png"
      : selectedFlavour === "MIDNIGHT NOIR"
        ? "/assets/midnight-noir-donut.png"
        : "/assets/chocolate-donut-fixed.svg";
  const activeDonutAlt =
    selectedFlavour === "THE ORIGINAL BERRÉ"
      ? "THE ORIGINAL BERRÉ chocolate berry cream donut"
      : selectedFlavour === "MIDNIGHT NOIR"
        ? "MIDNIGHT NOIR dark chocolate berry donut"
        : "BERRÉ NOIR chocolate donut";
  const activeFlavour =
    SIGNATURE_COLLECTION.find((f) => f.title === selectedFlavour) ?? SIGNATURE_COLLECTION[0];
  const nutsTotal = selectedNutIds.reduce((sum, id) => {
    const found = CART_NUTS.find((n) => n.id === id);
    return sum + (found ? found.price : 0);
  }, 0);
  const unitPrice = activeBox.price + nutsTotal;
  const lineTotal = unitPrice * qty;
  const cartSubtotal = cartItems.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const totalCartCount = cartItems.reduce((sum, item) => sum + item.qty, 0);

  const toggleNut = (id: string) => {
    setSelectedNutIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleAddToCart = () => {
    const nutLabels = CART_NUTS.filter((n) => selectedNutIds.includes(n.id)).map((n) => n.label);

    const newItemId = `${activeBox.id}-${activeFlavour.title}-${Date.now()}`;
    setCartItems((prev) => [
      ...prev,
      {
        id: newItemId,
        boxLabel: activeBox.label,
        flavour: activeFlavour.title,
        nuts: nutLabels,
        unitPrice,
        qty,
        image: activeDonutImage,
      },
    ]);
    trackAddToCart({
      id: `${activeBox.id}-${activeFlavour.title}`,
      name: `${activeBox.label} — ${activeFlavour.title}${nutLabels.length ? ` + ${nutLabels.join(", ")}` : ""}`,
      variant: activeFlavour.title,
      price: unitPrice,
      quantity: qty,
    });
    setJustAdded(true);
    setIsCartOpen(true);
    window.setTimeout(() => setJustAdded(false), 1600);
  };

  const removeCartItem = (id: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id));
  };

  const updateCartQty = (id: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0),
    );
  };

  const buildWhatsAppHref = () => {
    const lines = cartItems.map((item, idx) => {
      const nutsText = item.nuts.length ? ` + ${item.nuts.join(", ")}` : "";
      return `${idx + 1}. ${item.boxLabel} — ${item.flavour}${nutsText} x${item.qty} (₹${(item.unitPrice * item.qty).toLocaleString("en-IN")})`;
    });
    const text = `Hi Sensori! I'd like to order BERRÉ NOIR:\n${lines.join("\n")}\nTotal: ₹${cartSubtotal.toLocaleString("en-IN")}`;
    return `https://wa.me/918356918580?text=${encodeURIComponent(text)}`;
  };

  React.useEffect(() => {
    let raf = 0;

    const update = () => {
      raf = 0;
      const anchor = document.getElementById("hero-donut-anchor");
      const target = targetRef.current;
      const cartTarget = cartTargetRef.current;
      const cartLanded = cartLandedRef.current;
      const cartBasket = cartBasketRef.current;
      const section = sectionRef.current;
      const cartSection = cartSectionRef.current;
      const flying = flyingRef.current;
      const endFrame = endFrameRef.current;
      if (
        !anchor ||
        !target ||
        !cartTarget ||
        !cartLanded ||
        !section ||
        !cartSection ||
        !flying ||
        !endFrame
      ) {
        return;
      }

      const aRect = anchor.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      const cRect = cartTarget.getBoundingClientRect();

      const maxDocScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const sec2TopDoc = section.getBoundingClientRect().top + window.scrollY;
      const cartTopDoc = cartSection.getBoundingClientRect().top + window.scrollY;

      const targetScroll1 = Math.min(maxDocScroll - 120, Math.max(1, sec2TopDoc - window.innerHeight * 0.08));
      const targetScroll2 = Math.min(maxDocScroll, Math.max(targetScroll1 + 200, cartTopDoc - window.innerHeight * 0.08));

      const sy = window.scrollY;
      setOnLight(sy >= Math.max(200, sec2TopDoc - 80));

      if (sy <= targetScroll1) {
        // Phase 1: Hero -> Section 2 (Girl's Hand)
        const rawP = clamp(sy / targetScroll1, 0, 1);
        const p = easeInOutCubic(rawP);

        const x = lerp(aRect.left, tRect.left, p);
        const arcY = Math.sin(rawP * Math.PI) * -36;
        const y = lerp(aRect.top, tRect.top, p) + arcY;
        const w = lerp(aRect.width, tRect.width, p);
        const h = lerp(aRect.height, tRect.height, p);
        const rot = Math.sin(rawP * Math.PI) * 18;

        flying.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
        flying.style.width = `${w.toFixed(1)}px`;
        flying.style.height = `${h.toFixed(1)}px`;

        const endBlend = clamp((rawP - 0.84) / 0.12, 0, 1);
        endFrame.style.opacity = endBlend.toFixed(3);
        cartLanded.style.opacity = "0";
        if (cartBasket) cartBasket.style.transform = "scale(1)";
        flying.style.opacity = (1 - clamp((rawP - 0.88) / 0.10, 0, 1)).toFixed(3);

        // Section 2 word-by-word scroll-reveal with flash peak
        let wordCursor = 0;
        const applySec2Word = (word: string, i: number) => {
          const el = sec2WordRefs.current[i];
          if (!el) return;
          const start = 0.1 + (i / SEC2_TOTAL_WORDS) * 0.78;
          const wp = clamp((rawP - start) / 0.08, 0, 1);
          const flash = Math.sin(wp * Math.PI);
          const isBrand = isBerreNoirWord(word);
          el.style.opacity = lerp(0.1, 1, wp).toFixed(3);
          el.style.transform = `translate3d(0, ${(lerp(10, 0, wp)).toFixed(1)}px, 0)`;
          if (flash > 0.25) {
            el.style.color = HERO_RED;
            el.style.textShadow = "0 0 18px rgba(143, 8, 18, 0.28)";
          } else {
            el.style.color = isBrand ? HERO_RED : "";
            el.style.textShadow = "none";
          }
        };

        SEC2_HEADING_WORDS.forEach((w) => applySec2Word(w, wordCursor++));
        SEC2_PARA_WORDS.forEach((words) => {
          words.forEach((w) => applySec2Word(w, wordCursor++));
        });
      } else {
        // Phase 2: Section 2 (Girl's Hand) -> Add-to-Cart Section
        const rawP2 = clamp((sy - targetScroll1) / (targetScroll2 - targetScroll1), 0, 1);
        const p2 = easeInOutCubic(rawP2);

        const x = lerp(tRect.left, cRect.left, p2);
        const arcY = Math.sin(rawP2 * Math.PI) * -42;
        const y = lerp(tRect.top, cRect.top, p2) + arcY;
        const w = lerp(tRect.width, cRect.width, p2);
        const h = lerp(tRect.height, cRect.height, p2);
        const rot = Math.sin(rawP2 * Math.PI) * 24;

        flying.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
        flying.style.width = `${w.toFixed(1)}px`;
        flying.style.height = `${h.toFixed(1)}px`;

        // Girl's hand releases donut at start of Phase 2; Cart catches it at end of Phase 2
        endFrame.style.opacity = (1 - clamp(rawP2 / 0.12, 0, 1)).toFixed(3);
        const cartBlend = clamp((rawP2 - 0.84) / 0.12, 0, 1);
        cartLanded.style.opacity = cartBlend.toFixed(3);
        if (cartBasket) {
          const bounce = 1 + Math.sin(clamp((rawP2 - 0.86) / 0.14, 0, 1) * Math.PI) * 0.045;
          cartBasket.style.transform = `scale(${bounce.toFixed(3)})`;
        }

        const leaveFade = clamp(rawP2 / 0.08, 0, 1);
        const landFade = 1 - clamp((rawP2 - 0.88) / 0.10, 0, 1);
        flying.style.opacity = Math.min(leaveFade, landFade).toFixed(3);

        // Keep Section 2 copy fully visible once scrolled past Phase 1
        let cursor2 = 0;
        const settleSec2Word = (word: string, i: number) => {
          const el = sec2WordRefs.current[i];
          if (!el) return;
          el.style.opacity = "1";
          el.style.transform = "translate3d(0, 0, 0)";
          el.style.color = isBerreNoirWord(word) ? HERO_RED : "";
          el.style.textShadow = "none";
        };
        SEC2_HEADING_WORDS.forEach((w) => settleSec2Word(w, cursor2++));
        SEC2_PARA_WORDS.forEach((words) => {
          words.forEach((w) => settleSec2Word(w, cursor2++));
        });
      }
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <>
      {/* Top-Right Nav + Bag Pill + Hero Mini-Cart Card (matches reference) */}
      <div className="pointer-events-none fixed top-0 right-0 z-40 flex flex-col items-end gap-3 px-5 py-4 sm:px-8 sm:py-5">
        <div className="pointer-events-auto flex items-center gap-5 sm:gap-7">
          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-6 text-xs font-medium tracking-[0.02em] md:flex"
          >
            <a
              href="#hand-showcase"
              className={`transition-opacity hover:opacity-70 ${
                onLight ? "text-[#121010]" : "text-white"
              }`}
            >
              Story
            </a>
            <a
              href="#product-showcase"
              className={`transition-opacity hover:opacity-70 ${
                onLight ? "text-[#121010]" : "text-white"
              }`}
            >
              Collection
            </a>
            <a
              href="#add-to-cart-section"
              className={`transition-opacity hover:opacity-70 ${
                onLight ? "text-[#121010]" : "text-white"
              }`}
            >
              Order Now
            </a>
            <a
              href="#faq-section"
              className={`transition-opacity hover:opacity-70 ${
                onLight ? "text-[#121010]" : "text-white"
              }`}
            >
              FAQ
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold tracking-[0.02em] backdrop-blur-md transition-colors ${
              onLight
                ? "border-[#121010]/25 bg-white/85 text-[#121010] hover:bg-[#121010] hover:text-white"
                : "border-white/40 bg-white/10 text-white hover:bg-white hover:text-[#121010]"
            }`}
          >
            Bag ({totalCartCount})
          </button>
        </div>

        {/* Floating White Mini-Cart Card in Hero (matching reference) */}
        {!onLight && (
          <button
            type="button"
            onClick={() => {
              if (totalCartCount > 0) setIsCartOpen(true);
              else cartSectionRef.current?.scrollIntoView({ behavior: "smooth" });
            }}
            className="pointer-events-auto hidden w-[265px] items-center gap-3 bg-white p-2.5 text-left text-[#121010] shadow-[0_14px_34px_rgba(24,2,6,0.28)] transition-transform hover:-translate-y-0.5 sm:flex"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-[#f3f1ee] p-1.5">
              <img
                src={activeDonutImage}
                alt={activeDonutAlt}
                className="h-full w-full object-contain"
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
              <div className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="font-bold tracking-[0.02em] uppercase text-[#121010]">
                  BERRÉ NOIR
                </span>
                <span className="truncate text-[#121010]/60">{activeBox.label}</span>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[#121010]">
                  ₹{lineTotal.toLocaleString("en-IN")}
                </span>
                <span className="font-medium text-[#121010]/75">
                  {totalCartCount > 0 ? "View Bag →" : "Order Now"}
                </span>
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Fixed falling + rotating donut across Hero -> Girl's Hand -> Santa's Hand */}
      <div
        ref={flyingRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-20 will-change-transform select-none"
      >
        <img
          src="/assets/chocolate-donut-fixed.svg"
          alt=""
          style={{ animation: "heroSpin360 14s linear infinite" }}
          className="h-full w-full object-contain drop-shadow-[0_26px_34px_rgba(24,2,6,0.45)] select-none"
        />
      </div>

      {/* Section 2: Pure White Editorial Copy (Left) + Sharp-Edge Hand Photo (Right) + Horizontal Marquee */}
      <section
        ref={sectionRef}
        id="hand-showcase"
        aria-label="Meet Berré Noir"
        className="relative flex w-full flex-col justify-between bg-white md:min-h-[96vh]"
      >
        <div className="grid flex-1 w-full grid-cols-1 items-center md:grid-cols-[1fr_auto]">
          {/* Left half: Editorial heading + copy stretching edge-to-edge */}
          <div className="flex h-full flex-col justify-start px-4 pt-8 pb-6 md:px-6 md:pt-20 md:pb-8 lg:px-8 lg:pt-24">
            <h2
              style={{ fontFamily: "var(--font-display)" }}
              className="mb-6 text-[clamp(1.75rem,2.8vw,2.75rem)] leading-[1.06] font-bold tracking-[-0.03em] text-[#121010] uppercase"
            >
              {SEC2_HEADING_WORDS.map((word, i) => (
                <React.Fragment key={`h-${i}`}>
                  <span
                    ref={(el) => {
                      sec2WordRefs.current[i] = el;
                    }}
                    style={{
                      opacity: 0.1,
                      color: isBerreNoirWord(word) ? HERO_RED : undefined,
                    }}
                    className="inline-block will-change-transform transition-colors duration-150"
                  >
                    {word}
                  </span>
                  {i < SEC2_HEADING_WORDS.length - 1 ? " " : ""}
                </React.Fragment>
              ))}
            </h2>

            <div className="flex flex-col gap-4 text-[clamp(1.12rem,1.45vw,1.38rem)] leading-[1.48] font-medium text-[#121010]/85">
              {SEC2_PARA_WORDS.map((words, pIdx) => {
                const offset =
                  SEC2_HEADING_WORDS.length +
                  SEC2_PARA_WORDS.slice(0, pIdx).reduce((acc, w) => acc + w.length, 0);
                return (
                  <p key={pIdx} className="m-0">
                    {words.map((word, wIdx) => (
                      <React.Fragment key={`p-${pIdx}-${wIdx}`}>
                        <span
                          ref={(el) => {
                            sec2WordRefs.current[offset + wIdx] = el;
                          }}
                          style={{
                            opacity: 0.1,
                            color: isBerreNoirWord(word) ? HERO_RED : undefined,
                          }}
                          className={`inline-block will-change-transform transition-colors duration-150 ${isBerreNoirWord(word) ? "font-bold" : ""
                            }`}
                        >
                          {word}
                        </span>
                        {wIdx < words.length - 1 ? " " : ""}
                      </React.Fragment>
                    ))}
                  </p>
                );
              })}
            </div>
          </div>

          {/* Right half: flush right, sharp edges, bigger */}
          <div className="relative flex h-full w-full items-center justify-end overflow-hidden">
            <div className="relative aspect-[1117/1408] h-full max-h-[62vh] w-full md:max-h-[96vh] md:w-auto md:max-w-full">
              <img
                src="/assets/portrait-without-donut.svg"
                alt="Hand ready to hold BERRÉ NOIR chocolate snowflake donut"
                className="relative z-10 block h-full w-full object-cover select-none"
              />

              <div
                ref={targetRef}
                id="donut-hand-target"
                style={{
                  left: "29.54%",
                  top: "29.55%",
                  width: "46.91%",
                  height: "35.09%",
                }}
                className="pointer-events-none absolute z-20"
              />

              <img
                ref={endFrameRef}
                src="/assets/chocolate-snowflake-hand.svg"
                alt="Hand holding BERRÉ NOIR chocolate snowflake donut"
                style={{ opacity: 0 }}
                className="pointer-events-none absolute inset-0 z-30 h-full w-full object-cover select-none"
              />
            </div>
          </div>
        </div>

        {/* Double Horizontal Letter-by-Letter Marquee */}
        <div className="sec2-horizontal-marquee" aria-label="Made for your most special moments">
          <div className="sec2-horizontal-track">
            <span>MADE FOR YOUR MOST SPECIAL MOMENTS. &nbsp;·&nbsp; MADE FOR YOUR MOST SPECIAL MOMENTS. &nbsp;·&nbsp; </span>
            <span aria-hidden="true">MADE FOR YOUR MOST SPECIAL MOMENTS. &nbsp;·&nbsp; MADE FOR YOUR MOST SPECIAL MOMENTS. &nbsp;·&nbsp; </span>
          </div>
          <div className="sec2-horizontal-track sec2-horizontal-track-reverse mt-2">
            <span>PURE CHOCOLATE · FRESH BERRIES · BITE-SIZE DONUTS · NO ADDED SUGAR · </span>
            <span aria-hidden="true">PURE CHOCOLATE · FRESH BERRIES · BITE-SIZE DONUTS · NO ADDED SUGAR · </span>
          </div>
        </div>
      </section>

      {/* Product Showcase Section (Dialed 3-Column Full-Width Architectural Grid) */}
      <section
        id="product-showcase"
        aria-label="Signature Donut Products"
        className="relative w-full border-t border-[#121010]/10 bg-white py-10 md:py-14"
      >
        <div className="grid w-full grid-cols-1 gap-2 md:grid-cols-3">
          {PRODUCT_SHOWCASE.map((prod) => (
            <button
              key={prod.name}
              type="button"
              onClick={() => {
                setSelectedFlavour(prod.flavourTitle);
                cartSectionRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              className="group flex flex-col items-stretch text-left outline-none"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#ebe9e6]">
                <img
                  src={prod.image}
                  alt={prod.name}
                  draggable={false}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] select-none"
                />

                {/* Comprehensive Hover Details & Ingredients Overlay (Desktop) */}
                <div className="hidden md:flex absolute inset-0 flex-col justify-between bg-[#150e0c]/84 p-5 text-white opacity-0 backdrop-blur-[6px] transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 sm:p-6">
                  <div>
                    <p className="m-0 text-[10px] font-semibold tracking-[0.2em] uppercase text-[#e6b89c]">
                      {prod.subtitle}
                    </p>
                    <h3
                      style={{ fontFamily: "var(--font-display)" }}
                      className="mt-1.5 mb-3 text-xl font-bold tracking-[-0.02em] uppercase text-white sm:text-2xl"
                    >
                      {prod.name}
                    </h3>
                    <p className="m-0 text-xs leading-relaxed text-white/85 sm:text-sm">
                      {prod.description}
                    </p>
                  </div>

                  <div className="border-t border-white/15 pt-4">
                    <span className="mb-2 block text-[10px] font-semibold tracking-[0.18em] uppercase text-white/60">
                      Key Ingredients
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {prod.ingredients.map((ing) => (
                        <span
                          key={ing}
                          className="border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white"
                        >
                          {ing}
                        </span>
                      ))}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/15 pt-3 text-[10px] tracking-[0.1em] uppercase text-white/70">
                      <span>{prod.notes}</span>
                      <span className="shrink-0 font-semibold text-white">Order Now →</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2 px-3 text-xs text-[#121010]">
                <span className="font-medium tracking-[0.04em] uppercase">{prod.name}</span>
                <span className="text-[#121010]/65">{prod.meta}</span>
              </div>
              <div className="mt-0.5 px-3 text-xs text-[#121010]/60">
                ₹{prod.price.toLocaleString("en-IN")}
              </div>
              {/* Mobile Touch Details & Ingredients (visible without hover) */}
              <div className="mt-2 px-3 pb-4 md:hidden">
                <p className="m-0 text-xs leading-relaxed text-[#121010]/75">
                  {prod.description}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {prod.ingredients.map((ing) => (
                    <span
                      key={ing}
                      className="border border-[#121010]/15 bg-[#faf9f8] px-2 py-0.5 text-[10px] font-medium text-[#121010]/80"
                    >
                      {ing}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Section 4: Dialed-Inspired Full-Bleed Dark Stage + Sharp White Add-to-Cart Card */}
      <section
        ref={cartSectionRef}
        id="add-to-cart-section"
        aria-label="Add Berré Noir to Cart"
        style={{
          background:
            "radial-gradient(circle at 55% 42%, #c4111e 0%, #8f0812 46%, #450208 100%)",
        }}
        className="relative w-full overflow-hidden text-white py-10 md:py-20"
      >
        <div className="grid w-full grid-cols-1 items-center gap-7 px-4 sm:px-6 lg:grid-cols-[1.28fr_0.72fr] lg:gap-10 lg:px-8 xl:grid-cols-[1.35fr_0.65fr]">
          {/* Left: Editorial Copy + Bottom Stats (left) & Product Donut (right-center) */}
          <div className="relative grid grid-cols-1 items-center gap-8 sm:grid-cols-[1fr_auto] sm:gap-2 lg:min-h-[540px]">
            <div className="relative z-10 flex h-full flex-col justify-between gap-10">
              {/* Top-left editorial copy */}
              <div className="max-w-[36ch]">
                <p className="m-0 text-[11px] font-semibold tracking-[0.22em] uppercase text-white/70">
                  Exclusive Launch · Bite-Size Donut
                </p>
                <h2
                  style={{ fontFamily: "var(--font-display)" }}
                  className="mt-2 mb-4 text-[clamp(2rem,3.3vw,3.1rem)] leading-[1.04] font-normal tracking-[-0.02em] uppercase text-white"
                >
                  Crafted For Pure Indulgence
                </h2>
                <p
                  style={{ fontFamily: "var(--font-display)" }}
                  className="m-0 text-[clamp(1.05rem,1.5vw,1.35rem)] leading-[1.45] text-white/88"
                >
                  Made in small batches with pure chocolate and fresh berries. Bite-size donuts crafted with no cake base and no compromise — delivered fresh across Mumbai within 2 days.
                </p>
              </div>

              {/* Bottom 3 Big Stat Callouts (Dialed reference style) */}
              <div className="grid grid-cols-3 gap-3 sm:flex sm:flex-wrap sm:items-end sm:gap-10">
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[clamp(2.2rem,3.6vw,3.2rem)] leading-none font-light tracking-[-0.03em] text-white">
                      100
                    </span>
                    <span className="text-sm font-medium text-white/80">%</span>
                  </div>
                  <span className="mt-1.5 block text-[11px] font-semibold tracking-[0.14em] uppercase text-white/75">
                    Pure Chocolate
                  </span>
                </div>

                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[clamp(2.2rem,3.6vw,3.2rem)] leading-none font-light tracking-[-0.03em] text-white">
                      0
                    </span>
                    <span className="text-sm font-medium text-white/80">g</span>
                  </div>
                  <span className="mt-1.5 block text-[11px] font-semibold tracking-[0.14em] uppercase text-white/75">
                    Added Sugar
                  </span>
                </div>

                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[clamp(2.2rem,3.6vw,3.2rem)] leading-none font-light tracking-[-0.03em] text-white">
                      2
                    </span>
                    <span className="text-sm font-medium text-white/80">Days</span>
                  </div>
                  <span className="mt-1.5 block text-[11px] font-semibold tracking-[0.14em] uppercase text-white/75">
                    Fresh Dispatch
                  </span>
                </div>
              </div>
            </div>

            {/* Product Donut Landing Target positioned cleanly beside copy & stats */}
            <div
              ref={cartBasketRef}
              className="relative flex items-center justify-center transition-transform duration-200 sm:-ml-4 lg:-ml-10 xl:-ml-14"
            >
              <div
                ref={cartTargetRef}
                id="donut-cart-target"
                className="pointer-events-none relative aspect-square w-[230px] sm:w-[380px] lg:w-[460px] xl:w-[500px]"
              >
                <img
                  ref={cartLandedRef}
                  src={activeDonutImage}
                  alt={activeDonutAlt}
                  style={{ opacity: 0 }}
                  className={`h-full w-full object-contain drop-shadow-[0_28px_40px_rgba(0,0,0,0.65)] select-none ${
                    selectedFlavour === "THE ORIGINAL BERRÉ" ? "scale-[1.18] sm:scale-[1.28]" : ""
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Right: Sharp-Edged White Card + Dark Translucent Details Panel */}
          <div className="flex w-full flex-col text-left shadow-[0_24px_60px_rgba(0,0,0,0.45)] lg:ml-auto lg:max-w-[500px]">
            {/* Top Crisp White Product Box */}
            <div className="bg-white p-6 text-[#121010] sm:p-7">
              <h3 className="m-0 text-[clamp(1.7rem,2.6vw,2.35rem)] leading-[1.05] font-normal tracking-[-0.02em] uppercase text-[#121010]">
                {activeFlavour.title}
              </h3>
              <p className="mt-2 mb-5 text-xs text-[#121010]/70">
                Exclusive Launch · Mid Cocoa Donut ·{" "}
                <span style={{ color: HERO_RED }} className="font-semibold">
                  Big Donut Coming Soon
                </span>
              </p>

              {/* Pack Size Selector Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#121010]/12 pb-3 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  {CART_BOXES.map((box) => {
                    const active = box.id === selectedBoxId;
                    return (
                      <button
                        key={box.id}
                        type="button"
                        onClick={() => setSelectedBoxId(box.id)}
                        className={`border px-2.5 py-1 text-xs font-medium transition-colors ${active
                            ? "border-[#121010] bg-[#121010] text-white"
                            : "border-[#121010]/20 bg-white text-[#121010] hover:border-[#121010]/50"
                          }`}
                      >
                        {box.label} · ₹{box.price.toLocaleString("en-IN")}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[#121010]/65">{activeBox.detail}</span>
              </div>

              <p className="mt-4 mb-5 text-xs leading-relaxed text-[#121010]/75 sm:text-sm">
                {activeFlavour.desc}
              </p>

              {/* Split Sharp Action Bar: Qty on left + Add to cart & Price on right */}
              <div className="grid grid-cols-[106px_1fr] overflow-hidden sm:grid-cols-[120px_1fr]">
                <div className="flex items-center justify-between bg-[#c4bcb6]/60 px-3 py-3 text-xs font-medium text-[#121010]">
                  <span className="text-[#121010]/75">Qty</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="px-1 text-sm font-semibold hover:text-[#8f0812]"
                    >
                      −
                    </button>
                    <span className="min-w-[1.2ch] text-center font-semibold">{qty}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQty((q) => q + 1)}
                      className="px-1 text-sm font-semibold hover:text-[#8f0812]"
                    >
                      +
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="flex items-center justify-between bg-[#2a1d17] px-5 py-3 text-xs font-semibold tracking-[0.04em] text-white transition-colors hover:bg-[#8f0812] sm:text-sm"
                >
                  <span>{justAdded ? "Added to cart ✓" : "Add to cart"}</span>
                  <span>₹{lineTotal.toLocaleString("en-IN")}</span>
                </button>
              </div>

              {cartItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  style={{ color: HERO_RED }}
                  className="mt-3 w-full border border-[#8f0812]/30 py-2 text-center text-xs font-semibold tracking-[0.1em] uppercase transition-colors hover:bg-[#8f0812]/5"
                >
                  Open Side Bag ({totalCartCount}) · ₹{cartSubtotal.toLocaleString("en-IN")} →
                </button>
              )}
            </div>

            {/* Bottom Dark Translucent Panel (Nutrition Facts + Ingredients + Flavours + Nuts + Craft Facts) */}
            <div className="border-t border-white/15 bg-[#380308]/85 p-6 text-white backdrop-blur-md sm:p-7">
              {/* Nutrition Facts Accordion (Reference Style) */}
              <div className="border-b border-white/20">
                <button
                  type="button"
                  aria-expanded={nutritionOpen}
                  aria-controls="cart-nutrition-panel"
                  onClick={() => setNutritionOpen((prev) => !prev)}
                  className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent pt-1 pb-3.5 text-left text-white transition-opacity hover:opacity-85"
                >
                  <span
                    style={{ fontFamily: "var(--font-display)" }}
                    className="text-2xl font-normal tracking-[-0.015em]"
                  >
                    Nutrition Facts
                  </span>
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                    className={`h-4 w-4 text-white/85 transition-transform duration-300 ${
                      nutritionOpen ? "rotate-180" : ""
                    }`}
                  >
                    <path
                      d="M5 7.5L10 12.5L15 7.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <div
                  id="cart-nutrition-panel"
                  role="region"
                  aria-label="Nutrition Facts"
                  className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                    nutritionOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="pb-4 text-xs">
                      <div className="mb-2 flex items-center justify-between pb-1.5 text-[11px] text-white/80">
                        <span>Serving Size: 1 Bite-Size Donut ({activeBox.label})</span>
                        <span className="font-semibold text-white">%DV</span>
                      </div>

                      <div className="divide-y divide-white/10">
                        {[
                          { label: "Calories", val: "—", dv: "", indent: false, strong: true },
                          { label: "Total Fat", val: "—", dv: "—", indent: false, strong: true },
                          { label: "Saturated Fat", val: "—", dv: "—", indent: true, strong: false },
                          { label: "Trans Fat", val: "0g", dv: "0%", indent: true, strong: false },
                          { label: "Cholesterol", val: "—", dv: "—", indent: false, strong: true },
                          { label: "Sodium", val: "—", dv: "—", indent: false, strong: true },
                          { label: "Total Carbohydrate", val: "—", dv: "—", indent: false, strong: true },
                          { label: "Includes Added Sugars", val: "0g", dv: "0%", indent: true, strong: false },
                          { label: "Gluten", val: "0g", dv: "0%", indent: false, strong: true },
                          { label: "Preservatives", val: "0g", dv: "0%", indent: false, strong: true },
                          { label: "Protein", val: "—", dv: "", indent: false, strong: true },
                        ].map((row) => (
                          <div
                            key={row.label}
                            className="grid grid-cols-[1fr_auto_44px] items-center gap-3 py-1.5"
                          >
                            <span
                              className={`${
                                row.indent ? "pl-3 text-white/60" : "text-white/95"
                              } ${row.strong ? "font-medium" : "font-normal"}`}
                            >
                              {row.label}
                            </span>
                            <span className="text-right font-medium text-white/90">
                              {row.val}
                            </span>
                            <span className="text-right text-white/75">
                              {row.dv}
                            </span>
                          </div>
                        ))}
                      </div>

                      <p className="mt-2.5 mb-0 text-[10px] text-white/55">
                        Values marked — will be updated with certified lab testing per batch.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ingredients Accordion (Directly Below Nutrition Facts) */}
              <div className="mb-5 border-b border-white/20">
                <button
                  type="button"
                  aria-expanded={ingredientsOpen}
                  aria-controls="cart-ingredients-panel"
                  onClick={() => setIngredientsOpen((prev) => !prev)}
                  className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent py-3.5 text-left text-white transition-opacity hover:opacity-85"
                >
                  <span
                    style={{ fontFamily: "var(--font-display)" }}
                    className="text-2xl font-normal tracking-[-0.015em]"
                  >
                    Ingredients
                  </span>
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                    className={`h-4 w-4 text-white/85 transition-transform duration-300 ${
                      ingredientsOpen ? "rotate-180" : ""
                    }`}
                  >
                    <path
                      d="M5 7.5L10 12.5L15 7.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <div
                  id="cart-ingredients-panel"
                  role="region"
                  aria-label={`${activeProduct.name} ingredients`}
                  className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                    ingredientsOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="pb-4 text-xs leading-relaxed text-white/85">
                      <p className="m-0 mb-2 text-[11px] font-semibold tracking-[0.12em] uppercase text-white/65">
                        {activeProduct.name} · {activeProduct.subtitle}
                      </p>
                      <ul className="m-0 mb-2.5 flex list-none flex-wrap gap-1.5 p-0">
                        {activeProduct.ingredients.map((ing) => (
                          <li
                            key={ing}
                            className="border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white"
                          >
                            {ing}
                          </li>
                        ))}
                        {selectedNutIds.length > 0 && (
                          <li className="border border-white/40 bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-white">
                            + Mix Nuts (Add-On)
                          </li>
                        )}
                      </ul>
                      <p className="m-0 text-[11px] text-white/70">
                        {activeProduct.notes}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Three Signature Flavours */}
              <div className="mb-5">
                <span className="mb-2.5 block text-[11px] font-semibold tracking-[0.16em] uppercase text-white/65">
                  Three Signature Flavours
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SIGNATURE_COLLECTION.map((flav) => {
                    const active = flav.title === selectedFlavour;
                    return (
                      <button
                        key={flav.title}
                        type="button"
                        onClick={() => setSelectedFlavour(flav.title)}
                        className={`border px-3 py-1.5 text-[11px] font-semibold tracking-[0.06em] uppercase transition-colors ${active
                            ? "border-white bg-white text-[#121010]"
                            : "border-white/25 bg-transparent text-white/85 hover:border-white/60"
                          }`}
                      >
                        {flav.title}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Nuts Add-On */}
              <div className="mb-5">
                <span className="mb-2.5 block text-[11px] font-semibold tracking-[0.16em] uppercase text-white/65">
                  Add Nuts (Optional)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CART_NUTS.map((nut) => {
                    const active = selectedNutIds.includes(nut.id);
                    return (
                      <button
                        key={nut.id}
                        type="button"
                        onClick={() => toggleNut(nut.id)}
                        className={`border px-2.5 py-1 text-[11px] font-medium transition-colors ${active
                            ? "border-white bg-white/20 text-white"
                            : "border-white/20 bg-transparent text-white/75 hover:border-white/50"
                          }`}
                      >
                        {nut.label} +₹{nut.price}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dialed-Style Facts Table */}
              <div className="border-t border-white/15 pt-4">
                <div
                  style={{ fontFamily: "var(--font-display)" }}
                  className="mb-3 text-base font-normal text-white"
                >
                  Craft &amp; Launch Details
                </div>
                <div className="divide-y divide-white/10 text-xs">
                  <div className="flex items-center justify-between py-2">
                    <span className="text-white/75">Exclusive Launch</span>
                    <span className="text-white">Bite-Size Donut · 18th Dec</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-white/75">Big Donut</span>
                    <span className="text-white/90">Coming Soon</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-white/75">Format &amp; Base</span>
                    <span className="text-white">Bite-Size Donut · 100% Pure Chocolate</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-white/75">Mumbai Delivery</span>
                    <span className="text-white">Within 2 Days of Order</span>
                  </div>
                </div>
              </div>

              {/* Inline Order Bag Summary */}
              {cartItems.length > 0 && (
                <div className="mt-5 border-t border-white/20 pt-4">
                  <div className="mb-2.5 flex items-center justify-between text-xs">
                    <span className="font-semibold tracking-[0.14em] uppercase text-white">
                      Your Order Bag ({totalCartCount})
                    </span>
                    <span className="text-sm font-bold text-white">
                      ₹{cartSubtotal.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {cartItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-3 text-xs text-white/85"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            {item.boxLabel} × {item.qty}
                          </div>
                          <div className="text-white/65">
                            {item.flavour}
                            {item.nuts.length ? ` · + ${item.nuts.join(", ")}` : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-white">
                            ₹{(item.unitPrice * item.qty).toLocaleString("en-IN")}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${item.boxLabel}`}
                            onClick={() => removeCartItem(item.id)}
                            className="text-sm leading-none text-white/55 hover:text-white"
                          >
                            ×
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <a
                    href={buildWhatsAppHref()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex w-full items-center justify-center bg-white px-5 py-3 text-xs font-semibold tracking-[0.12em] uppercase text-[#121010] transition-opacity hover:opacity-90"
                  >
                    Complete Order on WhatsApp →
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Editorial Lookbook Gallery */}
      <section
        id="gallery-showcase"
        aria-label="Berré Noir Lookbook Gallery"
        className="relative w-full bg-white py-6 md:py-10"
      >
        <div className="grid w-full grid-cols-2 gap-2 md:grid-cols-4">
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#f5f3f0]">
            <img
              src="/assets/gallery-1-flatlay.jpg"
              alt="BERRÉ NOIR chocolate and fresh berry donuts flat lay"
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03] select-none"
            />
          </div>
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#f5f3f0]">
            <img
              src="/assets/gallery-3-elevator-hand.jpg"
              alt="Hand holding BERRÉ NOIR chocolate snowflake donut"
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03] select-none"
            />
          </div>
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#f5f3f0]">
            <img
              src="/assets/gallery-4-hand-berry.jpg"
              alt="Hand holding chocolate berry donut with strawberries, raspberries and blueberries"
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03] select-none"
            />
          </div>
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#f5f3f0]">
            <img
              src="/assets/gallery-2-berries-chocolate.jpg"
              alt="BERRÉ NOIR snowflake donut surrounded by fresh strawberries, blueberries and dark chocolate"
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03] select-none"
            />
          </div>
        </div>

        <div className="mt-2 grid w-full grid-cols-1 gap-2 md:grid-cols-[1fr_1.45fr]">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#f5f3f0] md:aspect-auto md:h-[320px] lg:h-[380px]">
            <img
              src="/assets/gallery-5-coffee-table.jpg"
              alt="BERRÉ NOIR chocolate snowflake donuts served alongside coffee"
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03] select-none"
            />
          </div>
          <div className="relative w-full overflow-hidden bg-white md:h-[320px] lg:h-[380px]">
            <img
              src="/assets/gallery-6-festive-lineup.jpg"
              alt="BERRÉ NOIR festive chocolate berry donuts and holiday chocolate pieces"
              draggable={false}
              className="h-full w-full object-contain transition-transform duration-500 hover:scale-[1.02] select-none"
            />
          </div>
        </div>
      </section>

      {/* Section 6: Slit Type Frequently Asked Questions */}
      <div id="faq-section">
        <SlitTypeFaq
          items={FAQ_ITEMS}
          headline={"Before you\norder"}
          intro="Every BERRÉ NOIR box is made on demand with fresh berries and pure chocolate. Here is everything to know before you order."
          palette={{ paper: "#ffffff", ink: HERO_RED, onInk: "#ffffff" }}
          theme="light"
          categories={["Freshness", "Delivery", "Ingredients", "Launch"]}
          ticker={[
            "MADE ON DEMAND",
            "FRESH BERRIES & PURE CHOCOLATE",
            "DELIVERED IN 2 DAYS",
            "MUMBAI EXCLUSIVE",
            "BITE-SIZE DONUTS · GLUTEN-FREE",
          ]}
          contact={{
            prompt: "Still have a question?",
            label: "Message us on WhatsApp",
            href: "https://wa.me/918356918580",
          }}
          displayFont="var(--font-display)"
          defaultOpen={0}
        />
      </div>

      {/* Side-View Cart Drawer (WhatsApp + QR + Invoice + Mumbai Pincode Verification) */}
      <CartDrawer
        open={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        onRemoveItem={removeCartItem}
        onUpdateQty={updateCartQty}
      />
    </>
  );
}

export default HandShowcaseSection;
