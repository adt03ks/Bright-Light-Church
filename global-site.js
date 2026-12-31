/* BRIGHT LIGHT CHURCH — Shared public website header and footer.
 * Edit the NAVIGATION array, HEADER_HTML or FOOTER_HTML below once.
 * Do not load on private membership/staff pages. No Supabase access required.
 */
(() => {
  'use strict';
  if (window.__blcGlobalSiteLoaded) return;
  const pagePath = window.location.pathname.toLowerCase();
  if (/\/(membership|admin|staff)(\/|$)/.test(pagePath)) return;
  window.__blcGlobalSiteLoaded = true;

  // =================== MAIN NAVIGATION ===================
  const NAVIGATION = [
    ['/index.html', 'Home'],
    ['/about.html', 'Our Story'],
    ['/leadership.html', 'Leadership'],
    ['/ministries.html', 'Ministries'],
    ['/watch.html', 'Watch'],
    ['/events.html', 'Events'],
    ['/services.html', 'Services'],
    ['/visit.html', 'Plan a Visit'],
    ['/giving.html', 'Give'],
    ['/womens-fellowship/', 'Women’s Fellowship & Movie Club'],
    ['/membership/login.html', 'Member Sign In'],
    ['/contact.html', 'Connect With Us', 'nav-cta']
  ];

  // =================== SHARED HEADER =====================
  // =================== SHARED HEADER =====================

const HEADER_HTML = `
  <div class="topline">
    <span>BRIGHT LIGHT CHURCH · ANAHUAC, TEXAS</span>
    <span>SUNDAY SCHOOL 9:15 AM <i>·</i> WORSHIP 10:30 AM</span>
  </div>

  <div class="nav-wrap">

    <a href="/index.html"
       class="brand blc-seal-brand"
       aria-label="Bright Light Church home">

      <img
        src="/assets/images/church-seal.png"
        alt="Official Bright Light Church Seal"
        class="blc-church-seal"
        width="76"
        height="76"
      >

      <span class="blc-brand-divider"
            aria-hidden="true"></span>

      <span class="blc-brand-wordmark">
        <strong>
          BRIGHT LIGHT <b>CHURCH</b>
        </strong>

        <small>A LIGHT TO THE WORLD</small>
      </span>

    </a>

    <button
      type="button"
      class="menu-toggle"
      aria-label="Open navigation"
      aria-expanded="false"
      aria-controls="main-nav"
    >☰</button>

    <nav id="main-nav"
         aria-label="Main navigation"></nav>

  </div>`;
  // =================== SHARED FOOTER =====================
  // Change contact information, social links, service times, and policy links here.
  const FOOTER_HTML = `
<div class="container footer-grid"><div><a class="footer-brand" href="/index.html">✦ &nbsp; BRIGHT LIGHT CHURCH</a><p>Rooted in the Word. Shining His Light.<br>Leaving a Legacy of Faith.</p><p class="foot-small">Under the leadership of Pastor Archie F. Speights</p></div><div><h3>Worship With Us</h3><p>513 FM 2041<br>Anahuac, TX 77514</p><p>Sunday School · 9:15 AM<br>Devotion &amp; Prayer · 10:00 AM<br>Worship Service · 10:30 AM</p><a href="/visit.html">Plan your visit ↗</a></div><div><h3>Explore</h3><a href="/about.html">Our Story</a><a href="/ministries.html">Ministries</a><a href="/watch.html">Bright Light TV</a><a href="/events.html">Upcoming Events</a><a href="/services.html">Church Services</a><a href="/contact.html">Contact &amp; Prayer</a><a href="/womens-fellowship/">Women’s Fellowship &amp; Movie Club</a><a href="/membership/login.html">Member Sign In</a></div><div class="footer-social-section"><h3>Stay Connected</h3><p>Faith doesn't end on Sunday.</p><div class="blc-social-links">
<a href="https://www.tiktok.com/@bl.church" target="_blank" rel="noopener noreferrer" aria-label="Follow Bright Light Church on TikTok" title="TikTok"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 5.82a4.3 4.3 0 0 1-1.05-2.67h-3.14v12.5a2.65 2.65 0 1 1-2.27-2.62V9.82a5.82 5.82 0 1 0 5.41 5.83V9.31a7.38 7.38 0 0 0 4.32 1.4V7.57a4.35 4.35 0 0 1-3.27-1.75Z"/></svg></a>
<a href="https://www.instagram.com/thebrightlightchurch/" target="_blank" rel="noopener noreferrer" aria-label="Follow Bright Light Church on Instagram" title="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg></a>
<a href="https://www.facebook.com/share/1H7ViUVxEF/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer" aria-label="Follow Bright Light Church on Facebook" title="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 21v-8h2.7l.4-3H14V8c0-.9.3-1.5 1.6-1.5h1.7V3.8c-.3 0-1.3-.2-2.5-.2-2.5 0-4.2 1.6-4.2 4.3V10H8v3h2.6v8Z"/></svg></a>
<a href="https://www.youtube.com/@brightlighttv9928" target="_blank" rel="noopener noreferrer" aria-label="Watch Bright Light Church on YouTube" title="YouTube"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.6 7.2a2.8 2.8 0 0 0-2-2C17.8 4.7 12 4.7 12 4.7s-5.8 0-7.6.5a2.8 2.8 0 0 0-2 2C2 9 2 12 2 12s0 3 .4 4.8a2.8 2.8 0 0 0 2 2c1.8.5 7.6.5 7.6.5s5.8 0 7.6-.5a2.8 2.8 0 0 0 2-2C22 15 22 12 22 12s0-3-.4-4.8Z"/><path d="M10 8.5 16 12 10 15.5Z" class="blc-youtube-play"/></svg></a>
</div><p class="blc-social-tagline">Follow us. Stay encouraged. Share His light.</p></div></div><div class="blc-global-legal container" role="navigation" aria-label="Website policies"><a href="/terms.html">Terms &amp; Conditions</a><a href="/sms-privacy.html">SMS Privacy Policy</a></div>
<div class="footer-bottom container"><span>© <span id="year" data-blc-year></span> Bright Light Church. All rights reserved.</span><span>Built on the Word of God · Anahuac, Texas</span></div>
  `;

  // =================== RENDERING / MOBILE MENU =====================
  function canonical(path) {
    return path.replace(/\/index\.html$/i, '/').replace(/\/$/, '') || '/';
  }

  function initialize() {
    const legalPage = /\/(terms|sms-privacy)\.html$/i.test(pagePath);
    const header = document.querySelector('header[data-blc-global-header], header.site-header') ||
      (legalPage ? document.querySelector('body > header') : null);
    const footer = document.querySelector('footer[data-blc-global-footer], footer.site-footer') ||
      (legalPage ? document.querySelector('body > footer') : null);
    // No arbitrary page elements are replaced: only matching site-wide components.
    if (header) {
      const template = document.createElement('template');
      template.innerHTML = HEADER_HTML;
      const nav = template.content.querySelector('#main-nav');
      for (const [href, text, extraClass] of NAVIGATION) {
        const a = document.createElement('a');
        a.href = href;
        a.textContent = text;
        if (extraClass) a.classList.add(extraClass);
        if (extraClass === 'nav-cta') {
          const arrow = document.createElement('span');
          arrow.textContent = ' ↗';
          arrow.setAttribute('aria-hidden', 'true');
          a.append(arrow);
        }
        if (canonical(new URL(href, location.origin).pathname.toLowerCase()) === canonical(pagePath)) {
          a.classList.add('current');
          a.setAttribute('aria-current', 'page');
        }
        nav.append(a);
      }
      header.classList.add('site-header');
      header.replaceChildren(template.content);
      header.setAttribute('data-blc-global-header-ready', '');
      const button = header.querySelector('.menu-toggle');
      const liveNav = header.querySelector('#main-nav');
      const mobile = matchMedia('(max-width: 1279px)');
      function setOpen(open) {
        button.setAttribute('aria-expanded', String(open));
        button.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
        button.textContent = open ? '×' : '☰';
        liveNav.toggleAttribute('data-blc-menu-open', open);
        // Preserve the existing class for compatibility with the legacy stylesheet.
        liveNav.classList.toggle('open', open);
      }
      // The shared component owns only the menu toggle. Existing page scripts stay in place.
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopImmediatePropagation();
        setOpen(button.getAttribute('aria-expanded') !== 'true');
      }, true);
      liveNav.addEventListener('click', event => {
        if (event.target.closest('a')) setOpen(false);
      });
      document.addEventListener('click', event => {
        if (!header.contains(event.target)) setOpen(false);
      });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
          setOpen(false); button.focus();
        }
      });
      mobile.addEventListener('change', () => setOpen(false));
    }
    if (footer) {
      const template = document.createElement('template');
      template.innerHTML = FOOTER_HTML;
      const year = template.content.querySelector('[data-blc-year]');
      if (year) year.textContent = new Intl.DateTimeFormat('en-US', {year:'numeric',timeZone:'America/Chicago'}).format(new Date());
      // Keep the existing footer element and all page content outside it.
      footer.classList.add('site-footer');
      footer.replaceChildren(template.content);
      footer.setAttribute('data-blc-global-footer-ready', '');
      for (const a of footer.querySelectorAll('a[href^="/"]')) {
        if (canonical(new URL(a.href).pathname.toLowerCase()) === canonical(pagePath)) {
          a.setAttribute('aria-current','page');
        }
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once:true});
  else initialize();
})();
/* Bright Light Church — Global Icons */

(() => {
  if (document.querySelector(
    'script[data-blc-site-icons]'
  )) return;

  const script = document.createElement('script');

  script.src = '/site-icons.js?v=1';
  script.setAttribute('data-blc-site-icons', '');
  document.head.appendChild(script);
})();
