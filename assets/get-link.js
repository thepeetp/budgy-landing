/*
 * Which store a visitor should be sent to: budgy.life/get and the "download" buttons on the
 * home page. No DOM in here so it runs under Node's test runner as well as in the browser
 * (see test/get-link.test.js).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BudgyGet = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var APP_STORE = 'https://apps.apple.com/app/budgy/id6756961804';
  var PLAY_STORE = 'https://play.google.com/store/apps/details?id=io.budgy.mobile';

  function platform(userAgent, maxTouchPoints) {
    var ua = String(userAgent || '');
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
    // iPadOS asks for desktop sites: a Mac with a touch screen is an iPad.
    if (/Macintosh/.test(ua) && maxTouchPoints > 1) return 'ios';
    return 'other';
  }

  /**
   * The store page for a platform, or null on a computer. Play keeps the campaign tags of the
   * link (its Install Referrer), so Play Console can say which link an install came from.
   */
  function storeUrl(kind, search) {
    if (kind === 'ios') return APP_STORE;
    if (kind !== 'android') return null;
    var tags = String(search || '').replace(/^\?/, '').split('&').filter(function (pair) {
      return /^utm_[a-z]+=[A-Za-z0-9._~%+-]+$/.test(pair);
    });
    return tags.length ? PLAY_STORE + '&referrer=' + encodeURIComponent(tags.join('&')) : PLAY_STORE;
  }

  return { platform: platform, storeUrl: storeUrl, APP_STORE: APP_STORE, PLAY_STORE: PLAY_STORE };
});
