/**
 * Luminary Gallery — script.js
 * Handles: filtering, lightbox, keyboard nav, image filters, thumbnails
 */

'use strict';

/* ── Gather all cards once ── */
const allCards    = Array.from(document.querySelectorAll('.card'));
const grid        = document.getElementById('gallery-grid');
const emptyState  = document.getElementById('empty-state');
const visibleCount = document.getElementById('visible-count');

/* ── Build image data index from DOM cards ── */
const imageData = allCards.map(card => ({
  src:      card.querySelector('img').src,
  alt:      card.querySelector('img').alt,
  title:    card.querySelector('.overlay-content h3').textContent,
  meta:     card.querySelector('.overlay-content p').textContent,
  category: card.dataset.category,
  index:    parseInt(card.dataset.index),
}));

/* ══════════════════════════════════════════
   SECTION 1 — CATEGORY FILTER
══════════════════════════════════════════ */
let activeFilter    = 'all';
let visibleImages   = [...imageData];   // images shown in current filter

const filterButtons = document.querySelectorAll('.filter-btn');

filterButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const filter = btn.dataset.filter;
    if (filter === activeFilter) return;

    activeFilter = filter;

    // Update button states
    filterButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    applyFilter(filter);
  });
});

function applyFilter(filter) {
  let shown = 0;

  allCards.forEach(card => {
    const match = filter === 'all' || card.dataset.category === filter;

    if (match) {
      card.classList.remove('hidden');
      card.style.animationName = 'none';
      // Force reflow to restart animation
      void card.offsetWidth;
      card.style.animationName = '';
      card.classList.add('filtering-in');
      card.addEventListener('animationend', () => card.classList.remove('filtering-in'), { once: true });
      shown++;
    } else {
      card.classList.add('hidden');
    }
  });

  // Update visible count
  visibleCount.textContent = shown;

  // Show/hide empty state
  if (shown === 0) {
    emptyState.classList.add('visible');
  } else {
    emptyState.classList.remove('visible');
  }

  // Rebuild visible image set for lightbox navigation
  visibleImages = imageData.filter(img =>
    filter === 'all' || img.category === filter
  );
}

/* ══════════════════════════════════════════
   SECTION 2 — LIGHTBOX
══════════════════════════════════════════ */
const lightbox    = document.getElementById('lightbox');
const lbBackdrop  = document.getElementById('lb-backdrop');
const lbClose     = document.getElementById('lb-close');
const lbPrev      = document.getElementById('lb-prev');
const lbNext      = document.getElementById('lb-next');
const lbImg       = document.getElementById('lb-img');
const lbSpinner   = document.getElementById('lb-spinner');
const lbTitle     = document.getElementById('lb-title');
const lbMeta      = document.getElementById('lb-meta');
const lbCurrent   = document.getElementById('lb-current');
const lbTotal     = document.getElementById('lb-total');
const lbThumbs    = document.getElementById('lb-thumbnails');
const kbHint      = createKeyboardHint();

let lbIndex       = 0;   // current index within visibleImages
let isOpen        = false;
let currentFilter = 'none'; // CSS filter applied in lightbox
let hintTimeout;

/* ── Open lightbox from a card ── */
function openLightbox(cardEl) {
  const dataIndex = parseInt(cardEl.dataset.index);

  // Find position within visibleImages
  const pos = visibleImages.findIndex(img => img.index === dataIndex);
  lbIndex = pos !== -1 ? pos : 0;

  renderLightbox();
  buildThumbnails();

  lightbox.classList.add('open');
  lightbox.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  isOpen = true;

  showKbHint();
}

function closeLightbox() {
  lightbox.classList.remove('open');
  lightbox.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  isOpen = false;
  resetImageFilter();
}

/* ── Render current image in lightbox ── */
function renderLightbox() {
  if (!visibleImages.length) return;

  const data = visibleImages[lbIndex];

  // Show spinner while loading
  lbSpinner.classList.add('loading');
  lbImg.style.opacity = '0';

  const tempImg = new Image();
  tempImg.onload = () => {
    lbImg.src = data.src;
    lbImg.alt = data.alt;
    lbImg.style.filter = currentFilter === 'none' ? '' : currentFilter;
    lbImg.style.opacity = '1';
    lbSpinner.classList.remove('loading');
  };
  tempImg.src = data.src;

  lbTitle.textContent   = data.title;
  lbMeta.textContent    = data.meta;
  lbCurrent.textContent = lbIndex + 1;
  lbTotal.textContent   = visibleImages.length;

  // Sync thumbnail highlight
  syncThumbnailHighlight();
}

/* ── Navigate ── */
function navigateLightbox(dir) {
  if (!visibleImages.length) return;
  lbIndex = (lbIndex + dir + visibleImages.length) % visibleImages.length;
  animateLbTransition(dir);
}

function animateLbTransition(dir) {
  const content = lightbox.querySelector('.lb-img-container');
  const slideOut = dir > 0 ? 'translateX(-60px)' : 'translateX(60px)';
  const slideIn  = dir > 0 ? 'translateX(60px)' : 'translateX(-60px)';

  content.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
  content.style.opacity    = '0';
  content.style.transform  = slideOut;

  setTimeout(() => {
    renderLightbox();
    content.style.transform = slideIn;
    content.style.opacity   = '0';

    requestAnimationFrame(() => {
      content.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      content.style.opacity    = '1';
      content.style.transform  = 'translateX(0)';
    });
  }, 200);
}

/* ── Build thumbnail strip ── */
function buildThumbnails() {
  lbThumbs.innerHTML = '';

  visibleImages.forEach((img, i) => {
    const li = document.createElement('li');
    li.className = 'lb-thumb' + (i === lbIndex ? ' active' : '');
    li.setAttribute('role', 'listitem');
    li.setAttribute('aria-label', img.title);

    const image = document.createElement('img');
    image.src     = img.src + '&w=80';
    image.alt     = img.alt;
    image.loading = 'lazy';

    li.appendChild(image);
    li.addEventListener('click', () => {
      lbIndex = i;
      renderLightbox();
    });
    lbThumbs.appendChild(li);
  });
}

function syncThumbnailHighlight() {
  const thumbs = lbThumbs.querySelectorAll('.lb-thumb');
  thumbs.forEach((t, i) => {
    t.classList.toggle('active', i === lbIndex);
  });

  // Scroll active thumb into view
  const activeThumb = lbThumbs.querySelector('.lb-thumb.active');
  if (activeThumb) {
    activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
}

/* ── Image filter controls ── */
const lbFilterBtns = document.querySelectorAll('.lb-filter-btn');

lbFilterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    lbFilterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.cssFilter;
    lbImg.style.filter = currentFilter === 'none' ? '' : currentFilter;
  });
});

function resetImageFilter() {
  currentFilter = 'none';
  lbImg.style.filter = '';
  lbFilterBtns.forEach(b => b.classList.remove('active'));
  document.getElementById('lbf-none').classList.add('active');
}

/* ── Keyboard hint ── */
function createKeyboardHint() {
  const el = document.createElement('div');
  el.className = 'kb-hint';
  el.textContent = '← → Arrow keys to navigate · Esc to close';
  document.body.appendChild(el);
  return el;
}

function showKbHint() {
  kbHint.classList.add('show');
  clearTimeout(hintTimeout);
  hintTimeout = setTimeout(() => kbHint.classList.remove('show'), 3000);
}

/* ══════════════════════════════════════════
   SECTION 3 — EVENT LISTENERS
══════════════════════════════════════════ */

/* Open lightbox on card click (anywhere on card or "View Full" button) */
allCards.forEach(card => {
  card.addEventListener('click', e => {
    // Don't open if clicking the button specifically (button handles it too,
    // but parent click also works — avoid double open)
    openLightbox(card);
  });
});

/* Prevent duplicate triggers from the inner button */
document.querySelectorAll('.open-lb-btn').forEach(btn => {
  btn.addEventListener('click', e => {
    e.stopPropagation(); // already handled by card click
  });
});

/* Navigation buttons */
lbPrev.addEventListener('click', () => navigateLightbox(-1));
lbNext.addEventListener('click', () => navigateLightbox(1));

/* Close */
lbClose.addEventListener('click', closeLightbox);
lbBackdrop.addEventListener('click', closeLightbox);

/* Keyboard */
document.addEventListener('keydown', e => {
  if (!isOpen) return;
  switch (e.key) {
    case 'ArrowLeft':
    case 'ArrowUp':
      navigateLightbox(-1);
      break;
    case 'ArrowRight':
    case 'ArrowDown':
      navigateLightbox(1);
      break;
    case 'Escape':
      closeLightbox();
      break;
  }
});

/* Touch / swipe support */
let touchStartX = 0;

lightbox.addEventListener('touchstart', e => {
  touchStartX = e.changedTouches[0].clientX;
}, { passive: true });

lightbox.addEventListener('touchend', e => {
  const diff = touchStartX - e.changedTouches[0].clientX;
  if (Math.abs(diff) > 50) {
    navigateLightbox(diff > 0 ? 1 : -1);
  }
}, { passive: true });

/* ══════════════════════════════════════════
   SECTION 4 — SCROLL REVEAL
══════════════════════════════════════════ */
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.animationPlayState = 'running';
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  allCards.forEach((card, i) => {
    card.style.animationDelay       = `${i * 0.05}s`;
    card.style.animationPlayState   = 'paused';
    observer.observe(card);
  });
}

/* ══════════════════════════════════════════
   SECTION 5 — INIT
══════════════════════════════════════════ */
// Set initial count
visibleCount.textContent = allCards.length;
lbTotal.textContent      = imageData.length;

console.log(`%c◈ Luminary Gallery`, 'color:#a78bfa;font-size:1.2rem;font-weight:bold;');
console.log(`%c${imageData.length} images loaded across ${new Set(imageData.map(i => i.category)).size} categories.`, 'color:#8b8fa8;');
