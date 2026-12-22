// Static checks on index.html: the hooks the scripts rely on, the FAQ open
// state, and the marketing rule that the site never uses emoji.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// The home page tells one story; everything else lives on /features/ (owner, 2026-12-22).
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('index.html');
const features = read('features/index.html');
const css = read('assets/home.css');

test('index.html contains no emoji', () => {
  // Misc symbols + pictographs (1F300-1FAFF), misc symbols/dingbats (2600-27BF),
  // plus the two stars that live outside those blocks.
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]/u;
  for (const page of [html, features]) {
    const m = page.match(emoji);
    assert.equal(m, null, m && `found ${m[0]} at offset ${m.index}`);
  }
});

test('scripts reference site-logic.js and hooks exist', () => {
  for (const page of [html, features]) {
    assert.match(page, /<script src="\/?assets\/site-logic\.js(\?v=[\w.-]+)?"><\/script>/);
    assert.match(page, /<link rel="stylesheet" href="\/assets\/home\.css(\?v=[\w.-]+)?">/);
    assert.match(page, /<script src="\/assets\/page\.js(\?v=[\w.-]+)?"><\/script>/);
  }
  for (const id of ['typingInput', 'typingResult', 'resultText', 'resultTag', 'demoChips',
                    'scrollProgress']) {
    assert.ok(features.includes(`id="${id}"`), `missing id="${id}"`);
  }
  // The demo must be a real text field, not a div, so phones show a keyboard.
  assert.match(features, /<input[^>]*id="typingInput"/);
  assert.ok((features.match(/class="demo-chip"/g) || []).length >= 3, 'need at least 3 quick-try chips');
});

test('the split-bill calculator is gone', () => {
  // Removed at the user's request on 2026-09-06: no interactive calculator on the page.
  for (const hook of ['splitCalc', 'splitTotal', 'splitPeople', 'splitMinus', 'splitPlus',
                      'splitPerPerson', 'splitOwed', 'splitAvatars']) {
    assert.ok(!(html + features).includes(`id="${hook}"`), `calculator hook came back: id="${hook}"`);
  }
  assert.ok(!(html + features + css).includes('split-calc'), 'calculator markup or CSS came back');
  assert.ok(!/BudgyLogic\s*\.\s*splitBill|L\.splitBill/.test(html), 'calculator script came back');
  // The feature itself stays, as an ordinary row.
  assert.ok(features.includes('หารบิลกับเพื่อน'), 'split bill must stay listed');
});

test('phone caption and dots hooks exist', () => {
  assert.ok(features.includes('id="phoneCaption"'), 'missing id="phoneCaption"');
  assert.ok(features.includes('id="phoneDots"'), 'missing id="phoneDots"');
  // Every screenshot has an alt, which becomes the caption text.
  const imgs = features.match(/<img class="phone-img[^>]*>/g) || [];
  assert.ok(imgs.length >= 5, `expected several phone screenshots, got ${imgs.length}`);
  for (const img of imgs) assert.match(img, /alt="[^"]+"/, img);
});

test('FAQ open-state CSS exists', () => {
  assert.match(css, /#faq details\[open\] summary span\s*\{[^}]*rotate\(45deg\)/s);
  assert.match(css, /#faq details\[open\] > p\s*\{[^}]*animation/s);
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
  const srcs = [...features.matchAll(/<img class="phone-img[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(srcs.length >= 8, `expected the showcase screens, got ${srcs.length}`);
  for (const src of srcs) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', src.split('?')[0].replace(/^\//, ''))), `missing showcase image: ${src}`);
  }
});

test('showcase screenshots match the phone screen ratio, so the frame crops nothing', () => {
  const [, w, h] = css.match(/\.phone-screen \{[^}]*aspect-ratio: (\d+) \/ (\d+)/s).map(Number);
  for (const [, src] of features.matchAll(/<img class="phone-img[^>]*src="([^"]+)"/g)) {
    const [file, version] = src.replace(/^\//, '').split('?v=');
    const png = fs.readFileSync(path.join(__dirname, '..', file));
    // A re-shot image under its old URL stays cached on phones and no longer fits the new CSS.
    const hash = require('node:crypto').createHash('md5').update(png).digest('hex').slice(0, 8);
    assert.equal(version, hash, `${file}: set its src to ${file}?v=${hash}`);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [w, h],
      `${src}: run scripts/add-device-chrome.py on it`);
  }
});

test('the first screen opens with the question and answers it with a slip', () => {
  // Owner, 2026-12-22: the page was confusing because it opened with how (scan a slip), not with what
  // the visitor gets. Slip scanning still leads (owner, 2026-12-10), as the answer to the question.
  const h1 = html.match(/<h1>([\s\S]*?)<\/h1>/)[1];
  assert.match(h1, /เงินหายไปไหนหมด[\s\S]*สลิป/);
  const hero = html.slice(html.indexOf('<section class="hero">'), html.indexOf('<!-- BANKS -->'));
  assert.ok(hero.includes('id="heroPhone"'), 'the app screen left the hero');
  assert.ok(!hero.includes('phone-img'), 'the screenshot carousel is back in the hero');
  assert.ok(!hero.includes('id="typingDemo"'), 'the typing demo is back in the hero: one message there');
  assert.ok(!/statement/i.test(hero), 'statement import is a different feature');
  for (const [, src, v] of hero.matchAll(/src="(assets\/screens\/[^"?]+)\?v=(\w+)"/g)) {
    const md5 = require('node:crypto').createHash('md5').update(fs.readFileSync(path.join(__dirname, '..', src))).digest('hex');
    assert.equal(v, md5.slice(0, 8), `${src}: set ?v=${md5.slice(0, 8)}`);
  }
});

test('the shared link promises what the first screen says', () => {
  const title = html.match(/<meta property="og:title" content="([^"]*)"/)[1];
  assert.match(title, /เงินหายไปไหนหมด ให้สลิปบอก/);
  const images = [...html.matchAll(/(?:og|twitter):image" content="https:\/\/budgy\.life\/([^"]+)"/g)].map((m) => m[1]);
  assert.equal(images.length, 2);
  for (const img of images) assert.ok(fs.existsSync(path.join(__dirname, '..', img)), `missing share card ${img}`);
});

test('slip scan is not sold as Premium-only, and no page counts the free slips', () => {
  // Every free user can scan slips each month since 2026-12-12. Owner, 2026-12-22: do not say how many.
  for (const file of ['index.html', 'guide/index.html', 'blog/slip-scanner-promptpay-thailand.html']) {
    const page = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    const m = page.match(/สแกนสลิป(ธนาคาร)?เป็นฟีเจอร์(ของ)? *(<b>)?Premium|สแกนสลิปธนาคาร<\/td><td>ทดลอง|สแกนสลิปธนาคาร <span class="tier premium">|ฟรี *\d+ *สลิป|\d+ *สลิป(ต่อ|\/)เดือน/);
    assert.equal(m, null, m && `${file}: "${m[0]}"`);
  }
});

test('automatic slip finding is claimed for iPhone only', () => {
  // The released Android app reads no photo library; the user picks the slips (mobile/v1.26.41).
  assert.match(html.match(/<span class="pick">([\s\S]*?)<\/span>/)[1], /iPhone[\s\S]*Android[\s\S]*เลือกรูป/);
  // The first screen speaks to every phone, so it says "pick a slip", which works on both.
  const lead = html.match(/<p class="lead">([\s\S]*?)<\/p>/)[1];
  assert.match(lead, /เลือกสลิป/);
  assert.ok(!/ให้เอง|อัตโนมัติ/.test(lead), 'the first screen claims auto-finding for every phone');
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
  const section = features.slice(features.indexOf('id="features"'), features.indexOf('<!-- SCREENS -->'));
  const titles = [...section.matchAll(/<h3>([^<]*)/g)].map((m) => m[1].trim());
  assert.equal(titles[0], 'สแกนจ่ายแล้ว ขึ้นเอง');
  assert.equal(titles.at(-1), 'หารบิลกับเพื่อน');
});

test('the home page is one story: question, three steps, result, questions, download', () => {
  // Owner, 2026-12-22: the long page communicated confusingly.
  const marks = [...html.matchAll(/<!-- (HERO|BANKS|SLIPS|TRY TYPING|SCREENS|RESULT|FEATURES|PROMISES|LINE|PRICING|FAQ|CTA) -->/g)].map((m) => m[1]);
  assert.deepEqual(marks, ['HERO', 'BANKS', 'SLIPS', 'RESULT', 'FAQ', 'CTA']);
  // Owner, 2026-12-22: nothing can be bought here, so the price is an open FAQ answer, not a section.
  // The menu and the other pages still link to #pricing.
  assert.match(html, /<details open id="pricing">[\s\S]*?<table class="plans">[\s\S]*?฿349\/เดือน[\s\S]*?<\/details>/);
  assert.ok(!/price-card|class="price-cta"/.test(html), 'the pricing cards are back');
  assert.ok(!/"aggregateRating"/.test(html), 'a rating no store shows');
  assert.equal((html.match(/<ol class="how-steps">[\s\S]*?<\/ol>/)[0].match(/<li>/g) || []).length, 3);
  assert.ok(html.includes('href="/features/"'), 'no way to the features page');
  assert.ok(read('sitemap.xml').includes('<loc>https://budgy.life/features/</loc>'), 'features page not in sitemap');
});

test('the features page is its own page with a download anchor', () => {
  assert.equal((features.match(/<h1[\s>]/g) || []).length, 1);
  assert.match(features, /<link rel="canonical" href="https:\/\/budgy\.life\/features\/">/);
  assert.ok(features.includes('id="download"'), 'the nav download button leads nowhere');
  assert.ok(!/(src|href)="assets\//.test(features), 'a relative asset path breaks under /features/');
});

test('the shared style and script carry their content hash, so no visitor keeps an old copy', () => {
  for (const file of ['assets/home.css', 'assets/page.js']) {
    const hash = require('node:crypto').createHash('md5').update(read(file)).digest('hex').slice(0, 8);
    for (const page of [html, features]) assert.ok(page.includes(`/${file}?v=${hash}"`), `${file}: link it as /${file}?v=${hash}`);
  }
});

test('the tax article: downloads go through the tagged /get link, dates agree, no lapsed SSF example', () => {
  // Campaign tax-room-2026-12 (budgy docs/marketing/PLAN_2026-12-22.md) measures this article by its
  // utm tags at /get; a store link straight from the article would not be counted.
  const root = path.join(__dirname, '..');
  const post = fs.readFileSync(path.join(root, 'blog', 'tax-deduction-thailand-2026.html'), 'utf8');
  const get = 'https://budgy.life/get?utm_source=blog&amp;utm_medium=article&amp;utm_campaign=tax-room-2026-12';
  const downloads = [...post.matchAll(/<a [^>]*class="(?:store-btn|nav-cta)"[^>]*>/g)].map((m) => m[0]);
  assert.ok(downloads.length >= 2, 'the nav and the card each need a download link');
  for (const a of downloads) assert.ok(a.includes(`href="${get}"`), `untagged download link: ${a}`);
  assert.ok(!/apps\.apple\.com|play\.google\.com/.test(post), 'a store link bypasses /get');

  // One modified date everywhere: JSON-LD, the meta tag, the sitemap.
  const ld = post.match(/"dateModified": "(\d{4}-\d{2}-\d{2})/)[1];
  assert.equal(post.match(/article:modified_time" content="(\d{4}-\d{2}-\d{2})/)[1], ld);
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  const entry = sitemap.slice(sitemap.indexOf('tax-deduction-thailand-2026.html'));
  assert.equal(entry.match(/<lastmod>([^<]+)</)[1], ld);

  // SSF bought after 31 Dec 2567 is not deductible (RD notice No. 369); it may be named, never counted.
  const examples = post.slice(post.indexOf('<h2>ตัวอย่างคำนวณ'), post.indexOf('class="cta-card"'));
  assert.ok(!/SSF/.test(examples), 'an example counts SSF again');
  assert.ok(!/เสียเงินไปฟรี|หลายหมื่นต่อปี|คนไทยส่วนใหญ่/.test(post), 'an unsourced claim is back');
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]/u;
  assert.equal(post.match(emoji), null, 'emoji in the article');
});
