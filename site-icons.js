
/* ==========================================
   BRIGHT LIGHT CHURCH
   Global Website & Home Screen Icons
   ========================================== */

(() => {
  'use strict';

  if (window.__blcSiteIconsLoaded) return;
  window.__blcSiteIconsLoaded = true;

  const settings = {
    name: 'Bright Light Church',
    shortName: 'Bright Light',
    themeColor: '#0c1b2a',
    favicon: '/assets/images/church-icon-48.png',
    appleIcon: '/assets/images/church-icon-180.png',
    manifest: '/manifest.webmanifest'
  };

  function setLink(rel, attributes) {
    let link = document.head.querySelector(
      `link[rel="${rel}"]`
    );

    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      document.head.appendChild(link);
    }

    Object.entries(attributes).forEach(([key, value]) => {
      link.setAttribute(key, value);
    });
  }

  function setMeta(name, content) {
    let meta = document.head.querySelector(
      `meta[name="${name}"]`
    );

    if (!meta) {
      meta = document.createElement('meta');
      meta.name = name;
      document.head.appendChild(meta);
    }

    meta.content = content;
  }

  setLink('icon', {
    type: 'image/png',
    sizes: '48x48',
    href: settings.favicon
  });

  setLink('apple-touch-icon', {
    sizes: '180x180',
    href: settings.appleIcon
  });

  setLink('manifest', {
    href: settings.manifest
  });

  setMeta('application-name', settings.name);
  setMeta('apple-mobile-web-app-title', settings.shortName);

  if (!document.head.querySelector('meta[name="theme-color"]')) {
    setMeta('theme-color', settings.themeColor);
  }

})();
