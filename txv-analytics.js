/* Prepared integration only: keep false until separate billing + release approval.
 * Enabling Vercel Web Analytics and a NEW deployment are also required to provision
 * its intake routes. Never replace a 404 intake with an HTML rewrite or local stub.
 */
(() => {
  'use strict';
  const COLLECTION_APPROVED = false;
  const hosts = new Set(['trixovel.com', 'cardora-rose.vercel.app']);
  const paths = new Set(["/", "/fees.html", "/listing-guide.html", "/how-to-spot-a-fake-pokemon-card.html", "/pokemon-card-numbers-explained.html", "/sar-sir-ar-difference.html", "/privacy.html", "/terms.html", "/refund.html", "/support.html", "/card-worlds.html", "/collection-preview.html", "/packs-live-preview.html", "/marketplace.html", "/index.html"]);
  if (!COLLECTION_APPROVED || location.protocol !== 'https:' ||
      !hosts.has(location.hostname) || !paths.has(location.pathname)) return;
  // Never collect authentication callbacks, even when they land on a public page.
  const current = new URL(location.href);
  if (current.hash || ['code', 'token', 'access_token', 'refresh_token', 'token_hash',
      'error', 'error_description'].some(key => current.searchParams.has(key))) return;
  if (document.querySelector('script[data-txv-analytics-intake]')) return;
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.va('beforeSend', event => {
    // Do not collect custom events, form data, account pages, query strings or hashes.
    if (event.type !== 'pageview') return null;
    try {
      const url = new URL(event.url);
      if (url.protocol !== 'https:' || !hosts.has(url.hostname) || !paths.has(url.pathname)) return null;
      url.search = '';
      url.hash = '';
      if (url.pathname === '/index.html') url.pathname = '/';
      return { ...event, url: url.toString() };
    } catch { return null; }
  });
  const script = document.createElement('script');
  script.defer = true;
  script.src = '/_vercel/insights/script.js';
  script.setAttribute('data-txv-analytics-intake', '');
  script.onerror = () => console.warn('TRIXOVEL Analytics unavailable: verify enablement and deployment intake routes.');
  document.head.append(script);
})();
