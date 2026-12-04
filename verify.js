/* ============================================================
   verify.js — Human Verification Puzzle System
   Replaces OTP. Renders an interactive puzzle inside a mount
   element and reports success/fail back to the caller (app.js).
   ============================================================ */
(function () {
  'use strict';

  // BIP-39-flavored demo words used by the word-order puzzle.
  const PUZZLE_WORDS = [
    'anchor','brave','cipher','delta','ember','fabric','gadget','harbor',
    'ivory','jungle','kernel','lunar','matrix','nectar','orbit','pilot',
    'quartz','rocket','signal','tundra','ultra','vessel','wizard','xenon',
    'yonder','zenith','cobalt','dynamo','falcon','giant','helium','iron',
  ];

  const TOLERANCE_PCT = 6;   // slider tolerance
  const MAX_ATTEMPTS = 3;

  let mountEl = null;
  let opts = {};
  let attempts = 0;
  let locked = false;
  let activeCleanup = null;

  /* ---------- utility helpers ---------- */
  function randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }

  function pickWordOrderPuzzle() {
    const pool = PUZZLE_WORDS.slice();
    // Fisher-Yates
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const chosen = pool.slice(0, 4);
    const sorted = chosen.slice().sort((a, b) => a.localeCompare(b));
    // Present the words in shuffled order (not already alphabetical)
    let display = chosen.slice();
    let tries = 0;
    while (display.join() === sorted.join() && tries < 10) {
      for (let i = display.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [display[i], display[j]] = [display[j], display[i]];
      }
      tries++;
    }
    return { display, sorted };
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'className') node.className = v;
      else if (k === 'innerHTML') node.innerHTML = v;
      else if (k === 'textContent') node.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, v);
    }
    if (children) (Array.isArray(children) ? children : [children]).forEach(c => {
      if (c === null || c === undefined || c === false) return;
      if (typeof c === 'string' || typeof c === 'number') node.appendChild(document.createTextNode(String(c)));
      else node.appendChild(c);
    });
    return node;
  }

  function setStatus(text, state) {
    const node = mountEl && mountEl.querySelector('.verify-status');
    if (!node) return;
    node.className = 'verify-status' + (state ? ' is-' + state : '');
    node.innerHTML = '';
    node.appendChild(el('i', {
      className: 'fa-solid ' +
        (state === 'error' ? 'fa-circle-exclamation' :
          state === 'success' ? 'fa-circle-check' :
            'fa-shield-halved'),
    }));
    node.appendChild(el('span', { textContent: text }));
  }

  function updateAttemptLabel() {
    const node = mountEl && mountEl.querySelector('.verify-attempts');
    if (!node) return;
    const remaining = MAX_ATTEMPTS - attempts;
    node.textContent = `Attempt ${attempts + 1} of ${MAX_ATTEMPTS} · ${remaining} remaining`;
  }

  function clearMount() {
    if (activeCleanup) { try { activeCleanup(); } catch (e) {} activeCleanup = null; }
    if (mountEl) mountEl.innerHTML = '';
  }

  /* ---------- core lifecycle ---------- */
  function mount(container, options) {
    if (!container) return;
    mountEl = container;
    opts = options || {};
    attempts = 0;
    locked = false;
    render();
  }

  function reset() {
    clearMount();
    attempts = 0;
    locked = false;
  }

  function render() {
    if (!mountEl) return;
    clearMount();
    updateAttemptLabel();

    const widget = el('div', { className: 'verify-widget' });

    // Header
    const head = el('div', { className: 'verify-head' });
    head.appendChild(el('div', { className: 'verify-icon' }, [
      el('i', { className: 'fa-solid fa-robot', 'aria-hidden': 'true' }),
    ]));
    const headText = el('div', { style: { minWidth: 0 } });
    headText.appendChild(el('h2', { className: 'verify-title', textContent: 'Human Verification' }));
    headText.appendChild(el('p', { className: 'verify-sub', textContent: 'Complete the puzzle below to confirm you are a real user.' }));
    head.appendChild(headText);
    widget.appendChild(head);

    // Body (puzzle is appended here)
    const body = el('div', { className: 'verify-body' });
    widget.appendChild(body);

    // Status line
    widget.appendChild(el('div', { className: 'verify-status' }, [
      el('i', { className: 'fa-solid fa-shield-halved', 'aria-hidden': 'true' }),
      el('span', { textContent: 'Ready when you are.' }),
    ]));

    // Attempts + back button
    widget.appendChild(el('div', { className: 'verify-attempts', textContent: '' }));
    updateAttemptLabel();

    const actions = el('div', { className: 'verify-actions' });
    const backBtn = el('button', {
      type: 'button', className: 'btn btn-ghost btn-sm',
      onclick: () => { if (opts.onCancel) opts.onCancel(); else reset(); },
    }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']);
    actions.appendChild(backBtn);
    widget.appendChild(actions);

    mountEl.appendChild(widget);

    // Choose puzzle — alternate between slider and word-order for variety
    const useSlider = Math.random() < 0.55;
    if (useSlider) renderSliderPuzzle(body);
    else renderWordOrderPuzzle(body);
  }

  /* ---------- puzzle: slider ---------- */
  function renderSliderPuzzle(container) {
    const targetPos = randInt(32, 74);   // target percent
    let position = 4;                    // handle percent (start)
    let dragging = false;
    let solved = false;

    container.appendChild(el('p', {
      className: 'puzzle-instruction',
      textContent: 'Drag the shield along the track so it aligns with the keyhole.',
    }));

    const slider = el('div', { className: 'puzzle-slider' });
    slider.appendChild(el('div', { className: 'puzzle-target', style: { left: targetPos + '%' } }, [
      el('i', { className: 'fa-solid fa-key', 'aria-hidden': 'true' }),
    ]));
    const handle = el('div', {
      className: 'puzzle-handle',
      role: 'slider',
      tabindex: '0',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': String(position),
      'aria-label': 'Shield position',
    }, [el('i', { className: 'fa-solid fa-shield-halved', 'aria-hidden': 'true' })]);
    slider.appendChild(handle);
    container.appendChild(slider);

    function setPosition(pct) {
      position = Math.max(4, Math.min(96, pct));
      handle.style.left = position + '%';
      handle.setAttribute('aria-valuenow', String(Math.round(position)));
      const near = Math.abs(position - targetPos) <= TOLERANCE_PCT;
      slider.classList.toggle('near-target', near && !solved);
      if (near) setStatus('Alignment detected — release to confirm.', null);
      else setStatus('Drag the shield toward the keyhole.', null);
    }

    function pctFromEvent(e) {
      const rect = slider.getBoundingClientRect();
      const x = e.clientX - rect.left;
      return (x / rect.width) * 100;
    }

    function attemptSolve() {
      if (solved || locked) return;
      if (Math.abs(position - targetPos) <= TOLERANCE_PCT) {
        solved = true;
        slider.classList.add('solved');
        slider.classList.remove('near-target');
        handle.innerHTML = '';
        handle.appendChild(el('i', { className: 'fa-solid fa-check', 'aria-hidden': 'true' }));
        handle.style.left = targetPos + '%';
        setStatus('Puzzle solved. Verifying…', 'success');
        setTimeout(() => {
          if (locked) return;
          success();
        }, 600);
      } else {
        slider.classList.add('shake');
        setTimeout(() => slider.classList.remove('shake'), 450);
        setStatus('Not quite aligned. Try again.', 'error');
        fail(false);
        position = 4;
        handle.style.left = position + '%';
        handle.setAttribute('aria-valuenow', '4');
        slider.classList.remove('near-target');
      }
    }

    function onPointerDown(e) {
      if (solved || locked) return;
      dragging = true;
      handle.setPointerCapture(e.pointerId);
      slider.classList.add('dragging');
      e.preventDefault();
    }
    function onPointerMove(e) {
      if (!dragging || solved || locked) return;
      setPosition(pctFromEvent(e));
    }
    function onPointerUp(e) {
      if (!dragging) return;
      dragging = false;
      slider.classList.remove('dragging');
      try { handle.releasePointerCapture(e.pointerId); } catch (err) {}
      attemptSolve();
    }
    function onKeyDown(e) {
      if (solved || locked) return;
      if (e.key === 'ArrowRight') { setPosition(position + 2); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { setPosition(position - 2); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ') { attemptSolve(); e.preventDefault(); }
    }

    handle.addEventListener('pointerdown', onPointerDown);
    handle.addEventListener('pointermove', onPointerMove);
    handle.addEventListener('pointerup', onPointerUp);
    handle.addEventListener('pointercancel', onPointerUp);
    handle.addEventListener('keydown', onKeyDown);

    activeCleanup = function () {
      handle.removeEventListener('pointerdown', onPointerDown);
      handle.removeEventListener('pointermove', onPointerMove);
      handle.removeEventListener('pointerup', onPointerUp);
      handle.removeEventListener('pointercancel', onPointerUp);
      handle.removeEventListener('keydown', onKeyDown);
    };

    setPosition(position);
    setTimeout(() => { try { handle.focus({ preventScroll: true }); } catch (e) {} }, 120);
  }

  /* ---------- puzzle: word order ---------- */
  function renderWordOrderPuzzle(container) {
    const { display, sorted } = pickWordOrderPuzzle();
    const sequence = [];
    let solved = false;

    container.appendChild(el('p', {
      className: 'puzzle-instruction',
      textContent: 'Click the four words in alphabetical order.',
    }));

    const seqWrap = el('div', { className: 'puzzle-sequence' });
    for (let i = 0; i < 4; i++) {
      seqWrap.appendChild(el('div', { className: 'puzzle-slot', textContent: '·' }));
    }
    container.appendChild(seqWrap);

    const wordsWrap = el('div', { className: 'puzzle-words' });
    const buttons = [];
    display.forEach(word => {
      const b = el('button', { type: 'button', className: 'puzzle-word', textContent: word }, []);
      b.addEventListener('click', () => onWordClick(b, word));
      wordsWrap.appendChild(b);
      buttons.push(b);
    });
    container.appendChild(wordsWrap);

    function paintSequence() {
      seqWrap.querySelectorAll('.puzzle-slot').forEach((s, i) => {
        if (sequence[i]) {
          s.textContent = sequence[i];
          s.classList.add('filled');
        } else {
          s.textContent = '·';
          s.classList.remove('filled');
        }
      });
    }

    function onWordClick(btn, word) {
      if (solved || locked) return;
      if (btn.disabled || btn.classList.contains('selected')) return;
      const expected = sorted[sequence.length];
      if (word !== expected) {
        btn.classList.add('wrong');
        setStatus('Wrong order — the sequence has been reset.', 'error');
        buttons.forEach(b => {
          b.classList.remove('selected', 'correct');
          b.disabled = true;
        });
        setTimeout(() => {
          buttons.forEach(b => {
            b.classList.remove('wrong');
            b.disabled = false;
          });
          sequence.length = 0;
          paintSequence();
          setStatus('Try again — alphabetical order.', null);
          fail(false);
        }, 650);
        return;
      }
      btn.classList.add('selected');
      btn.disabled = true;
      sequence.push(word);
      paintSequence();
      setStatus(`${sequence.length} of 4 selected`, null);
      if (sequence.length === 4) {
        solved = true;
        buttons.forEach(b => b.classList.add('correct'));
        setStatus('Puzzle solved. Verifying…', 'success');
        setTimeout(() => { if (!locked) success(); }, 600);
      }
    }

    paintSequence();
    setStatus('Click the words in alphabetical order.', null);
  }

  /* ---------- outcome handling ---------- */
  function success() {
    if (locked) return;
    locked = true;
    if (opts.onSuccess) {
      try { opts.onSuccess(); } catch (e) { /* fail silently to caller */ }
    }
  }

  function fail(finalLock) {
    if (locked) return;
    attempts++;
    updateAttemptLabel();
    if (finalLock || attempts >= MAX_ATTEMPTS) {
      locked = true;
      setStatus('Too many failed attempts. Please start over.', 'error');
      if (opts.onFail) {
        setTimeout(() => { try { opts.onFail(); } catch (e) {} }, 900);
      }
      return;
    }
  }

  /* ---------- public API ---------- */
  window.VerifyKit = { mount, reset };
})();
