/* ============================================================
   verify.js — Human Verification Puzzles
   Replaces OTP. Self-contained. No external dependencies.
   Exposes: window.VerifyPuzzle = { init, reset }
   ============================================================ */
(function (global) {
  'use strict';

  const MAX_FAILURES = 3;
  const COOLDOWN_MS = 30000;
  const SEQ_TIME_MS = 25000;
  const SEQ_COUNT = 6;
  const SLIDER_TOLERANCE = 4;

  let mount = null;
  let options = null;
  let failures = 0;
  let cooldownUntil = 0;
  let cleanups = [];
  let timers = [];
  let done = false;

  /* ---------- DOM helper ---------- */
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') node.className = v;
        else if (k === 'innerHTML') node.innerHTML = v;
        else if (k === 'textContent') node.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else node.setAttribute(k, v);
      }
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c === null || c === undefined || c === false) return;
        if (typeof c === 'string' || typeof c === 'number') node.appendChild(document.createTextNode(String(c)));
        else node.appendChild(c);
      });
    }
    return node;
  }

  /* ---------- Cleanup ---------- */
  function cleanup() {
    cleanups.forEach(function (fn) { try { fn(); } catch (e) {} });
    cleanups = [];
    timers.forEach(function (t) {
      clearTimeout(t);
      clearInterval(t);
    });
    timers = [];
  }
  function track(fn) { cleanups.push(fn); }
  function timer(t) { timers.push(t); return t; }

  /* ---------- Public API ---------- */
  function init(container, opts) {
    mount = container;
    options = opts || {};
    failures = 0;
    cooldownUntil = 0;
    done = false;
    cleanup();
    if (mount) mount.hidden = false;
    render();
  }
  function reset() {
    cleanup();
    mount = null;
    options = null;
    failures = 0;
    cooldownUntil = 0;
    done = false;
  }

  /* ---------- Render dispatcher ---------- */
  function render() {
    if (!mount) return;
    cleanup();
    mount.innerHTML = '';
    if (Date.now() < cooldownUntil) { renderCooldown(); return; }
    const type = Math.random() < 0.5 ? 'slider' : 'sequence';
    if (type === 'slider') renderSlider();
    else renderSequence();
  }

  /* ---------- Shell ---------- */
  function buildShell(title, sub, iconClass) {
    const wrap = el('div', { className: 'puzzle-wrap' });
    const head = el('div', { className: 'puzzle-head' });
    const icon = el('div', { className: 'puzzle-icon' }, [el('i', { className: 'fa-solid ' + (iconClass || 'fa-shield-halved') })]);
    head.appendChild(icon);
    head.appendChild(el('h2', { className: 'puzzle-title', textContent: title }));
    head.appendChild(el('p', { className: 'puzzle-sub', textContent: sub }));
    wrap.appendChild(head);
    return { wrap: wrap, icon: icon };
  }

  function buildProgress() {
    const p = el('div', { className: 'puzzle-progress' });
    const dots = [];
    for (let i = 0; i < MAX_FAILURES; i++) {
      const d = el('div', { className: 'puzzle-dot' + (i < failures ? ' fail' : '') });
      p.appendChild(d);
      dots.push(d);
    }
    return p;
  }

  function buildStatus() {
    return el('div', { className: 'puzzle-status' });
  }

  function buildActions(onCancel) {
    const actions = el('div', { className: 'puzzle-actions' });
    const back = el('button', { type: 'button', className: 'btn btn-ghost btn-sm' }, [
      el('i', { className: 'fa-solid fa-arrow-left' }),
      'Back',
    ]);
    back.addEventListener('click', function () {
      if (done) return;
      cleanup();
      if (options && typeof options.onCancel === 'function') options.onCancel();
    });
    actions.appendChild(back);
    return actions;
  }

  /* ---------- Success / Failure ---------- */
  function succeed(type) {
    if (done) return;
    done = true;
    cleanup();
    const icon = mount.querySelector('.puzzle-icon');
    if (icon) icon.classList.add('ok');
    const status = mount.querySelector('.puzzle-status');
    if (status) {
      status.className = 'puzzle-status ok';
      status.textContent = 'Verification successful. Continuing…';
    }
    const token = 'pzl_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
    timer(setTimeout(function () {
      if (options && typeof options.onSuccess === 'function') options.onSuccess(token, type);
    }, 700));
  }

  function fail(msg) {
    if (done) return;
    failures++;
    const icon = mount.querySelector('.puzzle-icon');
    const status = mount.querySelector('.puzzle-status');
    if (icon) {
      icon.classList.add('err');
      timer(setTimeout(function () { icon.classList.remove('err'); }, 700));
    }
    if (status) {
      status.className = 'puzzle-status err';
      status.textContent = msg || ('Incorrect. ' + (MAX_FAILURES - failures) + ' attempt' + (MAX_FAILURES - failures === 1 ? '' : 's') + ' remaining.');
    }
    if (failures >= MAX_FAILURES) {
      cooldownUntil = Date.now() + COOLDOWN_MS;
      timer(setTimeout(render, 900));
    } else {
      const dots = mount.querySelectorAll('.puzzle-dot');
      if (dots[failures - 1]) dots[failures - 1].classList.add('fail');
      timer(setTimeout(render, 900));
    }
  }

  /* ---------- Cooldown ---------- */
  function renderCooldown() {
    const wrap = el('div', { className: 'puzzle-wrap' });
    const box = el('div', { className: 'puzzle-cooldown' });
    box.appendChild(el('i', { className: 'fa-solid fa-hourglass-half' }));
    box.appendChild(el('h2', { className: 'puzzle-cooldown-title', textContent: 'Verification paused' }));
    box.appendChild(el('p', { className: 'puzzle-cooldown-sub', textContent: 'Too many incorrect attempts. Please wait before trying again.' }));
    const timerEl = el('div', { className: 'puzzle-cooldown-timer', textContent: '30s' });
    box.appendChild(timerEl);
    wrap.appendChild(box);
    mount.appendChild(wrap);

    const tick = setInterval(function () {
      const remaining = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      timerEl.textContent = remaining + 's';
      if (remaining <= 0) {
        clearInterval(tick);
        failures = 0;
        render();
      }
    }, 250);
    timer(tick);
  }

  /* ---------- Slider puzzle ---------- */
  function renderSlider() {
    const shell = buildShell('Slide to verify', 'Drag the handle into the highlighted target zone.', 'fa-arrows-left-right');
    mount.appendChild(shell.wrap);
    shell.wrap.appendChild(buildProgress());

    const body = el('div', { className: 'puzzle-body' });
    const slider = el('div', { className: 'puzzle-slider' });
    const track = el('div', { className: 'puzzle-slider-track' });
    const fill = el('div', { className: 'puzzle-slider-fill' });
    const target = el('div', { className: 'puzzle-slider-target' });
    const thumb = el('div', { className: 'puzzle-slider-thumb' });

    const targetPct = 20 + Math.random() * 60; // 20–80%
    target.style.left = targetPct + '%';

    track.appendChild(fill);
    track.appendChild(target);
    track.appendChild(thumb);
    slider.appendChild(track);
    slider.appendChild(el('div', { className: 'puzzle-slider-hint', textContent: 'Drop the handle inside the green target.' }));
    body.appendChild(slider);
    shell.wrap.appendChild(body);

    const status = buildStatus();
    shell.wrap.appendChild(status);
    shell.wrap.appendChild(buildActions());

    let dragging = false;
    let thumbPct = 0;
    let solved = false;

    function setThumb(pct) {
      pct = Math.max(0, Math.min(100, pct));
      thumbPct = pct;
      thumb.style.left = pct + '%';
      fill.style.width = pct + '%';
    }
    function pctFromEvent(e) {
      const rect = track.getBoundingClientRect();
      const x = (e.clientX != null ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : 0)) - rect.left;
      return (x / rect.width) * 100;
    }
    function onDown(e) {
      if (solved) return;
      dragging = true;
      thumb.classList.add('dragging');
      setThumb(pctFromEvent(e));
      e.preventDefault();
    }
    function onMove(e) {
      if (!dragging) return;
      setThumb(pctFromEvent(e));
      e.preventDefault();
    }
    function onUp() {
      if (!dragging) return;
      dragging = false;
      thumb.classList.remove('dragging');
      const diff = Math.abs(thumbPct - targetPct);
      if (diff <= SLIDER_TOLERANCE) {
        solved = true;
        succeed('slider');
      } else {
        fail('Not aligned. Try again.');
        timer(setTimeout(function () {
          if (!done) { setThumb(0); }
        }, 400));
      }
    }

    thumb.addEventListener('pointerdown', onDown);
    track.addEventListener('pointerdown', function (e) {
      if (e.target === thumb) return;
      onDown(e);
    });
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    track.addEventListener('touchstart', onDown, { passive: false });
    track.addEventListener('touchmove', onMove, { passive: false });
    track.addEventListener('touchend', onUp);
    track.addEventListener('mousedown', onDown);
    track.addEventListener('mousemove', function (e) { if (dragging) onMove(e); });
    document.addEventListener('mouseup', onUp);

    track(() => {
      thumb.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      track.removeEventListener('touchstart', onDown);
      track.removeEventListener('touchmove', onMove);
      track.removeEventListener('touchend', onUp);
      track.removeEventListener('mousedown', onDown);
      document.removeEventListener('mouseup', onUp);
    });

    setThumb(0);
  }

  /* ---------- Sequence puzzle ---------- */
  function renderSequence() {
    const shell = buildShell('Tap in order', 'Tap the numbered buttons in ascending order (1 → ' + SEQ_COUNT + ').', 'fa-hand-pointer');
    mount.appendChild(shell.wrap);
    shell.wrap.appendChild(buildProgress());

    const body = el('div', { className: 'puzzle-body' });
    const grid = el('div', { className: 'puzzle-seq' });
    const order = Array.from({ length: SEQ_COUNT }, (_, i) => i + 1).sort(() => Math.random() - 0.5);

    let expected = 1;
    let solved = false;
    let timerEnd = Date.now() + SEQ_TIME_MS;
    const buttons = [];

    order.forEach(function (n) {
      const btn = el('button', { type: 'button', className: 'puzzle-seq-btn', textContent: String(n) });
      btn.addEventListener('click', function () {
        if (solved) return;
        if (n === expected) {
          btn.classList.add('done');
          btn.disabled = true;
          expected++;
          if (expected > SEQ_COUNT) {
            solved = true;
            succeed('sequence');
          }
        } else {
          btn.classList.add('wrong');
          timer(setTimeout(function () { btn.classList.remove('wrong'); }, 500));
          fail('Wrong number. Start again.');
          // reset progress after fail
          timer(setTimeout(function () {
            if (done) return;
            buttons.forEach(b => { b.classList.remove('done'); b.disabled = false; });
            expected = 1;
          }, 400));
        }
      });
      grid.appendChild(btn);
      buttons.push(btn);
    });
    body.appendChild(grid);
    const timerEl = el('div', { className: 'puzzle-timer' }, [
      el('i', { className: 'fa-solid fa-clock' }),
      el('span', { textContent: '25s' }),
    ]);
    body.appendChild(timerEl);
    shell.wrap.appendChild(body);

    const status = buildStatus();
    shell.wrap.appendChild(status);
    shell.wrap.appendChild(buildActions());

    const interval = setInterval(function () {
      if (solved) { clearInterval(interval); return; }
      const remaining = Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000));
      const span = timerEl.querySelector('span');
      if (span) span.textContent = remaining + 's';
      timerEl.classList.toggle('warn', remaining <= 5);
      if (remaining <= 0) {
        clearInterval(interval);
        if (!done) {
          timerEnd = Date.now() + SEQ_TIME_MS;
          fail('Time expired. Try again.');
          timer(setTimeout(function () {
            if (done) return;
            buttons.forEach(b => { b.classList.remove('done'); b.disabled = false; });
            expected = 1;
            timerEnd = Date.now() + SEQ_TIME_MS;
          }, 400));
        }
      }
    }, 200);
    timer(interval);
  }

  /* ---------- Export ---------- */
  global.VerifyPuzzle = { init: init, reset: reset };
})(window);
