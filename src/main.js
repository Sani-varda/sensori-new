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

// 1. Product Configurator & Bag Drawer + Mini Card Sync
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

// 08 · Curated Combo card -> select combo box & scroll to pre-order
document.querySelectorAll('[data-select-box]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.selectBox;
    const match = document.querySelector(`#box-options .pill-btn[data-box="${target}"]`);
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
  promoCtaBtn?.addEventListener('click', closePromoPopup);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !promoPopup.hidden) closePromoPopup();
  });
}
