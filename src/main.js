import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

// 0. Smooth scroll + Header contrast toggle when scrolling past the crimson hero
const lenis = new Lenis({
  duration: 1.35,
  wheelMultiplier: 0.9,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true,
});
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

const siteHeader = document.querySelector('.site-header');
const heroStage = document.getElementById('hero-stage');
function updateHeaderTheme() {
  if (!siteHeader || !heroStage) return;
  const threshold = heroStage.offsetTop + heroStage.offsetHeight - 64;
  siteHeader.classList.toggle('is-on-light', window.scrollY >= threshold);
}
window.addEventListener('scroll', updateHeaderTheme, { passive: true });
updateHeaderTheme();

// 0b. Framed 120-Frame JPG Scrollytelling Canvas (smooth lerp damping)
const SCROLLY_COUNT = 120;
const scrollyCanvas = document.getElementById('scrolly-canvas');
const scrollyRunway = document.getElementById('scrolly-experience');
const scrollyFrame = document.querySelector('.scrolly-frame');
const scrollyCounter = document.getElementById('scrolly-counter');
const scrollyBeats = Array.from(document.querySelectorAll('[data-scrolly-beat]'));

if (scrollyCanvas && scrollyRunway) {
  const ctx = scrollyCanvas.getContext('2d');
  const frames = new Array(SCROLLY_COUNT);
  let activeFrame = 0;
  let targetScrollyP = 0;
  let smoothScrollyP = 0;

  function resizeScrolly() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = scrollyFrame ? scrollyFrame.clientWidth : window.innerWidth;
    const h = scrollyFrame ? scrollyFrame.clientHeight : window.innerHeight;
    scrollyCanvas.width = Math.floor(w * dpr);
    scrollyCanvas.height = Math.floor(h * dpr);
    drawScrollyFrame(activeFrame);
  }

  function drawScrollyFrame(idx) {
    const img = frames[idx] || frames.find((f) => f && f.complete && f.naturalWidth > 0);
    if (!img || !img.complete || !img.naturalWidth || !ctx) return;

    const cw = scrollyCanvas.width;
    const ch = scrollyCanvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  const firstImg = new Image();
  firstImg.onload = () => drawScrollyFrame(0);
  firstImg.src = '/assets/scrolly/frame_000.jpg?v=2';
  frames[0] = firstImg;

  let cursor = 1;
  function loadBatch() {
    const end = Math.min(SCROLLY_COUNT, cursor + 8);
    for (let i = cursor; i < end; i++) {
      const im = new Image();
      im.src = `/assets/scrolly/frame_${String(i).padStart(3, '0')}.jpg?v=2`;
      if (im.decode) im.decode().catch(() => {});
      frames[i] = im;
    }
    cursor = end;
    if (cursor < SCROLLY_COUNT) {
      setTimeout(loadBatch, 35);
    }
  }
  loadBatch();

  resizeScrolly();
  window.addEventListener('resize', resizeScrolly);

  ScrollTrigger.create({
    trigger: '#scrolly-experience',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => {
      targetScrollyP = Math.max(0, Math.min(1, self.progress));
    },
  });

  gsap.ticker.add(() => {
    if (Math.abs(targetScrollyP - smoothScrollyP) < 0.0004) return;
    smoothScrollyP += (targetScrollyP - smoothScrollyP) * 0.14;
    const idx = Math.min(SCROLLY_COUNT - 1, Math.max(0, Math.round(smoothScrollyP * (SCROLLY_COUNT - 1))));
    if (idx !== activeFrame) {
      activeFrame = idx;
      drawScrollyFrame(activeFrame);
    }
    const beatIdx = Math.min(3, Math.floor(smoothScrollyP * 4));
    scrollyBeats.forEach((el, i) => el.classList.toggle('is-active', i === beatIdx));
    if (scrollyCounter) {
      scrollyCounter.textContent = `${String(beatIdx + 1).padStart(2, '0')} / 04`;
    }
  });
}

// 1. One-by-One Shopping Gallery Viewer (All Studio & Pack Images)
const gallerySlides = [
  { src: '/assets/new-hero-studio.png', label: 'Studio Signature', alt: 'BERRÉ NOIR studio signature donut' },
  { src: '/assets/new-chocolate-glazed.png', label: 'Midnight Noir', alt: 'BERRÉ NOIR chocolate berry glazed donut' },
  { src: '/assets/new-berry-cream.png', label: 'Blanc de Berry', alt: 'BERRÉ NOIR berry-glazed chocolate cream donut' },
  { src: '/assets/new-gourmet-berry.png', label: 'Ruby Indulgence', alt: 'BERRÉ NOIR gourmet berry chocolate donut' },
  { src: '/assets/new-chocolate-closeup.png', label: 'Big Donuts · Box of 2', alt: 'BERRÉ NOIR chocolate berry glazed donut close-up' },
  { src: '/assets/new-assortment.png', label: 'Big Donuts · Box of 4', alt: 'BERRÉ NOIR glossy berry and nut donut assortment' },
  { src: '/assets/donut-six-pack.jpg', label: 'Big Donuts · Box of 6', alt: 'BERRÉ NOIR 6-pack marbled chocolate and berry donuts' },
  { src: '/assets/bite-pack-6.jpg', label: 'Bite Size Donuts · Box of 6', alt: 'BERRÉ NOIR Bite Size Donuts Box of 6' },
  { src: '/assets/bite-pack-12.jpg', label: 'Bite Size Donuts · Box of 12', alt: 'BERRÉ NOIR Bite Size Donuts Box of 12' },
  { src: '/assets/bite-pack-18.jpg', label: 'Bite Size Donuts · Box of 18', alt: 'BERRÉ NOIR Bite Size Donuts Box of 18' },
  { src: '/assets/dark-chocolate-edition.jpg', label: 'Dark Chocolate Edition', alt: 'BERRÉ NOIR Dark Chocolate Edition donut' },
  { src: '/assets/donut-bite-ref.jpg', label: 'Signature Bite View', alt: 'BERRÉ NOIR chocolate berry donut with bite' },
  { src: '/assets/donut-classic.png', label: 'Classic Berry Bite', alt: 'BERRÉ NOIR classic chocolate berry donut' },
  { src: '/assets/donut-nut.png', label: 'Berry & Toasted Nut', alt: 'BERRÉ NOIR berry nut chocolate glazed donut' },
  { src: '/assets/donut-delight.png', label: 'Orchard Berry Delight', alt: 'BERRÉ NOIR berry-topped chocolate donut delight' },
  { src: '/assets/donut-lifestyle.png', label: 'Studio Hold Close-Up', alt: 'BERRÉ NOIR berry-topped chocolate donut lifestyle close-up' },
  { src: '/assets/donut-macro.png', label: 'Ganache & Berry Macro', alt: 'BERRÉ NOIR glossy chocolate berry donut close-up' },
  { src: '/assets/donut-decadent.png', label: 'Decadent Chocolate', alt: 'BERRÉ NOIR decadent chocolate berry donut' },
  { src: '/assets/donut-gourmet.png', label: 'Gourmet Berry Nut', alt: 'BERRÉ NOIR gourmet chocolate berry nut donut' },
  { src: '/assets/donut-hindi-delight.png', label: 'Mumbai Launch Edition', alt: 'BERRÉ NOIR chocolate berry delight' },
  { src: '/assets/berre-noir-hand.svg', label: 'Editorial Hand Hold', alt: 'Hand holding BERRÉ NOIR donut' },
  { src: '/assets/berre-noir-nuts.svg', label: 'Berry & Pistachio Ring', alt: 'BERRÉ NOIR berry and toasted nut donut' },
  { src: '/assets/berre-noir-teaser.jpg', label: 'Sensora Campaign', alt: 'BERRÉ NOIR by Sensora campaign poster' },
];

const galleryMain = document.getElementById('gallery-main');
const galleryCounter = document.getElementById('gallery-counter');
const galleryPrev = document.getElementById('gallery-prev');
const galleryNext = document.getElementById('gallery-next');
let galleryIdx = 0;

function showGallerySlide(idx) {
  galleryIdx = (idx + gallerySlides.length) % gallerySlides.length;
  const slide = gallerySlides[galleryIdx];
  if (galleryMain) {
    galleryMain.src = slide.src;
    galleryMain.alt = slide.alt;
  }
  if (galleryCounter) {
    galleryCounter.textContent = `${String(galleryIdx + 1).padStart(2, '0')} / ${String(gallerySlides.length).padStart(2, '0')} · ${slide.label}`;
  }
}

galleryPrev?.addEventListener('click', () => showGallerySlide(galleryIdx - 1));
galleryNext?.addEventListener('click', () => showGallerySlide(galleryIdx + 1));

// 2. Product Configurator & Bag Drawer + Mini Card Sync
let selectedBox = 'Big Donuts · Box of 4';
let selectedPrice = 750;
let selectedFinish = 'The Berré Doughnut';
const selectedNuts = new Map();
let qty = 1;
const cart = [];

function formatINR(amount) {
  return `₹${Number(amount).toLocaleString('en-IN')}`;
}

function getNutsTotal() {
  let sum = 0;
  selectedNuts.forEach((p) => {
    sum += p;
  });
  return sum;
}

function getUnitPrice() {
  return selectedPrice + getNutsTotal();
}

function updatePriceDisplay() {
  const total = getUnitPrice();
  if (priceEl) priceEl.textContent = formatINR(total);
  if (miniCardPrice) miniCardPrice.textContent = formatINR(total);
}

const priceEl = document.getElementById('selected-price');
const flavourDescEl = document.getElementById('flavour-desc');
const miniCardPrice = document.getElementById('mini-card-price');
const miniCardPack = document.getElementById('mini-card-pack');
const miniCardImg = document.getElementById('mini-card-img');
const qtyValueEl = document.getElementById('qty-value');
const bagCountEl = document.getElementById('bag-count');
const bagItemsEl = document.getElementById('bag-items');
const bagSubtotalEl = document.getElementById('bag-subtotal');
const checkoutBtn = document.getElementById('checkout-btn');
const checkoutConfirm = document.getElementById('checkout-confirm');

document.querySelectorAll('#box-options .pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#box-options .pill-btn').forEach((b) => b.classList.remove('is-selected'));
    btn.classList.add('is-selected');
    selectedBox = btn.dataset.box;
    selectedPrice = Number(btn.dataset.price);
    updatePriceDisplay();
    if (miniCardPack) miniCardPack.textContent = selectedBox;
    if (btn.dataset.preview) {
      const matchIdx = gallerySlides.findIndex((s) => s.src === btn.dataset.preview);
      if (matchIdx >= 0) {
        showGallerySlide(matchIdx);
      } else if (galleryMain) {
        galleryMain.src = btn.dataset.preview;
      }
      if (miniCardImg) miniCardImg.src = btn.dataset.preview;
    }
  });
});

document.querySelectorAll('#finish-options .pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#finish-options .pill-btn').forEach((b) => b.classList.remove('is-selected'));
    btn.classList.add('is-selected');
    selectedFinish = btn.dataset.finish;
    if (flavourDescEl && btn.dataset.desc) {
      flavourDescEl.textContent = btn.dataset.desc;
    }
    if (btn.dataset.preview) {
      const matchIdx = gallerySlides.findIndex((s) => s.src === btn.dataset.preview);
      if (matchIdx >= 0) {
        showGallerySlide(matchIdx);
      } else if (galleryMain) {
        galleryMain.src = btn.dataset.preview;
      }
      if (miniCardImg) miniCardImg.src = btn.dataset.preview;
    }
  });
});

// Add Nuts optional add-ons (multi-select)
document.querySelectorAll('#nut-options .pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nut = btn.dataset.nut;
    const nutPrice = Number(btn.dataset.nutPrice);
    if (selectedNuts.has(nut)) {
      selectedNuts.delete(nut);
      btn.classList.remove('is-selected');
    } else {
      selectedNuts.set(nut, nutPrice);
      btn.classList.add('is-selected');
    }
    updatePriceDisplay();
  });
});

// 03 · Signature Collection card -> select flavour & scroll to pre-order
document.querySelectorAll('[data-select-finish]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.selectFinish;
    const match = document.querySelector(`#finish-options .pill-btn[data-finish="${target}"]`);
    if (match) match.click();
    document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
  });
});

document.getElementById('qty-minus').addEventListener('click', () => {
  if (qty > 1) {
    qty -= 1;
    qtyValueEl.textContent = String(qty);
  }
});

document.getElementById('qty-plus').addEventListener('click', () => {
  qty += 1;
  qtyValueEl.textContent = String(qty);
});

const bagDrawer = document.getElementById('bag-drawer');
const bagBackdrop = document.getElementById('bag-backdrop');

function openBag() {
  bagDrawer.hidden = false;
  bagBackdrop.hidden = false;
}

function closeBag() {
  bagDrawer.hidden = true;
  bagBackdrop.hidden = true;
}

document.getElementById('bag-open-btn').addEventListener('click', openBag);
document.getElementById('bag-close-btn').addEventListener('click', closeBag);
bagBackdrop.addEventListener('click', closeBag);

function renderBag() {
  const totalCount = cart.reduce((acc, item) => acc + item.qty, 0);
  const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

  bagCountEl.textContent = String(totalCount);
  bagSubtotalEl.textContent = formatINR(subtotal);
  checkoutBtn.disabled = cart.length === 0;

  if (cart.length === 0) {
    bagItemsEl.innerHTML = '<p class="bag-empty">Your pre-order bag is currently empty.</p>';
    return;
  }

  bagItemsEl.innerHTML = cart
    .map(
      (item, index) => `
      <div class="bag-item">
        <div>
          <p class="bag-item-title">BERRÉ NOIR — ${item.box}</p>
          <p class="bag-item-meta">${item.finish}${item.nuts ? ` · + ${item.nuts}` : ''} · Qty ${item.qty} · ${formatINR(item.price * item.qty)}</p>
        </div>
        <button type="button" class="bag-item-remove" data-remove="${index}">Remove</button>
      </div>
    `
    )
    .join('');

  bagItemsEl.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cart.splice(Number(btn.dataset.remove), 1);
      checkoutConfirm.hidden = true;
      renderBag();
    });
  });
}

document.getElementById('add-to-bag-btn').addEventListener('click', () => {
  const nutsList = Array.from(selectedNuts.entries())
    .map(([name, p]) => `${name} (+₹${p})`)
    .join(', ');
  const unitPrice = getUnitPrice();
  const existing = cart.find(
    (i) => i.box === selectedBox && i.finish === selectedFinish && i.nuts === nutsList
  );
  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({
      box: selectedBox,
      finish: selectedFinish,
      nuts: nutsList,
      price: unitPrice,
      qty,
    });
  }
  checkoutConfirm.hidden = true;
  renderBag();
  openBag();
});

const WHATSAPP_NUMBER = '918356918580';
const STORAGE_KEY = 'sensora_mumbai_customer';
const whatsappFallbackLink = document.getElementById('whatsapp-fallback-link');
const customerNameInput = document.getElementById('customer-name');
const customerPhoneInput = document.getElementById('customer-phone');
const customerAddressInput = document.getElementById('customer-address');
const customerPincodeInput = document.getElementById('customer-pincode');
const bagErrorEl = document.getElementById('bag-error');

// Restore saved customer details if present
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  if (saved) {
    if (customerNameInput && saved.name) customerNameInput.value = saved.name;
    if (customerPhoneInput && saved.phone) customerPhoneInput.value = saved.phone;
    if (customerAddressInput && saved.address) customerAddressInput.value = saved.address;
    if (customerPincodeInput && saved.pincode) customerPincodeInput.value = saved.pincode;
  }
} catch {
  // ignore storage errors
}

function showBagError(msg, focusEl) {
  if (bagErrorEl) {
    bagErrorEl.textContent = msg;
    bagErrorEl.hidden = false;
  }
  focusEl?.focus();
}

checkoutBtn.addEventListener('click', () => {
  if (cart.length === 0) return;
  if (bagErrorEl) bagErrorEl.hidden = true;

  const customerName = customerNameInput?.value.trim() || '';
  const customerPhone = (customerPhoneInput?.value || '').replace(/\D/g, '');
  const customerAddress = customerAddressInput?.value.trim() || '';
  const customerPincode = (customerPincodeInput?.value || '').replace(/\D/g, '');

  if (customerName.length < 2) {
    return showBagError('Please enter your full name.', customerNameInput);
  }
  if (customerPhone.length < 10) {
    return showBagError('Please enter a valid 10-digit mobile number.', customerPhoneInput);
  }
  if (customerAddress.length < 8) {
    return showBagError('Please enter your complete Mumbai delivery address.', customerAddressInput);
  }
  if (!/^\d{6}$/.test(customerPincode)) {
    return showBagError('Please enter a valid 6-digit Mumbai pincode.', customerPincodeInput);
  }

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        name: customerName,
        phone: customerPhone,
        address: customerAddress,
        pincode: customerPincode,
      })
    );
  } catch {
    // ignore storage errors
  }

  const orderRef = `BN-${Date.now().toString(36).toUpperCase().slice(-5)}`;
  const lines = cart.map(
    (item, idx) =>
      `${idx + 1}. BERRÉ NOIR — ${item.box} (${item.finish}${item.nuts ? ` | Add Nuts: ${item.nuts}` : ''}) × ${item.qty} = ${formatINR(item.price * item.qty)}`
  );
  const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);
  const message = [
    `Hello Sensora Mumbai! Pre-Order Ref: ${orderRef}`,
    '',
    '*Order Details:*',
    ...lines,
    `Subtotal: ${formatINR(subtotal)}`,
    '',
    '*Customer & Mumbai Delivery Address:*',
    `Name: ${customerName}`,
    `Phone: ${customerPhone}`,
    `Address: ${customerAddress}`,
    `Pincode: ${customerPincode}`,
    '',
    'Please share the UPI / payment link. Once payment is done, my order will be delivered within 2 days from the date of order creation.',
  ].join('\n');

  const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  if (whatsappFallbackLink) whatsappFallbackLink.href = waUrl;
  checkoutConfirm.hidden = false;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
});

// 6. FAQ Accordion
document.querySelectorAll('.faq-trigger').forEach((trigger) => {
  trigger.addEventListener('click', () => {
    const expanded = trigger.getAttribute('aria-expanded') === 'true';
    const panel = trigger.nextElementSibling;
    const icon = trigger.querySelector('.faq-icon');
    trigger.setAttribute('aria-expanded', String(!expanded));
    if (panel) panel.hidden = expanded;
    if (icon) icon.textContent = expanded ? '+' : '−';
  });
});

// 7. Flash Launch Pop-up Banner
const promoPopup = document.getElementById('promo-popup');
const promoBackdrop = document.getElementById('promo-backdrop');
const promoCloseBtn = document.getElementById('promo-close-btn');
const promoBannerLink = document.getElementById('promo-banner-link');
const promoCtaBtn = document.getElementById('promo-cta-btn');

function openPromoPopup() {
  if (promoPopup) promoPopup.hidden = false;
  if (promoBackdrop) promoBackdrop.hidden = false;
}

function closePromoPopup() {
  if (promoPopup) promoPopup.hidden = true;
  if (promoBackdrop) promoBackdrop.hidden = true;
}

if (promoPopup && promoBackdrop) {
  setTimeout(openPromoPopup, 350);
  promoCloseBtn?.addEventListener('click', closePromoPopup);
  promoBackdrop.addEventListener('click', closePromoPopup);
  [promoBannerLink, promoCtaBtn].forEach((el) => {
    el?.addEventListener('click', closePromoPopup);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !promoPopup.hidden) closePromoPopup();
  });
}
