'use strict';

const API_URL = 'https://us-central1-boitatech-496017.cloudfunctions.net/boitatechNews';

let newsData     = [];
let activeFilter = 'todos';
let audioCtx     = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function synth(freq = 520, dur = 0.08, type = 'sine', volume = 0.12, attack = 0.005, release = null) {
  try {
    const ctx  = getAudioContext();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    const rel = release ?? dur;

    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + attack);
    gain.gain.setValueAtTime(volume, ctx.currentTime + dur - rel);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + dur + 0.02);
  } catch (_) {}
}

function synthSeq(notes, spacing = 0) {
  notes.forEach((n, i) => {
    setTimeout(() => synth(n.f, n.d, n.t || 'sine', n.v || 0.10), i * spacing * 1000);
  });
}

function soundFilter()  { synth(440, 0.07, 'sine', 0.10); }
function soundHover()   { synth(620, 0.04, 'sine', 0.055); }
function soundClick()   { synth(700, 0.06, 'triangle', 0.09); }
function soundMenu()    { synth(360, 0.09, 'sine', 0.08); }

function soundLoad() {
  synthSeq([
    { f: 440, d: 0.09, t: 'sine', v: 0.09 },
    { f: 554, d: 0.09, t: 'sine', v: 0.09 },
    { f: 659, d: 0.14, t: 'sine', v: 0.10 },
  ], 0.10);
}

function soundError() {
  synthSeq([
    { f: 280, d: 0.12, t: 'square', v: 0.07 },
    { f: 220, d: 0.18, t: 'square', v: 0.06 },
  ], 0.15);
}

function soundStepNext() {
  synthSeq([
    { f: 523, d: 0.07, t: 'triangle', v: 0.09 },
    { f: 659, d: 0.10, t: 'triangle', v: 0.10 },
  ], 0.09);
}

function soundStepBack() { synth(380, 0.08, 'sine', 0.08); }

function soundSend() {
  synthSeq([
    { f: 523, d: 0.07, t: 'triangle', v: 0.10 },
    { f: 659, d: 0.07, t: 'triangle', v: 0.10 },
    { f: 784, d: 0.07, t: 'triangle', v: 0.10 },
    { f: 1047, d: 0.18, t: 'triangle', v: 0.12 },
  ], 0.085);
}

function soundSelect() { synth(550, 0.05, 'sine', 0.08); }

let toastTimeout = null;

function showToast(message, icon = '🌿', ms = 3200) {
  const toast = document.getElementById('toast');
  if (!toast) return;

  toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
  toast.classList.add('show');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), ms);
}

function buildImgBlock(item) {
  if (item.image) {
    return `
      <img src="${item.image}" alt="${escapeHtml(item.title)}" loading="lazy"
           onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
      <div class="img-placeholder ${item.bg}" style="display:none">${item.emoji}</div>
    `;
  }
  return `<div class="img-placeholder ${item.bg}">${item.emoji}</div>`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderCards(data) {
  const grid     = document.getElementById('newsGrid');
  const empty    = document.getElementById('emptyState');
  const count    = document.getElementById('newsCount');
  const featured = document.getElementById('featuredCard');

  if (!grid) return;
  grid.innerHTML = '';

  if (data.length === 0) {
    empty.style.display    = 'block';
    featured.style.display = 'none';
    count.textContent      = '0 notícias encontradas';
    return;
  }

  empty.style.display    = 'none';
  featured.style.display = 'grid';
  count.textContent = `${data.length} notícia${data.length !== 1 ? 's' : ''} encontrada${data.length !== 1 ? 's' : ''}`;

  data.forEach((item, i) => {
    const card = document.createElement('article');
    card.className = 'news-card reveal';
    card.setAttribute('data-category', item.category || 'amazonia');

    card.style.transitionDelay = `${(i % 6) * 0.07}s`;

    card.innerHTML = `
      <div class="card-img">
        ${buildImgBlock(item)}
        <div class="card-img-overlay"></div>
      </div>
      <div class="card-body">
        <span class="card-category ${escapeHtml(item.catClass)}">${item.icon} ${escapeHtml(item.catLabel)}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description)}</p>
      </div>
      <div class="card-footer">
        <div class="footer-meta">
          <span class="footer-source">${escapeHtml(item.source || '')}</span>
          <span class="footer-date">${escapeHtml(item.date || '')}</span>
        </div>
        <a href="${escapeHtml(item.link || '#')}"
           target="_blank" rel="noopener noreferrer"
           class="btn-read btn-read-dark"
           aria-label="Ler mais sobre: ${escapeHtml(item.title)}">
          Ler mais →
        </a>
      </div>
    `;

    card.addEventListener('mouseenter', soundHover, { passive: true });

    const link = card.querySelector('.btn-read');
    if (link) link.addEventListener('click', soundClick, { passive: true });

    grid.appendChild(card);
  });

  requestAnimationFrame(observeReveal);
}

function renderSkeleton(n = 6) {
  const grid = document.getElementById('newsGrid');
  if (!grid) return;

  grid.innerHTML = Array.from({ length: n }).map(() => `
    <div class="skeleton-card">
      <div class="skeleton-img"></div>
      <div class="skeleton-body">
        <div class="skeleton-line" style="width:38%;height:11px;"></div>
        <div class="skeleton-line" style="width:92%;height:17px;margin-top:4px;"></div>
        <div class="skeleton-line" style="width:78%;height:14px;"></div>
        <div class="skeleton-line" style="width:60%;height:13px;"></div>
      </div>
    </div>
  `).join('');
}

const FALLBACK_DATA = [
  {
    id: 1,
    category: 'amazonia', catLabel: 'Amazônia', catClass: 'cat-amazonia',
    icon: '🌿', bg: 'bg-amazon2', emoji: '🌿',
    title: 'API temporariamente indisponível',
    description: 'Não foi possível carregar as notícias no momento. Verifique sua conexão ou tente novamente em alguns minutos.',
    source: 'BoitaTech', date: '', link: '#', image: null,
  },
];

async function fetchNews(forceRefresh = false) {
  renderSkeleton();

  const btnRefresh = document.getElementById('btnRefresh');
  if (btnRefresh) btnRefresh.classList.add('spinning');

  try {
    const signal = typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(14000)
      : undefined;

    const url = forceRefresh ? `${API_URL}?bust=${Date.now()}` : API_URL;

    const res  = await fetch(url, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = await res.json();
    newsData   = Array.isArray(json.newsData) ? json.newsData : [];

    if (newsData.length === 0) throw new Error('Resposta vazia da API');

    applyFilter(activeFilter);

    soundLoad();
    const cacheMsg = json.cached ? '(cache)' : '(ao vivo)';
    showToast(`${newsData.length} notícias carregadas ${cacheMsg}`, '🌿', 3000);

    console.info(`[BoitaTech] ${newsData.length} itens | cache=${json.cached} | at=${json.cachedAt}`);

  } catch (err) {
    console.warn('[BoitaTech] API indisponível, usando fallback.', err.message);
    newsData = FALLBACK_DATA;
    applyFilter('todos');
    soundError();
    showToast('Erro ao carregar dados. Usando modo offline.', '⚠️', 4000);
  } finally {
    if (btnRefresh) btnRefresh.classList.remove('spinning');
  }
}

function applyFilter(filter) {
  activeFilter = filter;

  const filtered = filter === 'todos'
    ? newsData
    : newsData.filter(n => n.category === filter);

  const featured = document.getElementById('featuredCard');
  if (featured) {
    featured.style.display = (filter !== 'todos' && filter !== 'amazonia') ? 'none' : 'grid';
  }

  renderCards(filtered);
}

function initFilters() {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      soundFilter();
      applyFilter(btn.dataset.filter);
    });
  });
}

function initNavbar() {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;

  const onScroll = () => {
    navbar.classList.toggle('scrolled', window.scrollY > 60);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function initMobileMenu() {
  const toggle = document.getElementById('navToggle');
  const mobile = document.getElementById('navMobile');
  const navbar = document.getElementById('navbar');
  if (!toggle || !mobile) return;

  toggle.addEventListener('click', () => {
    const isOpen = toggle.classList.toggle('active');
    mobile.classList.toggle('open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    mobile.setAttribute('aria-hidden', String(!isOpen));
    document.body.style.overflow = isOpen ? 'hidden' : '';
    soundMenu();
  });

  mobile.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeMobileMenu);
  });

  document.addEventListener('click', (e) => {
    if (!navbar.contains(e.target) && !mobile.contains(e.target)) {
      closeMobileMenu();
    }
  });
}

function closeMobileMenu() {
  const toggle = document.getElementById('navToggle');
  const mobile = document.getElementById('navMobile');
  if (!toggle || !mobile) return;
  toggle.classList.remove('active');
  mobile.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
  mobile.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

window.closeMobile = closeMobileMenu;

function observeReveal() {
  const els = document.querySelectorAll('.reveal:not(.visible)');
  if (els.length === 0) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.10, rootMargin: '0px 0px -30px 0px' });

  els.forEach(el => observer.observe(el));
}

function animateCounter(el) {
  const text   = el.dataset.target || el.textContent;
  const suffix = text.replace(/[\d.]/g, '');
  const target = parseFloat(text.replace(/[^\d.]/g, ''));
  if (isNaN(target)) return;

  const duration  = 1600;
  const startTime = performance.now();
  const isDecimal = text.includes('.');

  const step = (now) => {
    const elapsed  = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased    = 1 - Math.pow(1 - progress, 3);
    const value    = eased * target;
    el.textContent = (isDecimal ? value.toFixed(1) : Math.floor(value)) + suffix;
    if (progress < 1) requestAnimationFrame(step);
  };

  requestAnimationFrame(step);
}

function initCounters() {
  const counters = document.querySelectorAll('.hero-stat .number');
  counters.forEach(el => {
    el.dataset.target = el.textContent;
    el.textContent    = '0';
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(el => observer.observe(el));
}

function initCustomCursor() {
  if (window.matchMedia('(pointer: coarse)').matches) return;

  const cursor = document.getElementById('customCursor');
  if (!cursor) return;

  document.addEventListener('mousemove', (e) => {
    cursor.style.left = `${e.clientX - 5}px`;
    cursor.style.top  = `${e.clientY - 5}px`;
    cursor.classList.add('visible');
  }, { passive: true });

  document.addEventListener('mousedown',  () => cursor.classList.add('clicking'),    { passive: true });
  document.addEventListener('mouseup',    () => cursor.classList.remove('clicking'), { passive: true });
  document.addEventListener('mouseleave', () => cursor.classList.remove('visible'),  { passive: true });
}

function initRefreshButton() {
  const btn = document.getElementById('btnRefresh');
  if (!btn) return;

  btn.addEventListener('click', () => {
    soundClick();
    fetchNews(true);
  });
}

function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', (e) => {
      const target = document.querySelector(link.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initMobileMenu();
  initFilters();
  initCounters();
  initCustomCursor();
  initRefreshButton();
  initSmoothScroll();
  observeReveal();

  fetchNews();
});
