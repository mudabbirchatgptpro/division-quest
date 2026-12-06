/* Learning beat: every 60 s of play, freeze the game and show a quick rule plus
   one 3-choice practice question (keys 1/2/3 or tap). Load before game scripts
   so the freeze (requestAnimationFrame + clocks) covers Phaser and three.js. */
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

  // ---------- content ----------
  var own = [], other = [], seen = {};
  try { seen = JSON.parse(localStorage.getItem('pq10beats:seen:' + GAME) || '{}') || {}; } catch (e) {}
  fetch('../today/beats.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (all) {
    Object.keys(all).forEach(function (g) {
      (all[g] || []).forEach(function (b, i) { b._k = g + ':' + i; b._g = g; (g === GAME ? own : other).push(b); });
    });
    if (own.length) start();
  }).catch(function () {});

  function pick() {
    var n = count + 1;
    var pool = (n % 3 === 0 && other.length) ? other : own; // every 3rd beat: other subject
    var fresh = pool.filter(function (b) { return !seen[b._k]; });
    if (!fresh.length) fresh = pool;
    // rotate rules: prefer the rule used least recently
    fresh.sort(function (a, b) { return (lastRule[a.rule] || 0) - (lastRule[b.rule] || 0); });
    var top = fresh.filter(function (b) { return (lastRule[b.rule] || 0) === (lastRule[fresh[0].rule] || 0); });
    return top[Math.floor(Math.random() * top.length)];
  }

  // ---------- UI ----------
  var css = '#pqb{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(8,6,24,.55);font-family:system-ui,-apple-system,Segoe UI,sans-serif}' +
    '#pqb .c{width:min(560px,92vw);background:#16123a;color:#fff;border:3px solid #ffd25e;border-radius:18px;padding:18px 20px;box-shadow:0 0 40px rgba(255,210,94,.45);animation:pqin .25s ease-out}' +
    '@keyframes pqin{from{transform:scale(.8);opacity:0}to{transform:none;opacity:1}}' +
    '#pqb .h{font-size:13px;letter-spacing:.12em;color:#ffd25e;font-weight:800;display:flex;justify-content:space-between}' +
    '#pqb .tip{margin:8px 0 10px;padding:8px 10px;background:#2a2366;border-radius:10px;font-size:17px;font-weight:700}' +
    '#pqb .q{font-size:20px;line-height:1.3;margin:6px 0 12px}' +
    '#pqb button{display:block;width:100%;text-align:left;margin:7px 0;padding:11px 14px;font-size:18px;border-radius:12px;border:2px solid #7b5cff;background:#231d55;color:#fff;cursor:pointer}' +
    '#pqb button b{display:inline-block;width:26px;color:#ffd25e}' +
    '#pqb button.ok{background:#1f7a3f;border-color:#5dff9a}#pqb button.no{background:#7a1f2a;border-color:#ff6b7d}' +
    '#pqb .why{min-height:24px;font-size:16px;margin-top:6px;color:#cfc6ff}';
  var st = document.createElement('style'); st.textContent = css;
  var count = 0, played = 0, last = rawNow(), lastRule = {}, open = false;

  function blockKeys(e) {
    if (!open) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.type === 'keydown' && open.answer && /^[123]$/.test(e.key)) open.answer(+e.key - 1);
  }
  ['keydown', 'keyup', 'keypress'].forEach(function (t) { window.addEventListener(t, blockKeys, true); });

  function show(b) {
    count++;
    lastRule[b.rule] = count;
    freeze();
    if (!st.parentNode) document.head.appendChild(st);
    var wrap = document.createElement('div'); wrap.id = 'pqb';
    var label = b._g === GAME ? 'QUICK RULE' : 'BONUS ROUND';
    wrap.innerHTML = '<div class="c"><div class="h"><span>⚡ ' + label + '</span></div>' +
      '<div class="tip"></div><div class="q"></div><div class="opts"></div><div class="why"></div></div>';
    wrap.querySelector('.tip').textContent = b.tip;
    wrap.querySelector('.q').textContent = b.q;
    var opts = wrap.querySelector('.opts'), btns = [];
    b.choices.forEach(function (c, i) {
      var x = document.createElement('button');
      x.innerHTML = '<b>' + (i + 1) + '</b>'; x.appendChild(document.createTextNode(c));
      x.addEventListener('click', function (e) { e.stopPropagation(); answer(i); });
      opts.appendChild(x); btns.push(x);
    });
    ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach(function (t) {
      wrap.addEventListener(t, function (e) { e.stopPropagation(); }, false);
    });
    var done = false;
    function answer(i) {
      if (done) return; done = true;
      var ok = i === b.answer;
      if (ok && window.PQ) window.PQ.correct();
      btns[b.answer].classList.add('ok'); if (!ok) btns[i].classList.add('no');
      wrap.querySelector('.why').textContent = (ok ? '✅ Yes! ' : '❌ Not quite. ') + b.why;
      seen[b._k] = 1;
      try {
        localStorage.setItem('pq10beats:seen:' + GAME, JSON.stringify(seen));
        var s = JSON.parse(localStorage.getItem('pq10beats:stats') || '{}');
        var g = s[GAME] = s[GAME] || { n: 0, ok: 0, miss: [] };
        g.n++; if (ok) g.ok++; else g.miss.push(b.rule);
        localStorage.setItem('pq10beats:stats', JSON.stringify(s));
      } catch (e) {}
      setTimeout(close, ok ? 1600 : 3800);
    }
    open = { answer: answer };
    document.body.appendChild(wrap);
    function close() { open = false; wrap.remove(); last = rawNow(); played = 0; thaw(); }
  }

  function start() {
    setInterval(function () {
      var now = rawNow(), dt = now - last; last = now;
      if (open || paused || document.hidden) return;
      played += Math.min(dt, 2000);
      if (played < EVERY) return;
      var ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return; // he is typing an answer
      show(pick());
    }, 500);
  }
  window.__pqBeat = { now: function () { if (!open && own.length) show(pick()); }, stats: function () { return localStorage.getItem('pq10beats:stats'); } };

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
