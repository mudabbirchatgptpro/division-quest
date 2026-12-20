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
    '#pqb button.pqok{background:#1f7a3f;border-color:#5dff9a}#pqb button.pqno{background:#7a1f2a;border-color:#ff6b7d}#pqb button:disabled{cursor:default}' +
    '#pqb button.pqgo{text-align:center;background:#ffd25e;color:#1b1447;border-color:#ffd25e;font-weight:800}' +
    '#pqb input{box-sizing:border-box;width:100%;font-size:24px;font-weight:700;padding:11px 14px;border-radius:12px;border:3px solid #7b5cff;background:#0b0822;color:#fff;outline:none}#pqb input:focus{border-color:#ffd25e}' +
    '#pqb .pqn{font-size:15px;color:#ffd25e;margin-top:6px}' +
    '#pqb .pqw{min-height:24px;font-size:17px;line-height:1.4;margin-top:8px;color:#e3dcff}#pqb .pqw b{color:#ffd25e}' +
    '#pqb .pqf{display:flex;align-items:center;gap:14px;margin:10px 0 4px}#pqb .pqm{font-size:62px;line-height:1;width:74px;text-align:center}' +
    '#pqb .pqm.hit{animation:pqhit .5s 2}#pqb .pqm.ko{animation:pqko .9s forwards}#pqb .pqm.roar{animation:pqroar .5s 2}' +
    '@keyframes pqhit{0%,100%{transform:none}25%{transform:translateX(-14px) rotate(-12deg)}75%{transform:translateX(14px) rotate(12deg)}}@keyframes pqko{to{transform:rotate(200deg) scale(0);opacity:0}}@keyframes pqroar{50%{transform:scale(1.35)}}' +
    '#pqb .pqhp{flex:1}#pqb .pqnm{font-weight:800;font-size:17px;margin-bottom:5px}#pqb .pqbar{display:flex;gap:5px}#pqb .pqbar span{flex:1;height:16px;border-radius:5px;background:#ff4d63;transition:background .5s}#pqb .pqbar span.off{background:#3a3468}' +
    '#pqb .pqbet{display:flex;gap:8px;margin:8px 0}#pqb .pqbet button{margin:0;padding:8px 10px;font-size:15px;text-align:center}#pqb .pqbet button.on{border-color:#ffd25e;background:#4a3d0f}' +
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
    count++; S.pass(false);
    if (!paused) freeze();
    if (!st.parentNode) document.head.appendChild(st);
    var sum = S.summary(), me = sum.list.filter(function (x) { return x.id === b.skill; })[0] || { streak: 0 };
    var wrap = document.createElement('div'); wrap.id = 'pqb';
    wrap.innerHTML = '<div class="pqc"><div class="pqh"><span>⚡ BOSS FIGHT · <span class="pqsk"></span> <i></i></span><span class="pqtot"></span></div>' +
      '<div class="pqf"><div class="pqm"></div><div class="pqhp"><div class="pqnm"></div><div class="pqbar"><span></span><span></span><span></span></div></div></div><div class="pqtip"></div><div class="pqq"></div><div class="pqbet"><button>😎 SURE: win 3 decoys, or lose 1</button><button class="on">🤔 NOT SURE: win 1 decoy</button></div><div class="pqo"></div><div class="pqw"></div></div>';
    wrap.querySelector('.pqsk').textContent = (b.name).toUpperCase();
    wrap.querySelector('.pqh i').textContent = dots(me.streak);
    wrap.querySelector('.pqtot').textContent = sum.mastered + '/' + sum.total + ' mastered';
    wrap.querySelector('.pqtip').textContent = b.round === 1 ? '🔥 ROUND 1 · BOSS ' + b.no + ' OF ' + b.total + '. One try. Harder than the test. Paper first.' : b.lv === 2 ? '🔥 ROUND 2 · BOSS AGAIN, new numbers. Paper first.' : '🪜 ONE STEP BACK. ' + b.tip; // no rule on a boss: it has to come from his head
    var qEl = wrap.querySelector('.pqq'); qEl.textContent = b.q;
    if (b.svg) { var pic = document.createElement('div'); pic.innerHTML = b.svg; qEl.parentNode.insertBefore(pic, qEl); } // map picture: built by pq-stream, never user text
    if (b.q.length > 40) qEl.className = 'pqq pqlong';
    var opts = wrap.querySelector('.pqo'), why = wrap.querySelector('.pqw'), btns = [], tries = 0, done = false, firstOk = null, typed0, again = false;
    // The fight: health = boss wins still needed. First-try win takes all three bars.
    var T = +(b.name || '1').charAt(0), MON = { 1: ['👻', 'Place Value Phantom'], 2: ['🐙', 'Decimal Kraken'], 3: ['🤖', 'Multiply Mech'], 4: ['🦂', 'Point Scorpion'], 5: ['👹', 'Long Division Ogre'], 6: ['🐉', 'Decimal Dragon'] }[T] || ['👾', 'Boss'];
    var mon = wrap.querySelector('.pqm'), bars = wrap.querySelectorAll('.pqbar span'), bets = wrap.querySelectorAll('.pqbet button'), sure = false;
    mon.textContent = MON[0]; wrap.querySelector('.pqnm').textContent = MON[1] + (b.lv === 2 ? '' : ' 🛡️ shield up: break it with ' + (b.lv === 1 ? '1 step' : '2 steps'));
    function hp(n) { for (var i = 0; i < 3; i++) bars[i].className = i < n ? '' : 'off'; }
    hp(3 - me.streak);
    function bet(x) { if (done || tries) return; sure = x; bets[0].className = x ? 'on' : ''; bets[1].className = x ? '' : 'on'; var i = wrap.querySelector('input'); if (i) i.focus(); }
    bets[0].addEventListener('click', function () { bet(true); }); bets[1].addEventListener('click', function () { bet(false); });
    ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach(function (t) {
      wrap.addEventListener(t, function (e) { e.stopPropagation(); }, false);
    });
    function finish(ok) { // first-try result is what counts toward mastery
      if (firstOk === null) firstOk = ok;
      var r = S.record(b.skill, firstOk, true, typed0) || {}; again = !!r.again;
      if (window.PQ) window.PQ.grant(firstOk ? (sure ? 3 : 1) : (sure ? -1 : 0));
      hp(3 - (r.streak || 0)); mon.className = 'pqm ' + (r.newly ? 'ko' : firstOk ? 'hit' : 'roar');
      wrap.querySelector('.pqh i').textContent = dots(r.streak || 0);
      if (r.sum) wrap.querySelector('.pqtot').textContent = r.sum.mastered + '/' + r.sum.total + ' mastered';
      if (r.newly) { var w = document.createElement('div'); w.className = 'pqwin'; w.textContent = r.all ? '🏆 EVERY BOSS BEATEN. Questions now come only every 3 minutes.' : (r.cold ? '⚡ BEATEN ON THE FIRST TRY: ' : '⭐ BOSS BEATEN: ') + b.name; why.parentNode.appendChild(w); }
      if (r.r1done) { var d = document.createElement('div'); d.className = 'pqwin'; d.textContent = '🏁 ROUND 1 DONE: ' + r.firsts + ' of ' + r.sum.total + ' on the first try. Round 2: only the ones that got away.'; why.parentNode.appendChild(d); }
      wrap.querySelectorAll('.pqpass,.pqskip').forEach(function (x) { x.remove(); });
      return r;
    }
    var SAVED = '<b>This boss comes back in Round 2.</b>';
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
      if (b.missed !== undefined) { tries = 1; firstOk = false; typed0 = b.missed; why.innerHTML = '❌ ' + b.missed + ' was not it. ' + S.hint(b, b.missed) + ' <b>One more try.</b>'; }
      setTimeout(function () { try { inp.focus(); } catch (e) {} }, 60);
    }
    function answer(i) {
      if (done) return; done = true; typed0 = b.choices[i];
      var ai = b.choices.indexOf(b.a), ok = i === ai;
      btns.forEach(function (x) { x.disabled = true; });
      if (ok || b.round !== 1) btns[ai].classList.add('pqok'); if (!ok) btns[i].classList.add('pqno');
      why.innerHTML = ok ? '✅ Yes! ' + b.why : b.round === 1 ? '❌ Not that one. ' + SAVED : '❌ Not quite. ' + b.why;
      finish(ok);
      if (ok) { open = {}; setTimeout(close, 2200); } else { open = {}; goButton('GOT IT ▶'); }
    }
    if (b.round === 1) setTimeout(function () { // stuck: an honest pass, counted as a miss
      if (done || !wrap.parentNode) return;
      var p = document.createElement('button'); p.className = 'pqpass'; p.textContent = '🤷 I do not know this one yet';
      p.addEventListener('click', function (e) { e.stopPropagation(); if (done) return; done = true; sure = false; typed0 = 'pass'; btns.forEach(function (x) { x.disabled = true; }); var i = wrap.querySelector('input'); if (i) i.disabled = true; p.remove(); why.innerHTML = '👍 Honest answer. ' + SAVED; finish(false); open = {}; goButton('NEXT ▶'); });
      why.parentNode.appendChild(p);
    }, 45000);
    var locking = false;
    function submit() {
      var v = S.parseNum(inp.value);
      if (locking) { if (v !== null && S.numEq(v, b.a)) { open = {}; close(); } return; }
      if (done) return;
      if (v === null) { why.textContent = 'Type a number, like 0.45'; return; }
      tries++; if (tries === 1) typed0 = v;
      if (S.numEq(v, b.a)) {
        done = true; inp.disabled = true;
        why.innerHTML = '✅ ' + (tries === 1 ? 'Yes! ' : 'Got it on the second try. ') + b.why;
        finish(tries === 1); open = {}; setTimeout(close, tries === 1 ? 2200 : 3000); return;
      }
      if (b.round === 1) { done = true; inp.disabled = true; why.innerHTML = '❌ ' + v + ' is not it. ' + S.hint(b, v).replace(' Then check each step on paper.', '') + ' ' + SAVED; finish(false); open = {}; goButton('NEXT ▶'); return; }
      if (tries === 1) { firstOk = false; S.miss(v); why.innerHTML = '❌ ' + v + ' is not it. ' + S.hint(b, v) + ' <b>One more try.</b>'; inp.value = ''; return; }
      done = true; locking = true; finish(false);
      why.innerHTML = '❌ You typed ' + v + '.<br>' + b.why + '<br><b>Type ' + b.a + ' to lock it in.</b>'; inp.value = ''; inp.focus();
    }
    document.body.appendChild(wrap);
    S.onSkip = function (later) { if (done || !wrap.parentNode || !(later === true ? S.later() : S.skip())) return; done = true; wrap.remove(); show(S.next()); };
    var sk = document.createElement('button'); sk.className = 'pqskip'; sk.style.textAlign = 'center'; sk.textContent = '⏭ Postpone: next question';
    sk.addEventListener('click', function (e) { e.stopPropagation(); S.onSkip(true); }); why.parentNode.appendChild(sk);
    var pb = document.createElement('button'); pb.className = 'pqskip'; pb.style.textAlign = 'center'; pb.textContent = '🎟 Pass: play now, same question next time';
    pb.addEventListener('click', function (e) { e.stopPropagation(); if (done) return; S.pass(); again = false; close(); }); why.parentNode.appendChild(pb);
    function close() { open = false; wrap.remove(); if (again) { show(S.next()); return; } last = rawNow(); played = 0; unsaved = 0; S.played(0); thaw(); }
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
  if (S.fresh()) played = 1e9; // hardest first, while he is fresh
  start();
  window.__pqBeat = { now: function () { if (!open) show(S.next()); }, isOpen: function () { return !!open; }, played: function () { return played; } };

  // ---------- Decoy power-up: every 5 correct answers earns 1 decoy ----------
  // Games call PQ.correct() on each correct main answer and listen for the
  // 'pq:decoy' window event ({detail:{ms}}) to distract their drones/guards/rivals.
  var NODECOY = /^g11/.test(GAME), DKEY = 'pq10decoy:all', // one stock for every game
      DMS = 8000;
  var dz = { streak: 0, have: 0, used: 0 };
  try { var sv = JSON.parse(localStorage.getItem(DKEY) || 'null'); if (sv) dz = sv; } catch (e) {}
  var activeUntil = 0, badge = null;
  function dsave() { try { localStorage.setItem(DKEY, JSON.stringify(dz)); } catch (e) {} }
  function drender() {
    if (!document.body || NODECOY) return;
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
    el.style.cssText = 'position:fixed;left:50%;bottom:4%;transform:translateX(-50%);z-index:2147483500;padding:12px 18px;border-radius:14px;background:#0d2a4a;border:2px solid #5de0ff;color:#fff;font:800 20px system-ui,sans-serif;box-shadow:0 0 30px #5de0ff;pointer-events:none';
    document.body.appendChild(el); setTimeout(function () { el.remove(); }, 2200);
  }
  function correct() {
    dz.streak++;
    if (dz.streak >= 5) { dz.streak = 0; dz.have++; toastD('🛸 Decoy earned! Press Q to distract the enemies.'); }
    dsave(); drender();
  }
  function grant(n) {
    if (!n) return; var was = dz.have; dz.have = Math.max(0, dz.have + n); dsave(); drender();
    if (dz.have !== was) toastD(n > 0 ? '🛸 +' + n + ' decoy' + (n > 1 ? 's' : '') + '! They work in every game.' : '🛸 You were sure: 1 decoy lost.');
  }
  function useDecoy() {
    if (NODECOY || !dz.have || paused || open || rawNow() < activeUntil) return false;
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
  window.PQ = { correct: correct, grant: grant, useDecoy: useDecoy, decoyActive: function () { return rawNow() < activeUntil; }, state: function () { return dz; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', drender); else drender();
})();
