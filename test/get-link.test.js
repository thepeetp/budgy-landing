// Store routing for budgy.life/get and the download buttons. Run: node --test test/get-link.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { platform, storeUrl, APP_STORE, PLAY_STORE } = require('../assets/get-link.js');

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 musical_ly_36.0';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-A556E) Chrome/130.0 Mobile Safari/537.36 trill_360';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15';

test('platform: phones inside the TikTok browser, iPad as a Mac, computers', () => {
  assert.equal(platform(IPHONE, 5), 'ios');
  assert.equal(platform(ANDROID, 5), 'android');
  assert.equal(platform(MAC, 5), 'ios');
  assert.equal(platform(MAC, 0), 'other');
  assert.equal(platform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10), 'other');
  assert.equal(platform(undefined, 0), 'other');
});

test('storeUrl: each phone gets its store, a computer gets none', () => {
  assert.equal(storeUrl('ios', '?utm_source=tiktok'), APP_STORE);
  assert.equal(storeUrl('android', ''), PLAY_STORE);
  assert.equal(storeUrl('other', ''), null);
});

test('storeUrl: Play keeps only the campaign tags, as one referrer value', () => {
  const url = new URL(storeUrl('android', '?utm_source=tiktok&utm_medium=ads&ttclid=abc&id=evil'));
  assert.equal(url.searchParams.get('referrer'), 'utm_source=tiktok&utm_medium=ads');
  assert.equal(url.searchParams.getAll('id').join(), 'io.budgy.mobile');
  assert.equal(storeUrl('android', '?ttclid=abc'), PLAY_STORE);
});
