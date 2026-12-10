import { render, imageUrl, duration, escape } from './render.js';
import { assets } from './assets.js';

const preview = new URLSearchParams(location.search).has('preview') && window.parent !== window;
const authHash = /^#(?:invite|recovery|confirmation|email_change)_token=/;
if (authHash.test(location.hash)) location.replace(`/admin/${location.hash}`);

const byId = id => document.getElementById(id);
const root = document.documentElement;
let scrollFrame = 0;

function apply(data) {
  for (const [part, markup] of Object.entries(render(data, assets))) byId(`site-${part}`).innerHTML = markup;
  for (const [key, value] of Object.entries({ light: data.theme.light, dark: data.theme.dark, 'light-text': data.theme.lightText, 'dark-text': data.theme.darkText })) root.style.setProperty(`--${key}`, value);
  document.title = `${data.profile.name} — ${data.profile.title}`;
  if (data.profile.initials !== 'RP') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="13" fill="#171717"/><text x="32" y="40" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#fff">${escape(data.profile.initials)}</text></svg>`;
    document.querySelector('link[rel="icon"]').href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  } else document.querySelector('link[rel="icon"]').href = '/favicon.svg';
  if (preview) {
    byId('contact-form').querySelector('button').disabled = true;
  }
  trackSection();
}

try {
  const stored = window.localStorage.getItem('rp-display-mode');
  if (stored === 'light' || stored === 'dark') root.dataset.mode = stored;
} catch {}

function setMenu(open) {
  document.querySelector('.menu-toggle')?.setAttribute('aria-expanded', String(open));
  document.querySelector('.menu-toggle')?.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  byId('navigation')?.classList.toggle('open', open);
}

function trackSection() {
  const cover = byId('cover');
  if (!cover) return;
  const progress = Math.min(1, Math.max(0, scrollY / (cover.offsetHeight * .85)));
  cover.style.setProperty('--scroll', progress.toFixed(3));
  const navigation = [...document.querySelectorAll('#navigation a[href^="#"]')];
  let current = navigation[0];
  const boundary = Math.max(110, innerHeight * .27);
  for (const link of navigation.slice(1)) {
    if (byId(link.hash.slice(1))?.getBoundingClientRect().top < boundary) current = link;
  }
  if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 4) current = navigation.at(-1);
  for (const link of navigation) {
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

function scheduleScroll() {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; trackSection(); });
}

addEventListener('scroll', scheduleScroll, { passive: true });
addEventListener('resize', scheduleScroll);
for (const item of document.querySelectorAll('[data-start][data-end]')) item.textContent = duration(item.dataset.start, item.dataset.end);
trackSection();

const box = byId('lightbox');
let photos = [], photoIndex = 0, returningFocus, touchStart;

function showPhoto(index) {
  photoIndex = (index + photos.length) % photos.length;
  const { photo, caption } = photos[photoIndex].dataset;
  const full = byId('full-photo');
  full.alt = caption;
  full.src = photo.startsWith('/assets/') && photo.endsWith('.webp') ? imageUrl(photo, 1600) : photo;
  byId('photo-caption').textContent = caption;
  byId('photo-count').textContent = `${photoIndex + 1} / ${photos.length}`;
  byId('previous-photo').hidden = byId('next-photo').hidden = photos.length < 2;
}

document.addEventListener('click', event => {
  if (event.target.closest('.theme-toggle')) {
    const dark = root.dataset.mode ? root.dataset.mode === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.mode = dark ? 'light' : 'dark';
    try { window.localStorage.setItem('rp-display-mode', root.dataset.mode); } catch {}
  }
  const menu = event.target.closest('.menu-toggle');
  if (menu) setMenu(menu.getAttribute('aria-expanded') !== 'true');
  else if (!event.target.closest('#navigation') || event.target.closest('#navigation a')) setMenu(false);
  const photo = event.target.closest('.photo');
  if (!photo) return;
  returningFocus = photo;
  photos = [...photo.closest('.gallery').querySelectorAll('.photo')];
  showPhoto(photos.indexOf(photo));
  box.showModal();
});

byId('close-photo').onclick = () => box.close();
byId('previous-photo').onclick = () => showPhoto(photoIndex - 1);
byId('next-photo').onclick = () => showPhoto(photoIndex + 1);
box.addEventListener('close', () => returningFocus?.focus());
document.addEventListener('keydown', event => {
  if (!box.open && event.key === 'Escape' && byId('navigation')?.classList.contains('open')) {
    setMenu(false);
    document.querySelector('.menu-toggle')?.focus();
  }
  if (!box.open || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  showPhoto(photoIndex + (event.key === 'ArrowLeft' ? -1 : 1));
});
box.querySelector('figure').addEventListener('touchstart', event => {
  touchStart = event.changedTouches[0];
}, { passive: true });
box.querySelector('figure').addEventListener('touchend', event => {
  if (!touchStart) return;
  const end = event.changedTouches[0];
  const dx = end.clientX - touchStart.clientX;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(end.clientY - touchStart.clientY)) showPhoto(photoIndex + (dx > 0 ? -1 : 1));
  touchStart = null;
}, { passive: true });

if (preview) {
  addEventListener('message', event => {
    if (event.origin === location.origin && event.source === window.parent && event.data?.type === 'portfolio-preview') apply(event.data.document);
  });
  window.parent.postMessage({ type: 'portfolio-preview-ready' }, location.origin);
} else {
  fetch('/api/portfolio').then(response => response.ok ? response.json() : null).then(data => {
    if (!data) return;
    apply(data);
    if (location.hash) byId(location.hash.slice(1))?.scrollIntoView();
  }).catch(() => {});
}
