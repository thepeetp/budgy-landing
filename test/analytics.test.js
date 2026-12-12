// GA4 wiring: cookieless config, the hit is counted once, and a blocked tag never holds a redirect.
// Run: node --test test/analytics.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const factory = require('../assets/analytics.js');

function fake() {
  const timers = [];
  const appended = [];
  const root = { setTimeout: (fn, ms) => { timers.push({ fn, ms }); } };
  const doc = { head: { appendChild: (el) => appended.push(el) }, createElement: () => ({}) };
  return { root, doc, timers, appended };
}

test('config is cookieless, sends no automatic page view and loads gtag.js for the stream', () => {
  const { root, doc, appended } = fake();
  const api = factory(root, doc);
  const config = root.dataLayer.map((a) => Array.from(a)).find((a) => a[0] === 'config');
  assert.equal(config[1], api.MEASUREMENT_ID);
  assert.match(api.MEASUREMENT_ID, /^G-[A-Z0-9]{8,}$/);
  const consent = root.dataLayer.map((a) => Array.from(a)).find((a) => a[0] === 'consent');
  assert.deepEqual(consent.slice(1), ['default', { analytics_storage: 'denied' }]);
  assert.ok(root.dataLayer.indexOf(root.dataLayer.find((a) => a[0] === 'consent')) < root.dataLayer.indexOf(root.dataLayer.find((a) => a[0] === 'config')), 'consent default must come before config');
  assert.equal(config[2].client_storage, undefined, 'client_storage does not stop cookies');
  assert.equal(config[2].send_page_view, false);
  assert.equal(appended[0].src, 'https://www.googletagmanager.com/gtag/js?id=' + api.MEASUREMENT_ID);
});

test('pageView runs its callback once: on the hit, or on the timeout when the tag is blocked', () => {
  const { root, doc, timers } = fake();
  const api = factory(root, doc);
  let calls = 0;
  api.pageView(() => { calls++; });
  const ev = root.dataLayer.map((a) => Array.from(a)).find((a) => a[0] === 'event');
  assert.equal(ev[1], 'page_view');
  ev[2].event_callback();
  timers[0].fn();
  assert.equal(calls, 1, 'callback must not run twice');

  const blocked = fake();
  const api2 = factory(blocked.root, blocked.doc);
  let ran = false;
  api2.pageView(() => { ran = true; });
  assert.equal(ran, false);
  blocked.timers[0].fn();
  assert.equal(ran, true, 'a blocked gtag.js must not hold the store redirect');
  assert.ok(blocked.timers[0].ms <= 1000);
});

test('every public page that counts a visit loads the file; invite and ref links never do', () => {
  const root = path.join(__dirname, '..');
  const counted = ['index.html', 'get/index.html', 'guide/index.html', 'blog/index.html'];
  for (const f of counted) assert.match(fs.readFileSync(path.join(root, f), 'utf8'), /\/assets\/analytics\.js/, f);
  for (const f of ['invite/index.html', 'ref/index.html']) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /analytics\.js|G-[A-Z0-9]{8,}/, f + ' carries a personal code in its URL');
  }
});

test('a page still works when analytics.js is missing: every call is guarded, /get redirects anyway', () => {
  const root = path.join(__dirname, '..');
  const get = fs.readFileSync(path.join(root, 'get/index.html'), 'utf8');
  assert.match(get, /if \(window\.BudgyAnalytics\) window\.BudgyAnalytics\.pageView\(go\); else go\(\);/);
  for (const f of ['index.html', 'guide/index.html', 'blog/index.html']) {
    const html = fs.readFileSync(path.join(root, f), 'utf8');
    assert.match(html, /if \(window\.BudgyAnalytics\) BudgyAnalytics\.pageView\(\);/, f);
    assert.doesNotMatch(html, /<script>BudgyAnalytics\.pageView/, f + ' has an unguarded call');
  }
});
