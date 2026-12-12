/*
 * Google Analytics 4 for budgy.life (stream "budgy.life landing" in the Firebase project, so
 * web visits and app events sit in one GA4 property). Cookieless on purpose: consent mode
 * with analytics_storage denied makes GA send pings without writing _ga cookies, which is what
 * lets the privacy policy say the site sets no cookies. (client_storage:'none' does NOT stop the
 * cookies: checked on the live site 2026-12-12, it still set _ga and _ga_<id>.) A visit is counted with its utm_* tags; visitors are not
 * stitched across pages. Pages with an immediate redirect (/get) pass a callback to pageView
 * so the hit leaves before the browser does. Run: node --test test/analytics.test.js
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.BudgyAnalytics = factory(root, root.document);
})(typeof self !== 'undefined' ? self : this, function (root, doc) {
  'use strict';

  var MEASUREMENT_ID = 'G-1C6DL7PB6C';
  var GIVE_UP_MS = 600;

  function start() {
    root.dataLayer = root.dataLayer || [];
    // gtag.js reads `arguments` objects from dataLayer, so this must be a plain function.
    root.gtag = root.gtag || function () { root.dataLayer.push(arguments); };
    root.gtag('consent', 'default', { analytics_storage: 'denied' });
    root.gtag('js', new Date());
    root.gtag('config', MEASUREMENT_ID, { send_page_view: false, anonymize_ip: true });
    var s = doc.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + MEASUREMENT_ID;
    doc.head.appendChild(s);
  }

  /** Counts this page. `done` runs once, after the hit left or after GIVE_UP_MS, whichever is first. */
  function pageView(done) {
    var finished = false;
    function finish() { if (!finished) { finished = true; if (done) done(); } }
    root.gtag('event', 'page_view', { event_callback: finish, event_timeout: GIVE_UP_MS });
    root.setTimeout(finish, GIVE_UP_MS + 100);
  }

  if (doc) start();
  return { MEASUREMENT_ID: MEASUREMENT_ID, pageView: pageView };
});
