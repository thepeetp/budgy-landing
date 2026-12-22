  // ── Nav blur intensify on scroll ──
  const nav = document.getElementById('nav');
  const progressBar = document.getElementById('scrollProgress');
  let scrollY = 0;
  function onScroll() {
    scrollY = window.scrollY;
    if (scrollY > 24) nav.classList.add('scrolled');
    else nav.classList.remove('scrolled');
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    progressBar.style.transform = 'scaleX(' + Number(p.toFixed(4)) + ')';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  // ── Nav scroll-spy: underline the section the visitor is in ──
  const spyLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]:not(.nav-cta)'));
  const spyObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const link = spyLinks.find((a) => a.getAttribute('href') === '#' + entry.target.id);
      if (link) link.classList.toggle('active', entry.isIntersecting);
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  spyLinks.forEach((a) => {
    const target = document.querySelector(a.getAttribute('href'));
    if (target) spyObserver.observe(target);
  });

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Slip stack: fans out into ledger rows once, when it scrolls into view ──
  const slipStage = document.getElementById('slipStage');
  if (slipStage) {
    if (reduceMotion || !('IntersectionObserver' in window)) slipStage.classList.add('play');
    else {
      const slipObs = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { slipStage.classList.add('play'); slipObs.disconnect(); }
      }, { threshold: 0.45 });
      slipObs.observe(slipStage);
    }
  }

  // ── Hero demo: the page types for you until you type for yourself ──
  // Two modes. "auto" cycles through sample phrases character by character;
  // the first focus, keystroke or chip tap hands the field to the visitor and
  // auto never comes back, so it can't overwrite what they wrote.
  (function () {
    const demo = document.getElementById('typingDemo');
    const inputEl = document.getElementById('typingInput');
    const resultEl = document.getElementById('typingResult');
    const resultTextEl = document.getElementById('resultText');
    const resultTagEl = document.getElementById('resultTag');
    const chips = document.getElementById('demoChips');
    if (!demo || !inputEl || !window.BudgyLogic) return;
    const L = window.BudgyLogic;

    const phrases = ['กาแฟลาเต้ 85 บาท', 'Grab ไปทำงาน 120', 'ค่าเน็ต 599 บาท', 'เสื้อยืด 390'];
    let phraseIdx = 0;
    let userMode = false;
    let typeTimer = null, holdTimer = null, debounce = null;

    function render(text) {
      const value = String(text || '').trim();
      if (!value) { resultEl.classList.remove('show'); return; }
      const r = L.demoResult(value);
      resultTagEl.style.background = r.category.gradient;
      resultTagEl.querySelector('use').setAttribute('href', '#' + r.category.icon);
      if (r.needsAmount) {
        resultEl.classList.add('hint');
        resultTextEl.textContent = 'ใส่จำนวนเงินด้วย เช่น “' + value + ' 50”';
      } else {
        resultEl.classList.remove('hint');
        resultTextEl.innerHTML = '';
        resultTextEl.append(r.category.label + ' · ');
        const amt = document.createElement('span');
        amt.className = 'amt-pop';
        amt.textContent = L.formatBaht(r.amount);
        resultTextEl.appendChild(amt);
      }
      resultEl.classList.add('show');
    }

    function stopAuto() {
      clearInterval(typeTimer); clearTimeout(holdTimer);
      typeTimer = holdTimer = null;
      demo.classList.remove('auto');
    }

    function typeNext() {
      if (userMode) return;
      const phrase = phrases[phraseIdx];
      inputEl.value = '';
      resultEl.classList.remove('show');
      demo.classList.add('auto');
      let charIdx = 0;
      typeTimer = setInterval(() => {
        if (userMode) return stopAuto();
        if (charIdx < phrase.length) {
          inputEl.value += phrase[charIdx++];
        } else {
          clearInterval(typeTimer); typeTimer = null;
          holdTimer = setTimeout(() => {
            if (userMode) return;
            render(phrase);
            holdTimer = setTimeout(() => {
              phraseIdx = (phraseIdx + 1) % phrases.length;
              typeNext();
            }, 2600);
          }, 350);
        }
      }, 70);
    }

    function takeOver() {
      if (userMode) return;
      userMode = true;
      stopAuto();
    }

    inputEl.addEventListener('focus', () => {
      const wasAuto = !userMode;
      takeOver();
      // The auto-typed sample is selected so the first keystroke replaces it.
      if (wasAuto && inputEl.value) inputEl.select();
    });
    inputEl.addEventListener('input', () => {
      takeOver();
      clearTimeout(debounce);
      debounce = setTimeout(() => render(inputEl.value), 120);
    });
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { clearTimeout(debounce); render(inputEl.value); inputEl.blur(); }
    });
    chips.addEventListener('click', (e) => {
      const chip = e.target.closest('.demo-chip');
      if (!chip) return;
      takeOver();
      inputEl.value = chip.dataset.text;
      render(inputEl.value);
    });

    if (reduceMotion) {
      // No typewriter: show the first sample already answered.
      inputEl.value = phrases[0];
      render(phrases[0]);
    } else {
      setTimeout(typeNext, 800);
    }
  })();

  // ── Currency toggle (THB / USD) ──
  const toggle = document.getElementById('currencyToggle');
  function applyCurrency(currency) {
    document.querySelectorAll('[data-thb][data-usd]').forEach((el) => {
      el.textContent = currency === 'THB' ? el.dataset.thb : el.dataset.usd;
    });
    if (!toggle) return;
    toggle.classList.toggle('usd', currency === 'USD');
    toggle.querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.currency === currency);
    });
    try { localStorage.setItem('budgy-currency', currency); } catch (e) {}
  }
  // Default THB (Thai-first site); only switch to USD if user explicitly picked it
  const stored = (() => { try { return localStorage.getItem('budgy-currency'); } catch (e) { return null; } })();
  const defaultCurrency = stored || 'THB';
  applyCurrency(defaultCurrency);
  (toggle ? toggle.querySelectorAll('button') : []).forEach((btn) => {
    btn.addEventListener('click', () => applyCurrency(btn.dataset.currency));
  });

  // ── Hero phone rotator: auto-cycles through real app screenshots, and the
  // visitor can drag or swipe it either way. The screen follows the finger and
  // commits past a quarter of its width (or on a quick flick). Vertical drags
  // are left to the browser (touch-action: pan-y) so the page still scrolls. ──
  const rotator = document.getElementById('phoneRotator');
  if (rotator) {
    const imgs = Array.from(rotator.querySelectorAll('.phone-img'));
    const caption = document.getElementById('phoneCaption');
    const dotsWrap = document.getElementById('phoneDots');
    const dots = imgs.map((img, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-label', img.alt);
      if (i === 0) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', () => { show(i, i < idx ? -1 : 1); start(); });
      dotsWrap.appendChild(b);
      return b;
    });
    function syncNav() {
      dots.forEach((d, i) => {
        if (i === idx) d.setAttribute('aria-current', 'true');
        else d.removeAttribute('aria-current');
      });
      if (caption.textContent !== imgs[idx].alt) {
        caption.textContent = imgs[idx].alt;
        caption.style.animation = 'none';
        caption.offsetWidth;
        caption.style.animation = '';
      }
    }
    let idx = 0;
    let timer = null;
    let paused = false;
    let transitioning = false;
    const TRANSITION_MS = 620;
    const SETTLE_MS = 360;

    // dir 1: the new screen enters from the right; dir -1: from the left.
    function show(next, dir) {
      if (next === idx || transitioning) return;
      transitioning = true;
      const oldImg = imgs[idx];
      const newImg = imgs[next];
      if (dir < 0) {
        // Park the new screen where a leaving one rests, then slide it in.
        newImg.style.transition = 'none';
        newImg.classList.add('leaving');
        newImg.offsetWidth;
        newImg.style.transition = '';
        newImg.classList.remove('leaving');
        oldImg.classList.remove('active');
        newImg.classList.add('active');
      } else {
        oldImg.classList.remove('active');
        oldImg.classList.add('leaving');
        newImg.classList.add('active');
      }
      idx = next;
      syncNav();
      setTimeout(() => {
        // Put the old screen back off-screen right WITHOUT animating, ready for next time.
        oldImg.style.transition = 'none';
        oldImg.classList.remove('leaving');
        oldImg.offsetWidth;
        oldImg.style.transition = '';
        transitioning = false;
      }, TRANSITION_MS);
    }

    function tick() {
      if (paused) return;
      show((idx + 1) % imgs.length, 1);
    }

    function start() { stop(); if (!reduceMotion) timer = setInterval(tick, 3600); }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }

    // Only a real mouse pauses on hover. On a phone a tap fires mouseenter and never
    // mouseleave, which would freeze the autoplay for good.
    rotator.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') paused = true; });
    rotator.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') paused = false; });

    // ── Drag / swipe ──
    let drag = null;
    const px = (el, x, animate) => {
      el.style.transition = animate ? 'transform ' + SETTLE_MS + 'ms cubic-bezier(0.16, 1, 0.3, 1)' : 'none';
      el.style.transform = 'translate3d(' + x + 'px, 0, 0)';
    };
    function clearInline() {
      imgs.forEach((el) => { el.style.transition = 'none'; el.style.transform = ''; el.style.zIndex = ''; });
      rotator.offsetWidth;
      imgs.forEach((el) => { el.style.transition = ''; });
    }
    function endDrag(commit) {
      const d = drag; drag = null;
      if (!d || !d.locked) return;
      rotator.classList.remove('dragging');
      const w = rotator.clientWidth;
      const dir = d.dx < 0 ? 1 : -1;
      transitioning = true;
      if (commit) {
        px(imgs[idx], -dir * w, true);
        px(imgs[d.next], 0, true);
      } else {
        px(imgs[idx], 0, true);
        px(imgs[d.next], dir * w, true);
      }
      setTimeout(() => {
        if (commit) {
          imgs[idx].classList.remove('active');
          idx = d.next;
          imgs[idx].classList.add('active');
          syncNav();
        }
        clearInline();
        transitioning = false;
      }, SETTLE_MS + 30);
      start();
    }
    rotator.addEventListener('pointerdown', (e) => {
      if (transitioning || imgs.length < 2) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), dx: 0, locked: false, next: -1 };
    });
    rotator.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.locked) {
        if (Math.abs(e.clientY - drag.y) > 10 && Math.abs(e.clientY - drag.y) > Math.abs(dx)) { drag = null; return; }
        if (Math.abs(dx) < 6) return;
        drag.locked = true;
        paused = true; stop();
        rotator.classList.add('dragging');
        try { rotator.setPointerCapture(e.pointerId); } catch (err) {}
      }
      const w = rotator.clientWidth;
      const next = dx < 0 ? (idx + 1) % imgs.length : (idx - 1 + imgs.length) % imgs.length;
      if (drag.next !== next) {
        if (drag.next >= 0) { imgs[drag.next].style.transform = ''; imgs[drag.next].style.zIndex = ''; }
        drag.next = next;
        imgs[next].style.zIndex = '2';
      }
      drag.dx = dx;
      px(imgs[idx], dx, false);
      px(imgs[next], (dx < 0 ? w : -w) + dx, false);
    });
    const release = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const w = rotator.clientWidth;
      const speed = Math.abs(drag.dx) / Math.max(1, performance.now() - drag.t);
      const commit = e.type === 'pointerup' && (Math.abs(drag.dx) > w * 0.25 || (speed > 0.45 && Math.abs(drag.dx) > 24));
      paused = false;
      endDrag(commit);
    };
    rotator.addEventListener('pointerup', release);
    rotator.addEventListener('pointercancel', release);

    const rotObs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.isIntersecting ? start() : stop());
    }, { threshold: 0.35 });
    rotObs.observe(rotator);
    syncNav();
  }
