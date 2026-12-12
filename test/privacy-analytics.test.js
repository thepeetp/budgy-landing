// The privacy policy says what the site's analytics send. If analytics.js changes, or a sentence
// goes missing from one language, this goes red. Run: node --test test/privacy-analytics.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

// Each fact the policy states about the website, as it must appear in each language.
const facts = {
  'names GA4 and the pages that run it': ['Google Analytics 4', '/get'],
  'says GA stores nothing in the browser': { en: 'no cookies and no other browser storage', th: 'ทั้งคุกกี้และพื้นที่จัดเก็บอื่นของเบราว์เซอร์' },
  'says the whole page address is sent': { en: 'full page address', th: 'ที่อยู่เต็มของหน้า' },
  'says the IP address reaches Google': { en: 'Google also receives your IP address', th: 'Google ยังได้รับที่อยู่ IP ของคุณ' },
  'says the per-page random number': { en: 'a random number made new for each page', th: 'ตัวเลขสุ่มที่สร้างใหม่ทุกหน้า' },
  'excludes /invite and /ref': ['/invite', '/ref'],
  'links Google\'s partner-sites page (GA terms, section 7)': ['href="https://policies.google.com/technologies/partner-sites'],
  'names the legal basis and the right to object': ['24(5)', 'tools.google.com/dlpage/gaoptout'],
  'names Cloudflare and Google Fonts': ['Cloudflare Web Analytics', 'Google Fonts'],
  'states the GA retention ceiling': { en: 'at most 14 months', th: 'ไม่เกิน 14 เดือน' },
  'names the daily BigQuery export copy': ['Google BigQuery'],
};

for (const [lang, file] of [['en', 'privacy.html'], ['th', 'privacy-th.html']]) {
  const html = read(file);
  for (const [name, want] of Object.entries(facts)) {
    test(`${file} ${name}`, () => {
      const needles = Array.isArray(want) ? want : [want[lang]];
      for (const n of needles) assert.ok(html.includes(n), `${file} lost: ${n}`);
    });
  }
}

test('both languages carry the same date', () => {
  const months = { 'ธันวาคม': 'December' };
  const en = read('privacy.html').match(/Last updated: (\d+) (\w+) (\d{4})/);
  const th = read('privacy-th.html').match(/อัปเดตล่าสุด: (\d+) (\S+) (\d{4})/);
  assert.ok(en && th);
  assert.equal(en[1], th[1]);
  assert.equal(Number(th[3]) - 543, Number(en[3]));
  if (months[th[2]]) assert.equal(months[th[2]], en[2]);
});

test('the cookieless claim is still what analytics.js does', () => {
  const js = read('assets/analytics.js');
  assert.match(js, /gtag\('consent', 'default', \{[^}]*analytics_storage: 'denied'/);
  assert.doesNotMatch(js, /user_id|userId/, 'the policy says no account is sent to Google');
});

test('every page that loads analytics.js links the privacy policy', () => {
  const pages = ['index.html', 'get/index.html', 'guide/index.html',
    ...fs.readdirSync(path.join(root, 'blog')).filter((f) => f.endsWith('.html')).map((f) => 'blog/' + f)];
  for (const f of pages) {
    const html = read(f);
    if (!html.includes('/assets/analytics.js')) continue;
    assert.match(html, /href="[^"]*\/privacy(-th)?\.html"/, f + ' counts visits but gives no way to the notice');
  }
});
