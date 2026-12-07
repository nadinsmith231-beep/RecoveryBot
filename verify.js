/* ============================================================
   verify.js — Human Verification Puzzle Module
   Exposes: window.VerifyPuzzle
     • init(mountEl, { mode, email, onSuccess, onCancel })
     • reset()
     • version
   Two puzzle types (slider + sequence), 3 attempts, 30s cooldown,
   per-challenge 5-minute TTL, single-use enforcement.
   ============================================================ */
(function () {
  'use strict';
  if (window.VerifyPuzzle) return;

  var CONFIG = {
    maxAttempts: 3,
    cooldownSeconds: 30,
    successDelay: 900,
    failResetDelay: 1400,
    challengeTTL: 5 * 60 * 1000   // 5 min — challenge expires
  };

  var activeInstance = null;

  /* ---------- helpers ---------- */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        var v = attrs[k];
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') node.className = v;
        else if (k === 'innerHTML') node.innerHTML = v;
        else if (k === 'textContent') node.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else if (k.indexOf('on') === 0 && typeof v === 'function')
          node.addEventListener(k.slice(2).toLowerCase(), v);
        else node.setAttribute(k, v);
      }
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c === null || c === undefined || c === false) return;
        node.appendChild(
          typeof c === 'string' || typeof c === 'number'
            ? document.createTextNode(String(c))
            : c
        );
      });
    }
    return node;
  }
  function randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  /* ============================================================
     PUZZLE A — Slider drag to target zone
     ============================================================ */
  function buildSliderPuzzle(handlers) {
    var wrap = el('div', { className: 'puzzle-slider' });
    var track = el('div', { className: 'puzzle-slider-track' });
    var fill = el('div', { className: 'puzzle-slider-fill' });
    var target = el('div', { className: 'puzzle-slider-target' });
    var thumb = el('div', {
      className: 'puzzle-slider-thumb',
      role: 'slider',
      tabindex: '0',
      'aria-label': 'Drag slider to the dashed target zone',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': '0'
    });

    var targetPct = randInt(55, 85);
    var tolerance = 6;
    target.style.left = targetPct + '%';

    track.appendChild(fill);
    track.appendChild(target);
    track.appendChild(thumb);
    wrap.appendChild(track);
    wrap.appendChild(el('p', {
      className: 'puzzle-slider-hint',
      textContent: 'Drag the slider so it lands inside the dashed green zone.'
    }));

    var solved = false;
    var dragging = false;
    var pct = 0;

    function applyPct(next) {
      pct = clamp(next, 0, 100);
      thumb.style.left = pct + '%';
      fill.style.width = pct + '%';
      thumb.setAttribute('aria-valuenow', String(Math.round(pct)));
    }
    function pointerPct(clientX) {
      var r = track.getBoundingClientRect();
      if (!r.width) return 0;
      return clamp(((clientX - r.left) / r.width) * 100, 0, 100);
    }
    function pointerX(e) {
      if (e.touches && e.touches[0]) return e.touches[0].clientX;
      if (e.changedTouches && e.changedTouches[0]) return e.changedTouches[0].clientX;
      return e.clientX;
    }
    function onThumbDown(e) {
      if (solved) return;
      dragging = true;
      thumb.classList.add('dragging');
      try { thumb.setPointerCapture && thumb.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
      e.stopPropagation();
    }
    function onTrackDown(e) {
      if (solved) return;
      applyPct(pointerPct(pointerX(e)));
      dragging = true;
      thumb.classList.add('dragging');
      e.preventDefault();
    }
    function onMove(e) {
      if (!dragging || solved) return;
      applyPct(pointerPct(pointerX(e)));
      e.preventDefault();
    }
    function onUp() {
      if (!dragging || solved) return;
      dragging = false;
      thumb.classList.remove('dragging');
      releaseAttempt();
    }
    function releaseAttempt() {
      if (Math.abs(pct - targetPct) <= tolerance) {
        solved = true;
        track.style.pointerEvents = 'none';
        thumb.style.cursor = 'default';
        handlers.onSolved();
      } else {
        handlers.onFail();
        setTimeout(function () { if (!solved) applyPct(0); }, 350);
      }
    }
    function onKey(e) {
      if (solved) return;
      var step = e.shiftKey ? 10 : 3;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { applyPct(pct + step); e.preventDefault(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { applyPct(pct - step); e.preventDefault(); }
      else if (e.key === 'Home') { applyPct(0); e.preventDefault(); }
      else if (e.key === 'End') { applyPct(100); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ') { releaseAttempt(); e.preventDefault(); }
    }

    thumb.addEventListener('pointerdown', onThumbDown);
    track.addEventListener('pointerdown', onTrackDown);
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
    thumb.addEventListener('keydown', onKey);

    return {
      node: wrap,
      cleanup: function () {
        thumb.removeEventListener('pointerdown', onThumbDown);
        track.removeEventListener('pointerdown', onTrackDown);
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onUp);
        thumb.removeEventListener('keydown', onKey);
      }
    };
  }

  /* ============================================================
     PUZZLE B — Click numbers 1..9 in order
     ============================================================ */
  function buildSequencePuzzle(handlers) {
    var wrap = el('div', { className: 'puzzle-seq' });
    var order = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (var i = order.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = order[i]; order[i] = order[j]; order[j] = t;
    }
    var next = 1;
    var locked = false;
    var buttons = [];

    wrap.appendChild(el('p', {
      className: 'puzzle-slider-hint',
      style: { gridColumn: '1 / -1', marginBottom: '8px' },
      textContent: 'Tap the numbers in order: 1 \u2192 2 \u2192 3 \u2026 \u2192 9.'
    }));

    order.forEach(function (n) {
      var btn = el('button', {
        className: 'puzzle-seq-btn',
        type: 'button',
        textContent: String(n),
        'aria-label': 'Number ' + n
      });
      btn.addEventListener('click', function () {
        if (locked || btn.classList.contains('done')) return;
        if (n === next) {
          btn.classList.add('done');
          next++;
          if (next > 9) {
            locked = true;
            setTimeout(function () { handlers.onSolved(); }, 250);
          }
        } else {
          btn.classList.add('wrong');
          setTimeout(function () { btn.classList.remove('wrong'); }, 450);
          locked = true;
          handlers.onFail();
          setTimeout(function () {
            buttons.forEach(function (b) { b.classList.remove('done'); });
            next = 1;
            locked = false;
          }, CONFIG.failResetDelay);
        }
      });
      buttons.push(btn);
      wrap.appendChild(btn);
    });

    return {
      node: wrap,
      cleanup: function () { locked = true; }
    };
  }

  /* ============================================================
     INIT
     ============================================================ */
  function init(mount, opts) {
    opts = opts || {};
    if (!mount) return;
    reset();

    mount.innerHTML = '';
    mount.hidden = false;

    var wrap = el('div', { className: 'puzzle-wrap' });

    var head = el('div', { className: 'puzzle-head' });
    var icon = el('div', { className: 'puzzle-icon' }, [
      el('i', { className: 'fa-solid fa-shield-halved' })
    ]);
    head.appendChild(icon);
    head.appendChild(el('div', { className: 'puzzle-title', textContent: 'Human Verification' }));
    head.appendChild(el('div', {
      className: 'puzzle-sub',
      textContent: 'Complete the puzzle below to confirm your session is human.'
    }));
    wrap.appendChild(head);

    var progress = el('div', { className: 'puzzle-progress' });
    for (var i = 0; i < CONFIG.maxAttempts; i++) {
      progress.appendChild(el('span', {
        className: 'puzzle-dot' + (i === 0 ? ' active' : '')
      }));
    }
    wrap.appendChild(progress);

    var body = el('div', { className: 'puzzle-body' });
    wrap.appendChild(body);

    var status = el('div', { className: 'puzzle-status' });
    wrap.appendChild(status);

    var actions = el('div', { className: 'puzzle-actions' });

    var cancelBtn = el('button', { className: 'btn btn-ghost', type: 'button' }, [
      el('i', { className: 'fa-solid fa-arrow-left' }), ' Back'
    ]);
    cancelBtn.addEventListener('click', function () {
      destroy();
      if (opts.onCancel) opts.onCancel();
    });
    actions.appendChild(cancelBtn);

    var refreshBtn = el('button', { className: 'btn btn-ghost', type: 'button' }, [
      el('i', { className: 'fa-solid fa-rotate' }), ' New Puzzle'
    ]);
    refreshBtn.addEventListener('click', function () {
      if (cooldownInterval) return;
      startPuzzle();
    });
    actions.appendChild(refreshBtn);

    wrap.appendChild(actions);
    mount.appendChild(wrap);

    /* ---- internal state ---- */
    var attempts = 0;
    var typeIndex = Math.floor(Math.random() * 2);
    var activePuzzle = null;
    var cooldownInterval = null;
    var ttlTimer = null;
    var finished = false;

    function armTTL() {
      if (ttlTimer) clearTimeout(ttlTimer);
      ttlTimer = setTimeout(function () {
        if (finished) return;
        destroyPuzzle();
        body.innerHTML = '';
        status.className = 'puzzle-status err';
        status.textContent = 'Challenge expired. Please refresh.';
        icon.className = 'puzzle-icon err';
        icon.innerHTML = '<i class="fa-solid fa-clock"></i>';
      }, CONFIG.challengeTTL);
    }

    function updateDots() {
      var dots = progress.querySelectorAll('.puzzle-dot');
      dots.forEach(function (dot, i) {
        dot.classList.remove('active', 'done', 'fail');
        if (i < attempts) dot.classList.add('fail');
        else if (i === attempts) dot.classList.add('active');
      });
    }

    function destroyPuzzle() {
      if (activePuzzle) { activePuzzle.cleanup(); activePuzzle = null; }
    }

    function startPuzzle() {
      destroyPuzzle();
      body.innerHTML = '';
      status.className = 'puzzle-status';
      status.textContent = '';
      updateDots();

      var type = typeIndex % 2 === 0 ? 'slider' : 'sequence';
      typeIndex++;

      var handlers = { onSolved: handleSolved, onFail: handleFail };

      if (type === 'slider') activePuzzle = buildSliderPuzzle(handlers);
      else activePuzzle = buildSequencePuzzle(handlers);

      body.appendChild(activePuzzle.node);
      armTTL();
    }

    function handleSolved() {
      if (finished) return;
      finished = true;
      if (ttlTimer) { clearTimeout(ttlTimer); ttlTimer = null; }

      status.className = 'puzzle-status ok';
      status.textContent = 'Verification successful. Continuing\u2026';
      icon.className = 'puzzle-icon ok';
      icon.innerHTML = '<i class="fa-solid fa-check"></i>';

      var dots = progress.querySelectorAll('.puzzle-dot');
      dots.forEach(function (d) { d.classList.remove('active', 'fail'); });
      var lastDot = dots[Math.min(attempts, CONFIG.maxAttempts - 1)];
      if (lastDot) lastDot.classList.add('done');

      actions.style.display = 'none';
      destroyPuzzle();

      setTimeout(function () {
        if (opts.onSuccess) opts.onSuccess();
      }, CONFIG.successDelay);
    }

    function handleFail() {
      if (finished) return;
      attempts++;
      updateDots();

      if (attempts >= CONFIG.maxAttempts) {
        startCooldown();
        return;
      }

      status.className = 'puzzle-status err';
      status.textContent = 'That wasn\u2019t quite right. Attempt ' + attempts + ' of ' + CONFIG.maxAttempts + '.';
      icon.className = 'puzzle-icon err';
      icon.innerHTML = '<i class="fa-solid fa-xmark"></i>';

      setTimeout(function () {
        if (finished) return;
        icon.className = 'puzzle-icon';
        icon.innerHTML = '<i class="fa-solid fa-shield-halved"></i>';
        status.className = 'puzzle-status';
        status.textContent = '';
        startPuzzle();
      }, CONFIG.failResetDelay);
    }

    function startCooldown() {
      destroyPuzzle();
      if (ttlTimer) { clearTimeout(ttlTimer); ttlTimer = null; }
      body.innerHTML = '';
      status.className = 'puzzle-status';
      status.textContent = '';
      actions.style.display = 'none';

      var remaining = CONFIG.cooldownSeconds;

      var cd = el('div', { className: 'puzzle-cooldown' });
      cd.appendChild(el('i', { className: 'fa-solid fa-hourglass-half' }));
      cd.appendChild(el('div', { className: 'puzzle-cooldown-title', textContent: 'Too Many Attempts' }));
      cd.appendChild(el('div', {
        className: 'puzzle-cooldown-sub',
        textContent: 'Please wait while we reset the challenge.'
      }));
      var timerEl = el('div', { className: 'puzzle-cooldown-timer', textContent: remaining + 's' });
      cd.appendChild(timerEl);
      body.appendChild(cd);

      cooldownInterval = setInterval(function () {
        remaining--;
        timerEl.textContent = (remaining > 0 ? remaining : 0) + 's';
        if (remaining <= 0) {
          clearInterval(cooldownInterval);
          cooldownInterval = null;
          attempts = 0;
          finished = false;
          actions.style.display = '';
          icon.className = 'puzzle-icon';
          icon.innerHTML = '<i class="fa-solid fa-shield-halved"></i>';
          startPuzzle();
        }
      }, 1000);
    }

    function destroy() {
      destroyPuzzle();
      if (cooldownInterval) { clearInterval(cooldownInterval); cooldownInterval = null; }
      if (ttlTimer) { clearTimeout(ttlTimer); ttlTimer = null; }
      finished = true;
    }

    activeInstance = { destroy: destroy };
    startPuzzle();
  }

  function reset() {
    if (activeInstance) {
      try { activeInstance.destroy(); } catch (_) {}
      activeInstance = null;
    }
  }

  window.VerifyPuzzle = {
    init: init,
    reset: reset,
    version: '1.1.0'
  };
})();
