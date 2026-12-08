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

// 1. One-by-One Shopping Gallery Viewer
const gallerySlides = [
  { src: '/assets/new-hero-studio.png', label: 'Studio Signature', alt: 'BERRÉ NOIR studio signature donut' },
  { src: '/assets/new-chocolate-glazed.png', label: 'Midnight Noir', alt: 'BERRÉ NOIR chocolate berry glazed donut' },
  { src: '/assets/new-berry-cream.png', label: 'Blanc de Berry', alt: 'BERRÉ NOIR berry-glazed chocolate cream donut' },
  { src: '/assets/new-gourmet-berry.png', label: 'Ruby Indulgence', alt: 'BERRÉ NOIR gourmet berry chocolate donut' },
  { src: '/assets/new-chocolate-closeup.png', label: 'Nutty Affair', alt: 'BERRÉ NOIR chocolate berry glazed donut close-up' },
  { src: '/assets/new-assortment.png', label: 'Triple Temptation', alt: 'BERRÉ NOIR glossy berry and nut donut assortment' },
  { src: '/assets/dark-chocolate-edition.jpg', label: 'Dark Chocolate Edition', alt: 'BERRÉ NOIR Dark Chocolate Edition donut' },
  { src: '/assets/donut-six-pack.jpg', label: '6-Pack Marbled Edition', alt: 'BERRÉ NOIR 6-pack marbled chocolate and berry donuts' },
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
let selectedFinish = 'The Original Berré';
let qty = 1;
const cart = [];

function formatINR(amount) {
  return `₹${Number(amount).toLocaleString('en-IN')}`;
}

const priceEl = document.getElementById('selected-price');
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
    priceEl.textContent = formatINR(selectedPrice);
    if (miniCardPrice) miniCardPrice.textContent = formatINR(selectedPrice);
    if (miniCardPack) miniCardPack.textContent = selectedBox;
  });
});

document.querySelectorAll('#finish-options .pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#finish-options .pill-btn').forEach((b) => b.classList.remove('is-selected'));
    btn.classList.add('is-selected');
    selectedFinish = btn.dataset.finish;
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
          <p class="bag-item-meta">${item.finish} · Qty ${item.qty} · ${formatINR(item.price * item.qty)}</p>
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
  const existing = cart.find((i) => i.box === selectedBox && i.finish === selectedFinish);
  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({
      box: selectedBox,
      finish: selectedFinish,
      price: selectedPrice,
      qty,
    });
  }
  checkoutConfirm.hidden = true;
  renderBag();
  openBag();
});

const WHATSAPP_NUMBER = '918356918580';
const whatsappFallbackLink = document.getElementById('whatsapp-fallback-link');
const customerNameInput = document.getElementById('customer-name');
const customerAddressInput = document.getElementById('customer-address');

checkoutBtn.addEventListener('click', () => {
  if (cart.length === 0) return;
  const customerName = customerNameInput?.value.trim() || '[Please enter your name]';
  const customerAddress = customerAddressInput?.value.trim() || '[Please enter your Mumbai delivery address & pincode]';

  const lines = cart.map(
    (item, idx) =>
      `${idx + 1}. BERRÉ NOIR — ${item.box} (${item.finish}) × ${item.qty} = ${formatINR(item.price * item.qty)}`
  );
  const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);
  const message = [
    'Hello Sensori Mumbai, I would like to pre-order:',
    '',
    ...lines,
    '',
    `Subtotal: ${formatINR(subtotal)}`,
    `Name: ${customerName}`,
    `Delivery Address (Mumbai): ${customerAddress}`,
    '',
    'Note: Once payment is done, my order will be delivered within 2–3 days.',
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
