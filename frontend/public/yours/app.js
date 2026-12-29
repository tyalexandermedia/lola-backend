/**
 * /yours: an owner types their business name and plays their own customer.
 *
 * Scenes: type -> shop -> price -> booked. Everything is worked out in the
 * browser. The sample lives in the part of the link after "#", which browsers
 * never send to a server, so a typed name is not logged, stored or indexed.
 * Only the "Set mine up" form sends anything (POST /api/page-lead).
 *
 * Link format: /yours#b=<name>&t=<trade>&c=<town>&s=<services>&p=<own prices>
 *   s  service keys joined by "." (wash uses the same keys as price-pages.mjs)
 *   p  the owner's own prices, "key:price" joined by "."
 *
 * Rules: sample prices only, never a client's. The sample banner always shows.
 * No promise of leads or results. The name is never sent to analytics.
 */
(function (root) {
  'use strict';

  var HOME = { label: 'Home size', opts: ['Under 2,000 sq ft', '2,000 to 3,000 sq ft', '3,000 to 4,000 sq ft', 'Over 4,000 sq ft'], f: [0.83, 1, 1.22, 1.45] };
  var LOT = { label: 'Yard size', opts: ['Small yard', 'Average yard', 'Big yard'], f: [0.8, 1, 1.4] };
  var POOL = { label: 'Pool size', opts: ['Small pool', 'Average pool', 'Large pool'], f: [0.88, 1, 1.25] };
  var UNITS = { label: 'How many systems?', opts: ['One system', 'Two systems', 'Three systems'], f: [1, 1.85, 2.7] };
  var FLOORS = { label: 'Stories', opts: ['One story', 'Two stories'], f: [1, 1.2] };

  /** Sample prices are for the size with factor 1. "on" is ticked to start. */
  var TRADES = {
    wash: { label: 'Soft wash or pressure washing', ask: 'What needs cleaning?', size: HOME, at: 1, c: '#0f7c86', on: ['house', 'drive'], show: 6, s: {
      house: ['House washing', 299], roof: ['Roof cleaning', 499], drive: ['Driveway and sidewalks', 169], pavers: ['Paver sealing', 549],
      windows: ['Window cleaning', 179], gutters: ['Gutter cleaning', 139], cage: ['Pool cage and lanai', 229], pool: ['Pool deck cleaning', 149],
      patio: ['Patio cleaning', 149], fence: ['Fence cleaning', 149], deck: ['Deck cleaning', 209], rust: ['Rust removal', 119],
      gum: ['Gum and stain removal', 119], solar: ['Solar panel cleaning', 129], treat: ['Roof treatment plan', 179] } },
    pool: { label: 'Pool service', ask: 'What does the pool need?', size: POOL, at: 1, c: '#1668a8', on: ['weekly', 'filter'], show: 4, s: {
      weekly: ['Weekly service, first month', 169], green: ['Green pool cleanup', 349], filter: ['Filter clean', 95], salt: ['Salt cell clean', 89] } },
    lawn: { label: 'Lawn care', ask: 'What does the yard need?', size: LOT, at: 1, c: '#2d7a3a', on: ['mow', 'hedge'], show: 4, s: {
      mow: ['Mow, edge and blow', 65], hedge: ['Hedge trimming', 145], mulch: ['Fresh mulch', 295], clean: ['Yard cleanup', 249] } },
    hvac: { label: 'HVAC', ask: 'What do you need done?', size: UNITS, at: 0, c: '#2a5f9e', on: ['tune', 'drain'], show: 4, s: {
      tune: ['AC tune-up', 129], drain: ['Drain line clearing', 149], stat: ['Thermostat swap', 219], coil: ['Coil cleaning', 289] } },
    plumb: { label: 'Plumbing', ask: 'What needs fixing?', size: FLOORS, at: 0, c: '#24507a', on: ['drain'], show: 4, s: {
      drain: ['Drain clearing', 189], toilet: ['Toilet swap', 329], faucet: ['Faucet swap', 229], heater: ['Water heater swap', 1650] } },
    roof: { label: 'Roofing', ask: 'What does the roof need?', size: FLOORS, at: 0, c: '#7a5427', on: ['repair'], show: 4, s: {
      repair: ['Shingle repair, small area', 650], boot: ['Pipe boot replacement', 325], tune: ['Roof tune-up', 449], gutter: ['Gutter cleaning', 159] } },
    clean: { label: 'House cleaning', ask: 'What kind of clean?', size: HOME, at: 1, c: '#3d6f8f', on: ['deep'], show: 4, s: {
      std: ['Standard clean', 169], deep: ['Deep clean', 299], move: ['Move-out clean', 379], win: ['Inside windows', 119] } },
    other: { label: 'Something else', ask: 'What do you need done?', size: { label: 'Job size', opts: ['Small', 'Average', 'Large'], f: [0.75, 1, 1.5] }, at: 1, c: '#3a4a63', on: ['a'], show: 3, s: {
      a: ['Your main service', 249], b: ['Your second service', 149], d: ['Your add-on', 79] } },
  };

  var PLAN = 497, SETUP = 497;

  function clip(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function poss(n) { return /s$/i.test(n) ? n + '\u2019' : n + '\u2019s'; }

  /** Price of one service at a size. The owner's own number is kept exact at the base size. */
  function priceOf(trade, key, size, own) {
    var t = TRADES[trade], base = own && own[key] ? own[key] : t.s[key][1], f = t.size.f[size];
    if (f === 1) return base;
    var x = base * f;
    return x < 100 ? Math.round(x) : Math.round(x / 10) * 10 - 1;
  }

  function quote(trade, keys, size, own) {
    var lines = keys.map(function (k) { return { k: k, n: TRADES[trade].s[k][0], p: priceOf(trade, k, size, own) }; });
    var sub = lines.reduce(function (a, l) { return a + l.p; }, 0);
    var off = lines.length > 1 ? Math.round(sub * 0.1) : 0;
    return { lines: lines, sub: sub, off: off, total: sub - off };
  }

  /** Jobs of this size that cover a month, and the first month with setup. */
  function cover(job) {
    var j = Math.max(1, job);
    return { month: Math.ceil(PLAN / j), first: Math.ceil((PLAN + SETUP) / j) };
  }

  function encode(st) {
    var q = ['b=' + encodeURIComponent(st.b), 't=' + st.t];
    if (st.c) q.push('c=' + encodeURIComponent(st.c));
    if (st.s && st.s.length) q.push('s=' + st.s.join('.'));
    var p = Object.keys(st.own || {}).map(function (k) { return k + ':' + st.own[k]; });
    if (p.length) q.push('p=' + p.join('.'));
    return '#' + q.join('&');
  }

  function decode(hash) {
    var q = {};
    String(hash || '').replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i < 1) return;
      try { q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { /* bad escape: skip */ }
    });
    var t = has(TRADES, q.t || '') ? q.t : 'wash', own = {};
    (q.p || '').split('.').forEach(function (x) {
      var a = x.split(':'), n = Math.round(+a[1]);
      if (has(TRADES[t].s, a[0]) && n >= 1 && n <= 50000) own[a[0]] = n;
    });
    return {
      b: clip(q.b, 40), t: t, c: clip(q.c, 40), own: own,
      s: (q.s || '').split('.').filter(function (k, i, a) { return has(TRADES[t].s, k) && a.indexOf(k) === i; }),
    };
  }

  function keysFor(st) {
    return st.s && st.s.length ? st.s : Object.keys(TRADES[st.t].s).slice(0, TRADES[st.t].show);
  }

  var api = { TRADES: TRADES, clip: clip, poss: poss, priceOf: priceOf, quote: quote, cover: cover, encode: encode, decode: decode, keysFor: keysFor, money: money };
  if (typeof module !== 'undefined' && module.exports && !root.document) { module.exports = api; return; }

  /* ── page ─────────────────────────────────────────────────────────────── */
  var $ = function (id) { return document.getElementById(id); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var live = /(^|\.)coachtyleads\.com$/.test(location.hostname);
  var st = decode(location.hash);
  var pick = [], size = 0, day = '', last = null, scene = 'type', jobTouched = false;

  /* Counts only, live site only. Never the business name, town or prices. */
  var PH = 'phc_wSpZvSfqfZ9dLxujkupapvEbZyqLLQ5T6MZaBSd2XTXn', anon = 'yours-' + Math.random().toString(36).slice(2);
  try { anon = JSON.parse(localStorage.getItem('ph_' + PH + '_posthog')).distinct_id || anon; } catch (e) { /* first visit */ }
  function track(event, props) {
    if (!live) return;
    var p = { distinct_id: anon, $process_person_profile: false, $current_url: location.origin + '/yours', $pathname: '/yours', $referrer: document.referrer || '$direct', source: src };
    for (var k in props || {}) p[k] = props[k];
    try { fetch('https://us.i.posthog.com/capture/', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: PH, event: event, properties: p }) }).catch(function () {}); } catch (e) { /* noop */ }
  }
  var src = clip((new URLSearchParams(location.search)).get('from'), 24) || 'direct';

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function fill(cls, text) { Array.prototype.forEach.call(document.querySelectorAll(cls), function (n) { n.textContent = text; }); }
  function shown() { return st.b || 'Your Business'; }

  function setText() {
    var n = shown();
    fill('.v-name', n);
    fill('.v-poss', st.b ? poss(st.b) : 'your');
    fill('.v-area', st.c ? 'Serving ' + st.c + ' and nearby' : 'Serving your town and nearby');
    document.documentElement.style.setProperty('--shop', TRADES[st.t].c);
    $('ask').textContent = '1. ' + TRADES[st.t].ask;
    $('sizeLabel').textContent = '2. ' + TRADES[st.t].size.label;
  }

  function buildShop() {
    var t = TRADES[st.t], keys = keysFor(st), box = $('svc'), sel = $('size');
    pick = pick.filter(function (k) { return keys.indexOf(k) > -1; });
    if (!pick.length) pick = keys.filter(function (k) { return t.on.indexOf(k) > -1; });
    if (!pick.length) pick = [keys[0]];
    box.textContent = '';
    keys.forEach(function (k) {
      var l = el('label', pick.indexOf(k) > -1 ? 'on' : ''), i = el('input');
      i.type = 'checkbox'; i.value = k; i.checked = pick.indexOf(k) > -1;
      i.addEventListener('change', function () {
        pick = keys.filter(function (x) { return x === k ? i.checked : pick.indexOf(x) > -1; });
        l.classList.toggle('on', i.checked); $('err').hidden = true;
      });
      l.append(i, el('span', '', t.s[k][0])); box.append(l);
    });
    sel.textContent = '';
    t.size.opts.forEach(function (o, i) { var x = el('option', '', o); x.value = i; sel.append(x); });
    size = t.at; sel.value = size;
  }

  function buildEditor() {
    var box = $('own'); box.textContent = '';
    keysFor(st).forEach(function (k) {
      var l = el('label'), w = el('span', 'cash'), i = el('input');
      i.type = 'text'; i.inputMode = 'numeric'; i.maxLength = 6; i.value = st.own[k] || TRADES[st.t].s[k][1];
      i.addEventListener('input', function () {
        var n = parseInt(i.value.replace(/\D/g, ''), 10);
        if (n >= 1 && n <= 50000 && n !== TRADES[st.t].s[k][1]) st.own[k] = n; else delete st.own[k];
        save(); if (scene === 'price') showPrice(true);
      });
      w.append(el('b', '', '$'), i); l.append(el('span', '', TRADES[st.t].s[k][0]), w); box.append(l);
    });
    $('ownHint').textContent = 'Prices for: ' + TRADES[st.t].size.opts[TRADES[st.t].size.f.indexOf(1)].toLowerCase() + '. Other sizes follow.';
  }

  function save() { if (st.b) history.replaceState(null, '', location.pathname + location.search + encode(st)); }

  function go(next, quiet) {
    scene = next;
    document.body.dataset.scene = next;
    ['type', 'shop', 'price', 'booked'].forEach(function (s) {
      Array.prototype.forEach.call(document.querySelectorAll('[data-in~="' + s + '"]'), function (n) {
        n.hidden = n.dataset.in.split(' ').indexOf(next) < 0;
      });
    });
    if (quiet) return;
    var head = $('say-' + next);
    if (head) head.focus({ preventScroll: true });
    $('stage').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }

  function start(fromLink) {
    setText(); buildShop(); buildEditor(); save();
    go('shop', fromLink);
    track('yours_page_made', { trade: st.t, from_link: !!fromLink });
  }

  function showPrice(quiet) {
    if (!pick.length) { $('err').hidden = false; return; }
    last = quote(st.t, pick, size, st.own);
    var L = $('lines'); L.textContent = '';
    last.lines.forEach(function (l) { var li = el('li'); li.append(el('span', '', l.n), el('span', '', money(l.p))); L.append(li); });
    if (last.off) { var li = el('li', 'off'); li.append(el('span', '', 'Bundle savings, 10%'), el('span', '', '\u2212' + money(last.off))); L.append(li); }
    $('total').textContent = money(last.total);
    if (!quiet || !$('days').children.length) {
      var D = $('days'), d = new Date(); D.textContent = '';
      for (var n = 0; n < 3;) {
        d.setDate(d.getDate() + 1); if (!d.getDay()) continue;
        (function (label) {
          var b = el('button', '', label); b.type = 'button';
          b.onclick = function () { day = label; Array.prototype.forEach.call(D.children, function (x) { x.setAttribute('aria-pressed', x === b); }); };
          D.append(b);
        })(d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
        n++;
      }
      D.firstChild.click();
    }
    setJob(last.total);
    if (!quiet) { go('price'); track('yours_price_seen', { trade: st.t, own_prices: Object.keys(st.own).length > 0 }); }
  }

  function setJob(n) {
    if (!jobTouched) { $('job').value = Math.round(n); }
    var j = parseInt($('job').value.replace(/\D/g, ''), 10), out = $('math');
    out.textContent = '';
    if (!(j > 0)) { out.textContent = 'Type what a normal job brings in.'; return; }
    var c = cover(j), jobs = function (x) { return x === 1 ? 'one job' : x + ' jobs'; };
    out.append(el('b', '', c.month === 1 ? 'One job a month covers it.' : c.month + ' jobs a month cover it.'));
    out.append(el('span', '', ' The first month has the setup in it, so that one takes ' + jobs(c.first) + '. That\u2019s money in, before your own costs.'));
  }

  function booked() {
    var names = last.lines.map(function (l) { return l.n; }).join(', ');
    $('nJob').textContent = names;
    $('nCash').textContent = money(last.total);
    $('nDay').textContent = day;
    $('nText').textContent = '\u201cYou\u2019re booked with ' + shown() + ' for ' + day + '. Your price is ' + money(last.total) + '.\u201d';
    $('bar').classList.add('ready');
    go('booked');
    track('yours_booked', { trade: st.t });
  }

  /* form at the top */
  Object.keys(TRADES).forEach(function (k) { var o = el('option', '', TRADES[k].label); o.value = k; $('trade').append(o); });
  $('biz').value = st.b; $('trade').value = st.t; $('town').value = st.c;
  $('biz').addEventListener('input', function () { st.b = clip($('biz').value, 40); $('need').hidden = true; setText(); });
  $('trade').addEventListener('change', function () { st.t = $('trade').value; st.own = {}; st.s = []; pick = []; setText(); buildShop(); buildEditor(); });
  $('make').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!st.b) { $('need').hidden = false; $('biz').focus(); return; }
    if (document.activeElement) document.activeElement.blur();
    start(false);
  });
  $('town').addEventListener('input', function () { st.c = clip($('town').value, 40); $('lead').town.value = st.c; setText(); save(); });

  $('size').addEventListener('change', function () { size = +$('size').value; });
  $('see').onclick = function () { showPrice(false); };
  $('book').onclick = booked;
  $('backShop').onclick = function () { go('shop'); };
  $('again').onclick = function () { $('bar').classList.remove('ready'); go('shop'); };
  $('rename').onclick = function () { go('type'); $('biz').focus(); };
  $('edit').addEventListener('toggle', function () { if ($('edit').open) track('yours_prices_opened', { trade: st.t }); });
  $('job').addEventListener('input', function () { jobTouched = true; setJob(0); });

  /* share */
  $('share').onclick = function () {
    var url = location.origin + '/yours' + encode(st), b = $('share');
    track('yours_shared', { trade: st.t });
    var ok = function () { b.textContent = 'Link copied'; setTimeout(function () { b.textContent = 'Send this to someone'; }, 2500); };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { navigator.share({ title: shown() + ', with instant prices (sample)', url: url }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok, function () { prompt('Copy your link:', url); }); else prompt('Copy your link:', url);
  };

  /* "Set mine up" */
  $('lead').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, btn = $('send'), bad = $('bad');
    var v = { firstName: clip(f.firstName.value, 40), phone: f.phone.value, email: clip(f.email.value, 120) };
    var digits = v.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    var why = !v.firstName ? 'Add your first name.' : digits.length !== 10 ? 'Check the mobile number. It needs 10 digits.' : !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.email) ? 'Check the email address.' : '';
    var biz = clip(f.business.value, 60);
    var town = clip(f.town.value, 60);
    if (!why && !biz) why = 'Add your business name.';
    if (!why && !town) why = 'Add your town, so I can check that your area is open.';
    bad.hidden = !why; bad.textContent = why;
    if (why || btn.disabled) return;
    btn.disabled = true; btn.textContent = 'Sending\u2026';
    st.b = st.b || clip(biz, 40); st.c = st.c || clip(town, 40);
    var own = Object.keys(st.own).map(function (k) { return TRADES[st.t].s[k][0] + ' ' + money(st.own[k]); }).join(', ');
    fetch('/api/page-lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      firstName: v.firstName, phone: v.phone, email: v.email, business: biz, company: f.company.value,
      trade: st.t, town: town, prices: own, job: last ? money(last.total) : '', sample: encode(st), from: src,
    }) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return r.ok && j.ok ? j : Promise.reject(); }); }).then(function (j) {
      var open = j.area !== 'taken', canPay = open && (j.pay || !live);
      f.hidden = true; $('steps').hidden = !open;
      fill('.v-town', town);
      $('taken').hidden = open; $('pay').hidden = !canPay; $('thanks').hidden = !open || !!canPay;
      Array.prototype.forEach.call(document.querySelectorAll('.mailed'), function (n) { n.hidden = !j.emailed; });
      if (canPay && /^https:\/\/buy\.stripe\.com\//.test(j.pay || '')) $('payNow').href = j.pay;
      var box = $(open ? (canPay ? 'pay' : 'thanks') : 'taken');
      box.focus({ preventScroll: true }); $('real').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      $('bar').classList.add('done');
      track('yours_lead_saved', { trade: st.t, area: j.area });
    }).catch(function () {
      btn.disabled = false; btn.textContent = 'Set mine up';
      bad.hidden = false; bad.textContent = 'That didn\u2019t go through. Text Ty at (727) 300-6573 and he\u2019ll take it from there.';
      track('yours_lead_failed', { trade: st.t });
    });
  });
  $('payNow').addEventListener('click', function (e) {
    if (this.getAttribute('href') === '#pay') { e.preventDefault(); $('demo').hidden = false; return; }
    track('yours_pay_opened', { trade: st.t });
  });
  $('biz').addEventListener('change', function () { if (!$('lead').business.value) $('lead').business.value = st.b; });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { $('bar').classList.toggle('away', es[0].isIntersecting); }).observe($('lead'));
    var tix = $('tix');
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { tix.classList.add('in'); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(tix);
  } else { $('tix').classList.add('in'); }

  setText(); buildShop(); buildEditor(); setJob(quote(st.t, pick, size, st.own).total);
  if (st.c) $('lead').town.value = st.c;
  if (st.b) { $('lead').business.value = st.b; start(true); } else go('type', true);
  track('$pageview', {});
})(typeof window !== 'undefined' ? window : globalThis);
