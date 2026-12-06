/* Progress sync: mirrors pq10* localStorage keys to the server so progress
   survives a new link, a new browser or a reload. Load before game scripts. */
(function () {
  if (!/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) return; // static hosting has no /progress server
  if (/[?&]nosync=1/.test(location.search) || sessionStorage.getItem('pqNoSync')) { try { sessionStorage.setItem('pqNoSync', '1'); } catch (e) {} return; }
  var LS;
  try { LS = window.localStorage; LS.getItem('x'); } catch (e) { return; }
  var isKey = function (k) { return typeof k === 'string' && k.indexOf('pq10') === 0; };
  var server = {};
  try {
    var x = new XMLHttpRequest();
    x.open('GET', '/progress', false);
    x.send();
    if (x.status === 200) server = JSON.parse(x.responseText) || {};
  } catch (e) { server = {}; }
  var proto = Storage.prototype, rawSet = proto.setItem, rawDel = proto.removeItem;
  var purge = server.__purge || {}; delete server.__purge;
  Object.keys(purge).forEach(function (k) { if (LS.getItem(k) === purge[k]) rawDel.call(LS, k); });
  // server -> local (fill anything this browser is missing)
  Object.keys(server).forEach(function (k) {
    if (isKey(k) && LS.getItem(k) === null) rawSet.call(LS, k, server[k]);
  });
  var pend = { set: {}, del: [] }, t = null;
  function flush() {
    t = null;
    var body = JSON.stringify(pend);
    pend = { set: {}, del: [] };
    try {
      if (!navigator.sendBeacon || !navigator.sendBeacon('/progress', new Blob([body], { type: 'application/json' }))) {
        fetch('/progress', { method: 'POST', body: body, keepalive: true });
      }
    } catch (e) {}
  }
  function queue() { if (!t) t = setTimeout(flush, 300); }
  // local -> server (push anything the server is missing)
  for (var i = 0; i < LS.length; i++) {
    var k = LS.key(i);
    if (isKey(k) && server[k] !== LS.getItem(k)) pend.set[k] = LS.getItem(k);
  }
  if (Object.keys(pend.set).length) queue();
  proto.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === LS && isKey(k)) { pend.set[k] = String(v); queue(); }
  };
  proto.removeItem = function (k) {
    rawDel.call(this, k);
    if (this === LS && isKey(k)) { delete pend.set[k]; pend.del.push(k); queue(); }
  };
  window.addEventListener('pagehide', function () { if (t) { clearTimeout(t); flush(); } });
})();
