(() => {
  const FRAME_COUNT = 144;
  const INTRO_END_FRAME = 38; // Glowing lit cabin right after emerging from snowy pines
  const INTRO_DURATION_MS = 2150;
  const INTRO_UI_REVEAL_MS = 1050;
  const BASE_NIGHT_PRICE = 14900;

  const canvas = document.getElementById('heroCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const snowCanvas = document.getElementById('snowCanvas');
  const snowCtx = snowCanvas.getContext('2d');
  const scrollTrack = document.getElementById('scrollTrack');
  const loadBar = document.getElementById('loadBar');
  const loadBarFill = document.getElementById('loadBarFill');

  const scene1 = document.getElementById('scene1');
  const scene2 = document.getElementById('scene2');
  const scene3 = document.getElementById('scene3');
  const heroTitleWrap = document.getElementById('heroTitleWrap');

  const navLinks = Array.from(document.querySelectorAll('.nav__link'));
  const stageDots = Array.from(document.querySelectorAll('.stage-dot'));

  // Frame & scroll state
  const images = new Array(FRAME_COUNT);
  let loadedCount = 0;
  let targetProgress = 0;
  let currentProgress = 0;
  let lastDrawnIndex = -1;

  // Auto-intro state (MacBook-open hook)
  let introActive = false;
  let introStartTime = 0;
  let introFrame = 0;
  let introUiRevealed = false;
  let introStartedOnce = false;

  // Ambient live snowflakes
  let flakes = [];

  function initFlakes() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const count = w < 680 ? 28 : 48;
    flakes = Array.from({ length: count }, () => {
      const depth = Math.random(); // 0 = far tiny, 1 = close bokeh
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.1 + depth * 3.1,
        vy: 0.28 + depth * 0.72,
        vx: (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
        sway: 0.25 + depth * 0.55,
        alpha: 0.16 + depth * 0.42,
      };
    });
  }

  function renderSnow(time) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    snowCtx.clearRect(0, 0, w, h);

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.vy;
      f.x += f.vx + Math.sin(time * 0.0007 + f.phase) * f.sway * 0.4;

      if (f.y > h + 10) {
        f.y = -10;
        f.x = Math.random() * w;
      }
      if (f.x < -10) f.x = w + 10;
      if (f.x > w + 10) f.x = -10;

      const grad = snowCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.8);
      grad.addColorStop(0, `rgba(240, 247, 255, ${f.alpha})`);
      grad.addColorStop(1, 'rgba(240, 247, 255, 0)');
      snowCtx.fillStyle = grad;
      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, f.r * 1.8, 0, Math.PI * 2);
      snowCtx.fill();
    }
  }

  function framePath(index) {
    const num = String(index + 1).padStart(4, '0');
    return `frames/frame_${num}.jpg`;
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;

    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    snowCanvas.width = Math.floor(w * dpr);
    snowCanvas.height = Math.floor(h * dpr);
    snowCanvas.style.width = `${w}px`;
    snowCanvas.style.height = `${h}px`;
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initFlakes();
    lastDrawnIndex = -1;
    drawFrame(introActive ? introFrame : getScrollFrameIndex(currentProgress));
  }

  function getScrollFrameIndex(progress) {
    const clamped = Math.max(0, Math.min(1, progress));
    return Math.round(INTRO_END_FRAME + clamped * (FRAME_COUNT - 1 - INTRO_END_FRAME));
  }

  function drawCover(img) {
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    const iw = img.naturalWidth || 1280;
    const ih = img.naturalHeight || 720;

    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;

    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawFrame(index) {
    if (index === lastDrawnIndex) return;
    let img = images[index];

    if (!img || !img.complete || !img.naturalWidth) {
      for (let offset = 1; offset < FRAME_COUNT; offset++) {
        const back = images[index - offset];
        if (back && back.complete && back.naturalWidth) {
          img = back;
          break;
        }
        const fwd = images[index + offset];
        if (fwd && fwd.complete && fwd.naturalWidth) {
          img = fwd;
          break;
        }
      }
    }

    if (img && img.complete && img.naturalWidth) {
      drawCover(img);
      lastDrawnIndex = index;
    }
  }

  function startIntro() {
    introStartedOnce = true;
    introActive = true;
    introUiRevealed = false;
    introStartTime = performance.now();
    introFrame = 0;
    targetProgress = 0;
    currentProgress = 0;
    document.body.classList.add('is-intro');
    window.scrollTo({ top: 0, behavior: 'auto' });
    lastDrawnIndex = -1;
    drawFrame(0);
  }

  function finishIntro() {
    introActive = false;
    introFrame = INTRO_END_FRAME;
    if (!introUiRevealed) {
      introUiRevealed = true;
      document.body.classList.remove('is-intro');
    }
  }

  function preloadFrames() {
    // Prioritize intro frames (0..38) first so the opening fly-through is 100% smooth
    const order = [];
    for (let i = 0; i <= INTRO_END_FRAME; i++) order.push(i);
    for (let i = INTRO_END_FRAME + 1; i < FRAME_COUNT; i += 4) order.push(i);
    for (let i = INTRO_END_FRAME + 1; i < FRAME_COUNT; i++) {
      if ((i - (INTRO_END_FRAME + 1)) % 4 !== 0) order.push(i);
    }

    let introLoaded = 0;
    order.forEach((idx) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        loadedCount += 1;
        if (idx <= INTRO_END_FRAME) introLoaded += 1;

        const pct = Math.round((loadedCount / FRAME_COUNT) * 100);
        loadBarFill.style.width = `${pct}%`;

        if (idx === 0 && lastDrawnIndex === -1) {
          drawFrame(0);
        }

        // Launch the auto-intro as soon as first frames are ready (only if user is at top)
        if (!introStartedOnce && introLoaded >= 14) {
          if (window.scrollY < 40) {
            startIntro();
          } else {
            introStartedOnce = true;
            document.body.classList.remove('is-intro');
          }
        }

        if (loadedCount >= FRAME_COUNT) {
          loadBar.classList.add('is-done');
        }
      };
      img.src = framePath(idx);
      images[idx] = img;
    });

    // Safety fallback if connection is slow
    setTimeout(() => {
      if (!introStartedOnce) {
        if (window.scrollY < 40) startIntro();
        else document.body.classList.remove('is-intro');
      }
    }, 900);
  }

  function updateScrollTarget() {
    const maxScroll = scrollTrack.offsetHeight - window.innerHeight;
    if (maxScroll <= 0) {
      targetProgress = 0;
      return;
    }
    const nextProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    if (introActive && window.scrollY > 24) {
      finishIntro();
    }
    targetProgress = nextProgress;
  }

  function updateScenes(p) {
    const activeStage = p < 0.34 ? 0 : p < 0.72 ? 1 : 2;

    scene1.classList.toggle('is-visible', activeStage === 0);
    scene2.classList.toggle('is-visible', activeStage === 1);
    scene3.classList.toggle('is-visible', activeStage === 2);

    navLinks.forEach((btn, i) => btn.classList.toggle('is-active', i === activeStage));
    stageDots.forEach((dot, i) => dot.classList.toggle('is-active', i === activeStage));

    if (heroTitleWrap) {
      const shiftY = Math.min(p / 0.34, 1) * -42;
      heroTitleWrap.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
    }
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function tick(now) {
    renderSnow(now);

    if (introActive) {
      const elapsed = now - introStartTime;
      const t = Math.min(1, elapsed / INTRO_DURATION_MS);
      const eased = easeInOutCubic(t);
      introFrame = Math.round(eased * INTRO_END_FRAME);
      drawFrame(introFrame);

      if (!introUiRevealed && elapsed >= INTRO_UI_REVEAL_MS) {
        introUiRevealed = true;
        document.body.classList.remove('is-intro');
      }

      if (t >= 1) {
        finishIntro();
      }
    } else {
      const diff = targetProgress - currentProgress;
      if (Math.abs(diff) > 0.0002) {
        currentProgress += diff * 0.095;
      } else {
        currentProgress = targetProgress;
      }

      drawFrame(getScrollFrameIndex(currentProgress));
      updateScenes(currentProgress);
    }

    requestAnimationFrame(tick);
  }

  function scrollToProgress(progress) {
    if (introActive) finishIntro();
    const maxScroll = scrollTrack.offsetHeight - window.innerHeight;
    window.scrollTo({
      top: Math.round(maxScroll * progress),
      behavior: 'smooth',
    });
  }

  document.querySelectorAll('[data-goto]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const target = parseFloat(el.getAttribute('data-goto'));
      if (!Number.isNaN(target)) scrollToProgress(target);
    });
  });

  // Press "R" to replay immediately, "T" for 3s delayed start (ideal for closing/opening lid without OS sleep), "F" for fullscreen
  let delayedIntroTimer = null;

  function armDelayedIntro(delayMs = 3000) {
    if (delayedIntroTimer) clearTimeout(delayedIntroTimer);
    introActive = false;
    introUiRevealed = false;
    introFrame = 0;
    targetProgress = 0;
    currentProgress = 0;
    document.body.classList.add('is-intro');
    window.scrollTo({ top: 0, behavior: 'auto' });
    lastDrawnIndex = -1;
    drawFrame(0);

    delayedIntroTimer = setTimeout(() => {
      delayedIntroTimer = null;
      startIntro();
    }, delayMs);
  }

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === 'r' || k === 'к') {
      if (delayedIntroTimer) clearTimeout(delayedIntroTimer);
      startIntro();
    } else if (k === 't' || k === 'е') {
      armDelayedIntro(3000);
    } else if (k === 'f' || k === 'а') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  });

  // Auto-play intro when entering fullscreen
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
      setTimeout(() => startIntro(), 350);
    }
  });

  // Auto-play intro when MacBook wakes from lid-close sleep or tab becomes visible again
  let lastHeartbeat = Date.now();
  let wasHidden = false;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      wasHidden = true;
    } else if (wasHidden) {
      wasHidden = false;
      armDelayedIntro(1450);
    }
  });

  setInterval(() => {
    const now = Date.now();
    if (now - lastHeartbeat > 2500) {
      // System woke up from sleep (e.g., MacBook lid opened)
      armDelayedIntro(1450);
    }
    lastHeartbeat = now;
  }, 500);

  // ===================================================================
  // BOOKING DOCK CALCULATOR & MODAL
  // ===================================================================
  const dateChips = Array.from(document.querySelectorAll('#dateChips .chip'));
  const addonChips = Array.from(document.querySelectorAll('#addonChips .chip'));
  const bookingSummaryLabel = document.getElementById('bookingSummaryLabel');
  const bookingTotalPrice = document.getElementById('bookingTotalPrice');
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalBookingPane = document.getElementById('modalBookingPane');
  const modalReviewsPane = document.getElementById('modalReviewsPane');
  const modalSummaryText = document.getElementById('modalSummaryText');
  const bookingForm = document.getElementById('bookingForm');
  const bookingSuccess = document.getElementById('bookingSuccess');

  let selectedDateText = '27–29 ноя (2 ночи)';
  let selectedNights = 2;
  const activeAddons = new Set(['tub']);

  function formatRub(amount) {
    return `${amount.toLocaleString('ru-RU')} ₽`;
  }

  function updateBookingTotal() {
    let total = selectedNights * BASE_NIGHT_PRICE;
    const addonNames = [];

    addonChips.forEach((chip) => {
      const key = chip.dataset.addon;
      const price = Number(chip.dataset.price || 0);
      if (activeAddons.has(key)) {
        total += price;
        addonNames.push(key === 'tub' ? 'чан 40°C' : 'баня');
      }
    });

    const nightsWord = selectedNights === 1 ? '1 ночь' : `${selectedNights} ночи`;
    const suffix = addonNames.length ? ` · ${addonNames.join(' + ')}` : '';
    bookingSummaryLabel.textContent = `${nightsWord}${suffix}`;
    bookingTotalPrice.textContent = formatRub(total);
    modalSummaryText.textContent = `${selectedDateText}${suffix} — ${formatRub(total)}`;
  }

  dateChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      dateChips.forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      selectedDateText = chip.dataset.date || chip.textContent.trim();
      selectedNights = Number(chip.dataset.nights || 2);
      updateBookingTotal();
    });
  });

  addonChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const key = chip.dataset.addon;
      if (activeAddons.has(key)) {
        activeAddons.delete(key);
        chip.classList.remove('is-active');
      } else {
        activeAddons.add(key);
        chip.classList.add('is-active');
      }
      updateBookingTotal();
    });
  });

  function openModal(mode) {
    updateBookingTotal();
    modalBookingPane.hidden = mode !== 'booking';
    modalReviewsPane.hidden = mode !== 'reviews';
    if (mode === 'booking') {
      bookingForm.hidden = false;
      bookingSuccess.hidden = true;
    }
    modalBackdrop.classList.add('is-open');
    modalBackdrop.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    modalBackdrop.classList.remove('is-open');
    modalBackdrop.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('openBookingHeader').addEventListener('click', () => openModal('booking'));
  document.getElementById('openBookingBadge').addEventListener('click', () => openModal('booking'));
  document.getElementById('confirmBookingBtn').addEventListener('click', () => openModal('booking'));
  document.getElementById('openReviewsBtn').addEventListener('click', () => openModal('reviews'));
  document.getElementById('closeModalBtn').addEventListener('click', closeModal);

  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  bookingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    bookingForm.hidden = true;
    bookingSuccess.hidden = false;
  });

  // Init (start hidden in intro state if at top of page)
  if (window.scrollY < 40) {
    document.body.classList.add('is-intro');
  }
  updateBookingTotal();
  resizeCanvas();
  preloadFrames();
  updateScrollTarget();
  window.addEventListener('resize', resizeCanvas, { passive: true });
  window.addEventListener('scroll', updateScrollTarget, { passive: true });
  requestAnimationFrame(tick);
})();
