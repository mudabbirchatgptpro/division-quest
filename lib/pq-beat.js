/* Mastery check: after a stretch of play, freeze the game and ask the next question from the
   shared stream (lib/pq-stream.js, load it first). Same stream and same mastery record in every
   game. Load before game scripts so the freeze (requestAnimationFrame + clocks) covers Phaser and three.js. */
(function () {
  var m = location.pathname.match(/quest10\/(g\d\d-[^\/]+)\//);
  if (!m) return;
  var GAME = m[1];
  var Q = new URLSearchParams(location.search);
  var EVERY = (+Q.get('beat') || 60) * 1000;

  // ---------- freeze machinery ----------
  var paused = false, pauseAt = 0, offset = 0;
  var rawNow = performance.now.bind(performance), rawDate = Date.now;
  var rawRAF = window.requestAnimationFrame.bind(window), rawCAF = window.cancelAnimationFrame.bind(window);
  performance.now = function () { return (paused ? pauseAt : rawNow()) - offset; };
  Date.now = function () { return rawDate() - (paused ? rawNow() - pauseAt : 0) - offset; };
  var held = [], nid = 0;
  window.requestAnimationFrame = function (cb) {
    if (paused) { var id = -(++nid); held.push([id, cb]); return id; }
    return rawRAF(function () { if (paused) { held.push([0, cb]); return; } cb(performance.now()); });
  };
  window.cancelAnimationFrame = function (id) {
    if (id < 0) { held = held.filter(function (h) { return h[0] !== id; }); return; }
    rawCAF(id);
  };
  function freeze() {
    paused = true; pauseAt = rawNow();
    try { window.dispatchEvent(new Event('blur')); } catch (e) {}
  }
  function thaw() {
    offset += rawNow() - pauseAt; paused = false;
    var h = held; held = [];
    h.forEach(function (x) { rawRAF(function () { x[1](performance.now()); }); });
  }

  // ---------- content: the shared mastery stream (lib/pq-stream.js) ----------
  // Every game asks from the same stream and writes to the same mastery record, so hopping games changes nothing.
  var S = window.PQS;
  if (!S) return;
  var FIXED = +Q.get('beat') ? EVERY : 0;

  // ---------- UI ----------
  var css = '#pqb,#pqb *{box-sizing:border-box;transform:none;rotate:none;text-transform:none;text-shadow:none;letter-spacing:normal;float:none}' +
    '#pqb div,#pqb span,#pqb i,#pqb b{background:none;border:0;margin:0;padding:0;box-shadow:none;position:static;width:auto;height:auto;animation:none;color:inherit;font:inherit;display:revert;opacity:1}' +
    '#pqb b{font-weight:800}' +
    '#pqb{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(8,6,24,.6);font-family:system-ui,-apple-system,Segoe UI,sans-serif}' +
    '#pqb .pqc{width:min(600px,94vw);max-height:94vh;overflow:auto;background:#16123a;color:#fff;border:3px solid #ffd25e;border-radius:18px;padding:18px 20px;box-shadow:0 0 40px rgba(255,210,94,.45);animation:pqin .25s ease-out;text-align:left}' +
    '@keyframes pqin{from{transform:scale(.8);opacity:0}to{transform:none;opacity:1}}' +
    '#pqb .pqh{font-size:13px;letter-spacing:.1em;color:#ffd25e;font-weight:800;display:flex;justify-content:space-between;gap:10px}' +
    '#pqb .pqh i{font-style:normal;letter-spacing:3px;color:#5dff9a}' +
    '#pqb .pqtip{margin:8px 0 10px;padding:8px 10px;background:#2a2366;border-radius:10px;font-size:16px;font-weight:700}' +
    '#pqb .pqq{font-size:24px;font-weight:700;line-height:1.3;margin:6px 0 12px}#pqb .pqq.pqlong{font-size:20px;font-weight:600}' +
    '#pqb button,#pqb input{font-family:inherit;line-height:1.3;height:auto;min-height:0;max-width:none;box-shadow:none;animation:none;opacity:1;position:static}' +
    '#pqb button{display:block;width:100%;text-align:left;margin:7px 0;padding:11px 14px;font-size:18px;border-radius:12px;border:2px solid #7b5cff;background:#231d55;color:#fff;cursor:pointer}' +
    '#pqb button:hover{background:#30287a}#pqb button b{display:inline-block;width:26px;color:#ffd25e}' +
    '#pqb button.ok{background:#1f7a3f;border-color:#5dff9a}#pqb button.no{background:#7a1f2a;border-color:#ff6b7d}#pqb button:disabled{cursor:default}' +
    '#pqb button.go{text-align:center;background:#ffd25e;color:#1b1447;border-color:#ffd25e;font-weight:800}' +
    '#pqb input{box-sizing:border-box;width:100%;font-size:24px;font-weight:700;padding:11px 14px;border-radius:12px;border:3px solid #7b5cff;background:#0b0822;color:#fff;outline:none}#pqb input:focus{border-color:#ffd25e}' +
    '#pqb .pqn{font-size:15px;color:#ffd25e;margin-top:6px}' +
    '#pqb .pqw{min-height:24px;font-size:17px;line-height:1.4;margin-top:8px;color:#e3dcff}#pqb .pqw b{color:#ffd25e}' +
    '#pqb .pqwin{margin-top:8px;padding:8px 10px;border-radius:10px;background:#1f7a3f;font-weight:800;font-size:17px}';
  var st = document.createElement('style'); st.textContent = css;
  var count = 0, played = S.played(), unsaved = 0, last = rawNow(), open = false;

  function blockKeys(e) {
    if (!open) return;
    e.stopImmediatePropagation();
    var inInput = e.target && e.target.tagName === 'INPUT' && e.target.closest && e.target.closest('#pqb');
    if (inInput) { if (e.type === 'keydown' && e.key === 'Enter') { e.preventDefault(); open.submit && open.submit(); } return; } // let him type
    e.preventDefault();
    if (e.type !== 'keydown') return;
    if (open.go && (e.key === 'Enter' || e.key === ' ')) return open.go();
    if (open.answer && /^[1-4]$/.test(e.key)) open.answer(+e.key - 1);
  }
  ['keydown', 'keyup', 'keypress'].forEach(function (t) { window.addEventListener(t, blockKeys, true); });

  function dots(n) { var s = ''; for (var i = 0; i < 3; i++) s += i < n ? '●' : '○'; return s; }
  function show(b) {
    count++;
    freeze();
    if (!st.parentNode) document.head.appendChild(st);
    var sum = S.summary(), me = sum.list.filter(function (x) { return x.id === b.skill; })[0] || { streak: 0 };
    var wrap = document.createElement('div'); wrap.id = 'pqb';
    wrap.innerHTML = '<div class="pqc"><div class="pqh"><span>⚡ MASTERY CHECK · <span class="pqsk"></span> <i></i></span><span class="pqtot"></span></div>' +
      '<div class="pqtip"></div><div class="pqq"></div><div class="pqo"></div><div class="pqw"></div></div>';
    wrap.querySelector('.pqsk').textContent = (b.subj === 'ss' ? 'Seven lands' : b.name).toUpperCase();
    wrap.querySelector('.pqh i').textContent = dots(me.streak);
    wrap.querySelector('.pqtot').textContent = sum.mastered + '/' + sum.total + ' mastered';
    wrap.querySelector('.pqtip').textContent = b.tip;
    var qEl = wrap.querySelector('.pqq'); qEl.textContent = b.q;
    if (b.svg) { var pic = document.createElement('div'); pic.innerHTML = b.svg; qEl.parentNode.insertBefore(pic, qEl); } // map picture: built by pq-stream, never user text if (b.q.length > 40) qEl.className = 'pqq pqlong';
    var opts = wrap.querySelector('.pqo'), why = wrap.querySelector('.pqw'), btns = [], tries = 0, done = false, firstOk = null;
    ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach(function (t) {
      wrap.addEventListener(t, function (e) { e.stopPropagation(); }, false);
    });
    function finish(ok) { // first-try result is what counts toward mastery
      if (firstOk === null) firstOk = ok;
      var r = S.record(b.skill, firstOk, true) || {};
      if (firstOk && window.PQ) window.PQ.correct();
      wrap.querySelector('.pqh i').textContent = dots(r.streak || 0);
      if (r.sum) wrap.querySelector('.pqtot').textContent = r.sum.mastered + '/' + r.sum.total + ' mastered';
      if (r.newly) { var w = document.createElement('div'); w.className = 'pqwin'; w.textContent = r.all ? '🏆 EVERYTHING MASTERED. Questions now come only every 2 minutes.' : '⭐ MASTERED: ' + b.name + '. Fewer questions on this one now.'; why.parentNode.appendChild(w); }
      return r;
    }
    function goButton(label) {
      var g = document.createElement('button'); g.className = 'pqgo'; g.textContent = label; g.disabled = true;
      g.addEventListener('click', function (e) { e.stopPropagation(); if (!g.disabled) close(); });
      why.parentNode.appendChild(g);
      setTimeout(function () { g.disabled = false; open = { go: close }; }, 1500); // long enough to read the fix
    }
    if (b.kind === 'pick') {
      b.choices.forEach(function (c, i) {
        var x = document.createElement('button');
        x.innerHTML = '<b>' + (i + 1) + '</b>'; x.appendChild(document.createTextNode(c));
        x.addEventListener('click', function (e) { e.stopPropagation(); answer(i); });
        opts.appendChild(x); btns.push(x);
      });
      open = { answer: answer };
    } else {
      opts.innerHTML = '<input autocomplete="off" spellcheck="false" inputmode="decimal" placeholder="Type the answer, press Enter"><div class="pqn"></div>';
      var inp = opts.querySelector('input'), note = opts.querySelector('.pqn');
      note.textContent = b.paper ? '📝 Work it out on paper first.' : '';
      open = { submit: submit };
      setTimeout(function () { try { inp.focus(); } catch (e) {} }, 60);
    }
    function answer(i) {
      if (done) return; done = true;
      var ai = b.choices.indexOf(b.a), ok = i === ai;
      btns.forEach(function (x) { x.disabled = true; });
      btns[ai].classList.add('pqok'); if (!ok) btns[i].classList.add('pqno');
      why.innerHTML = (ok ? '✅ Yes! ' : '❌ Not quite. ') + b.why;
      finish(ok);
      if (ok) { open = {}; setTimeout(close, 1700); } else { open = {}; goButton('GOT IT ▶'); }
    }
    var locking = false;
    function submit() {
      var v = S.parseNum(inp.value);
      if (locking) { if (v !== null && S.numEq(v, b.a)) { open = {}; close(); } return; }
      if (done) return;
      if (v === null) { why.textContent = 'Type a number, like 0.45'; return; }
      tries++;
      if (S.numEq(v, b.a)) {
        done = true; inp.disabled = true;
        why.innerHTML = '✅ ' + (tries === 1 ? 'Yes! ' : 'Got it on the second try. ') + b.why;
        finish(tries === 1); open = {}; setTimeout(close, tries === 1 ? 1700 : 2600); return;
      }
      if (tries === 1) { firstOk = false; why.innerHTML = '❌ ' + v + ' is not it. ' + S.hint(b, v) + ' <b>One more try.</b>'; inp.value = ''; return; }
      done = true; locking = true; finish(false);
      why.innerHTML = '❌ You typed ' + v + '.<br>' + b.why + '<br><b>Type ' + b.a + ' to lock it in.</b>'; inp.value = ''; inp.focus();
    }
    document.body.appendChild(wrap);
    function close() { open = false; wrap.remove(); last = rawNow(); played = 0; unsaved = 0; S.played(0); thaw(); }
  }

  function start() {
    setInterval(function () {
      var now = rawNow(), dt = now - last; last = now;
      if (open || paused || document.hidden) return;
      var add = Math.min(dt, 2000); played += add; unsaved += add;
      if (unsaved >= 4000) { S.played(unsaved); unsaved = 0; } // play time carries over when he hops games
      if (played < (FIXED || S.interval())) return;
      var ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return; // he is typing an answer
      show(S.next());
    }, 500);
  }
  start();
  window.__pqBeat = { now: function () { if (!open) show(S.next()); }, isOpen: function () { return !!open; }, played: function () { return played; } };

  // ---------- Decoy power-up: every 5 correct answers earns 1 decoy ----------
  // Games call PQ.correct() on each correct main answer and listen for the
  // 'pq:decoy' window event ({detail:{ms}}) to distract their drones/guards/rivals.
  var DKEY = 'pq10decoy:' + GAME, DMS = 8000;
  var dz = { streak: 0, have: 0, used: 0 };
  try { var sv = JSON.parse(localStorage.getItem(DKEY) || 'null'); if (sv) dz = sv; } catch (e) {}
  var activeUntil = 0, badge = null;
  function dsave() { try { localStorage.setItem(DKEY, JSON.stringify(dz)); } catch (e) {} }
  function drender() {
    if (!document.body) return;
    if (!badge) {
      badge = document.createElement('button'); badge.id = 'pqdecoy';
      badge.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147482000;padding:8px 12px;border-radius:14px;border:2px solid #5de0ff;background:rgba(10,20,50,.85);color:#fff;font:700 15px system-ui,sans-serif;cursor:pointer';
      badge.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); useDecoy(); badge.blur(); });
      badge.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      document.body.appendChild(badge);
    }
    var on = rawNow() < activeUntil;
    var dots = ''; for (var i = 0; i < 5; i++) dots += i < dz.streak ? '●' : '○';
    badge.innerHTML = on ? '🛸 DECOY ACTIVE!' : '🛸 Decoys: <b>' + dz.have + '</b>' + (dz.have ? ' <small>(press Q)</small>' : '') + ' <span style="color:#5de0ff;letter-spacing:2px">' + dots + '</span>';
    badge.style.opacity = dz.have || on ? '1' : '.75';
    badge.style.boxShadow = dz.have && !on ? '0 0 14px #5de0ff' : 'none';
  }
  function toastD(t) {
    var el = document.createElement('div');
    el.textContent = t;
    el.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:2147482500;padding:12px 18px;border-radius:14px;background:#0d2a4a;border:2px solid #5de0ff;color:#fff;font:800 20px system-ui,sans-serif;box-shadow:0 0 30px #5de0ff;pointer-events:none';
    document.body.appendChild(el); setTimeout(function () { el.remove(); }, 2200);
  }
  function correct() {
    dz.streak++;
    if (dz.streak >= 5) { dz.streak = 0; dz.have++; toastD('🛸 Decoy earned! Press Q to distract the enemies.'); }
    dsave(); drender();
  }
  function useDecoy() {
    if (!dz.have || paused || open || rawNow() < activeUntil) return false;
    dz.have--; dz.used++; dsave();
    activeUntil = rawNow() + DMS;
    window.dispatchEvent(new CustomEvent('pq:decoy', { detail: { ms: DMS } }));
    toastD('🛸 Decoy launched! Enemies are distracted.');
    drender(); setTimeout(drender, DMS + 50);
    return true;
  }
  window.addEventListener('keydown', function (e) {
    if ((e.key === 'q' || e.key === 'Q') && !open) {
      var ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
      useDecoy();
    }
  }, true);
  window.PQ = { correct: correct, useDecoy: useDecoy, decoyActive: function () { return rawNow() < activeUntil; }, state: function () { return dz; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', drender); else drender();
})();
