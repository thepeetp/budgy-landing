// Static checks on index.html: the hooks the scripts rely on, the FAQ open
// state, and the marketing rule that the site never uses emoji.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('index.html contains no emoji', () => {
  // Misc symbols + pictographs (1F300-1FAFF), misc symbols/dingbats (2600-27BF),
  // plus the two stars that live outside those blocks.
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]/u;
  const m = html.match(emoji);
  assert.equal(m, null, m && `found ${m[0]} at offset ${m.index}`);
});

test('scripts reference site-logic.js and hooks exist', () => {
  assert.match(html, /<script src="assets\/site-logic\.js(\?v=[\w.-]+)?"><\/script>/);
  for (const id of ['typingInput', 'typingResult', 'resultText', 'resultTag', 'demoChips',
                    'scrollProgress']) {
    assert.ok(html.includes(`id="${id}"`), `missing id="${id}"`);
  }
  // The demo must be a real text field, not a div, so phones show a keyboard.
  assert.match(html, /<input[^>]*id="typingInput"/);
  assert.ok((html.match(/class="demo-chip"/g) || []).length >= 3, 'need at least 3 quick-try chips');
});

test('the split-bill calculator is gone', () => {
  // Removed at the user's request on 2026-09-06: no interactive calculator on the page.
  for (const hook of ['splitCalc', 'splitTotal', 'splitPeople', 'splitMinus', 'splitPlus',
                      'splitPerPerson', 'splitOwed', 'splitAvatars']) {
    assert.ok(!html.includes(`id="${hook}"`), `calculator hook came back: id="${hook}"`);
  }
  assert.ok(!html.includes('split-calc'), 'calculator markup or CSS came back');
  assert.ok(!/BudgyLogic\s*\.\s*splitBill|L\.splitBill/.test(html), 'calculator script came back');
  // The feature itself stays, as an ordinary row.
  assert.ok(html.includes('หารบิลกับเพื่อน'), 'split bill must stay listed');
});

test('phone caption and dots hooks exist', () => {
  assert.ok(html.includes('id="phoneCaption"'), 'missing id="phoneCaption"');
  assert.ok(html.includes('id="phoneDots"'), 'missing id="phoneDots"');
  // Every screenshot has an alt, which becomes the caption text.
  const imgs = html.match(/<img class="phone-img[^>]*>/g) || [];
  assert.ok(imgs.length >= 5, `expected several phone screenshots, got ${imgs.length}`);
  for (const img of imgs) assert.match(img, /alt="[^"]+"/, img);
});

test('FAQ open-state CSS exists', () => {
  assert.match(html, /#faq details\[open\] summary span\s*\{[^}]*rotate\(45deg\)/s);
  assert.match(html, /#faq details\[open\] > p\s*\{[^}]*animation/s);
});

test('the Pro tier is gone from the site', () => {
  // Removed at the user's request on 2026-10-28: the app's paywall sells Premium
  // only (mobile paywall_screen.dart), so the site lists Free and Premium.
  const guide = fs.readFileSync(path.join(__dirname, '..', 'guide', 'index.html'), 'utf8');
  for (const [name, text] of [['index.html', html], ['guide/index.html', guide]]) {
    const m = text.match(/\bPro\b|฿179|฿1,790|\$4\.99|\$49\.99|tier-pro/);
    assert.equal(m, null, m && `${name}: "${m[0]}" at offset ${m.index}`);
  }
  const offers = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).offers;
  assert.deepEqual(offers.map((o) => o.name), ['Free', 'Premium']);
});

test('the slip stack hook exists', () => {
  assert.ok(html.includes('id="slipStage"'), 'missing id="slipStage"');
  assert.equal((html.match(/class="slip s\d"/g) || []).length, 3, 'expected three slips');
  assert.equal((html.match(/class="ledger-row"/g) || []).length, 3, 'one ledger row per slip');
});

test('every phone showcase screenshot exists on disk', () => {
  const srcs = [...html.matchAll(/<img class="phone-img[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(srcs.length >= 8, `expected the showcase screens, got ${srcs.length}`);
  for (const src of srcs) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', src.split('?')[0])), `missing showcase image: ${src}`);
  }
});

test('showcase screenshots match the phone screen ratio, so the frame crops nothing', () => {
  const [, w, h] = html.match(/\.phone-screen \{[^}]*aspect-ratio: (\d+) \/ (\d+)/s).map(Number);
  for (const [, src] of html.matchAll(/<img class="phone-img[^>]*src="([^"]+)"/g)) {
    const [file, version] = src.split('?v=');
    const png = fs.readFileSync(path.join(__dirname, '..', file));
    // A re-shot image under its old URL stays cached on phones and no longer fits the new CSS.
    const hash = require('node:crypto').createHash('md5').update(png).digest('hex').slice(0, 8);
    assert.equal(version, hash, `${file}: set its src to ${file}?v=${hash}`);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [w, h],
      `${src}: run scripts/add-device-chrome.py on it`);
  }
});

test('slip scan leads the hero', () => {
  // The owner's call on 2026-12-10: slip scanning is the main thing the site promotes.
  const h1 = html.match(/<h1>([\s\S]*?)<\/h1>/)[1];
  assert.match(h1, /สแกนสลิป/);
  // Auto-scan is the hero visual (not an inbox list, which reads as an import), and the
  // screenshot carousel lives further down the page.
  const hero = html.slice(html.indexOf('<section class="hero">'), html.indexOf('<!-- BANKS -->'));
  assert.ok(hero.includes('id="autoScan"'), 'the auto-scan animation left the hero');
  assert.ok(!hero.includes('phone-img'), 'the screenshot carousel is back in the hero');
  assert.ok(!/statement/i.test(hero), 'statement import is a different feature');
  for (const [, src, v] of hero.matchAll(/src="(assets\/screens\/[^"?]+)\?v=(\w+)"/g)) {
    const md5 = require('node:crypto').createHash('md5').update(fs.readFileSync(path.join(__dirname, '..', src))).digest('hex');
    assert.equal(v, md5.slice(0, 8), `${src}: set ?v=${md5.slice(0, 8)}`);
  }
  // The paid gate stays next to the claim.
  assert.match(html.match(/<p class="lead">([\s\S]*?)<\/p>/)[1], /Premium/);
});

test('automatic slip finding is claimed for iPhone only', () => {
  // The released Android app reads no photo library; the user picks the slips (mobile/v1.26.41).
  for (const m of [html.match(/<p class="lead">([\s\S]*?)<\/p>/)[1],
                   html.match(/<p class="section-desc">(โอนผ่าน[\s\S]*?)<\/p>/)[1]]) {
    assert.match(m, /iPhone[\s\S]*Android[\s\S]*เลือกรูป/);
  }
  assert.ok(!html.includes('ตรวจเจอและลงรายการให้อัตโนมัติ'), 'the FAQ claims auto-finding for every phone');
});

test('nobody is told to screenshot a slip', () => {
  // Thai bank apps save the slip to the phone by themselves (owner, 2026-12-10).
  assert.ok(!/แคป/.test(html), 'the page asks the visitor to capture a slip');
});

test('the slip article makes no claim we cannot back', () => {
  const post = fs.readFileSync(path.join(__dirname, '..', 'blog', 'slip-scanner-promptpay-thailand.html'), 'utf8');
  const m = post.match(/80%|ออฟไลน์|industry benchmark|75 ล้าน|วินาที|สแกนสลิปได้ทุกเดือน/);
  assert.equal(m, null, m && `"${m[0]}" is back`);
});

test('the key features open with slip scan, and split bill is not lifted up', () => {
  // The owner's call on 2026-12-10.
  const section = html.slice(html.indexOf('id="features"'), html.indexOf('<!-- PROMISES -->'));
  const titles = [...section.matchAll(/<h3>([^<]*)/g)].map((m) => m[1].trim());
  assert.equal(titles[0], 'สแกนจ่ายแล้ว ขึ้นเอง');
  assert.equal(titles.at(-1), 'หารบิลกับเพื่อน');
});
