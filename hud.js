const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const txt = (el, v) => { if (el && el._t !== v) { el._t = v; el.textContent = v; } };
const cls = (el, c, on) => { on = !!on; if (el && el.classList.contains(c) !== on) el.classList.toggle(c, on); };
const attr = (el, a, v) => { const k = '_a_' + a; if (el && el[k] !== v) { el[k] = v; v == null ? el.removeAttribute(a) : el.setAttribute(a, v); } };
const html = (el, v) => { if (el && el._h !== v) { el._h = v; el.innerHTML = v; } };
const bar = (el, p) => { const v = Math.round(Math.max(0, Math.min(1, p || 0)) * 200) / 200; if (el && el._p !== v) { el._p = v; el.style.transform = `scaleX(${v})`; } };
const anim = (el, c) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); clearTimeout(el['_' + c]); el['_' + c] = setTimeout(() => el.classList.remove(c), 500); };

const SVG = {
  shop: '<svg viewBox="0 0 24 24"><path d="M4 9.5 5.5 4h13L20 9.5a2.7 2.7 0 0 1-5.3.6 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 9.5zM5.5 12.5V20h13v-7.5M10 20v-4.5h4V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  lot: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z M9 4v13.5M15 6.5V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  hall: '<svg viewBox="0 0 24 24"><path d="M2.8 9.2h18.4L12 3.2z" fill="currentColor"/><path d="M5.5 11.5v6.5M10 11.5v6.5M14 11.5v6.5M18.5 11.5v6.5M3 20.6h18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg>',
  fest: '<svg viewBox="0 0 24 24"><path d="M2.5 4.5c6 4 13 4 19 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M5 6.3 6.6 12 9.2 7.6zM10.4 8.1 12 14l1.6-5.9zM14.8 7.6 17.4 12 19 6.3z" fill="currentColor"/><circle cx="5" cy="17" r="1.3" fill="currentColor"/><circle cx="12" cy="19.5" r="1.3" fill="currentColor"/><circle cx="19" cy="16.5" r="1.3" fill="currentColor"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V6M6 11.5 12 5.5l6 6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M9 5.5 15.5 12 9 18.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="currentColor"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="3.3" fill="currentColor"/><path d="M2.5 20c.4-4.3 3-6.7 6.5-6.7s6.1 2.4 6.5 6.7z" fill="currentColor"/><path d="M18.5 6v6.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="18.5" cy="16.5" r="1.6" fill="currentColor"/></svg>',
  info: '<svg viewBox="0 0 24 24"><path d="M3.5 9.5 5 4h14l1.5 5.5M5 12v8h14v-8" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><path d="M9 15.5h6M12 12.5v6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>'
};
const TREND = {
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V6.5M6.5 12 12 6.5l5.5 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v12.5M6.5 12l5.5 5.5 5.5-5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  flat: '<svg viewBox="0 0 24 24"><path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
const MOUTH = ['M7.5 14c1.2 2 2.7 3 4.5 3s3.3-1 4.5-3', 'M8 15.5h8', 'M7.5 17.2c1.2-2 2.7-3 4.5-3s3.3 1 4.5 3'];
const smiley = f => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><circle cx="8.6" cy="9.8" r="1.5" fill="#22304a"/><circle cx="15.4" cy="9.8" r="1.5" fill="#22304a"/><path d="${MOUTH[f]}" fill="none" stroke="#22304a" stroke-width="1.9" stroke-linecap="round"/></svg>`;

export function createHud(G) {
  const { L, world } = G;
  const { lookTier, nextLookLevel, LOOK_NAMES } = G.look;
  const SHOPS = L.SHOPS, DISTRICTS = L.DISTRICTS, TRACKS = L.TRACKS, PROJECTS = L.PROJECTS, PM = L.PRICE_MODES, NS = SHOPS.length;
  const TMAX = L.TRACK_MAX, PSTEP = L.PERK_STEP, SAVE_SECONDS = 240;
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // ---------- Zahlen ----------
  const comma = s => s.replace('.', ',');
  const trim = s => s.replace(/,(\d*?)0+$/, ',$1').replace(/,$/, '');
  const dec = (v, d) => trim(comma(v.toFixed(d)));
  const usd = (n, up) => L.format(n, up) + ' $';
  const usdRate = v => (v > 0 && v < 10 ? dec(Math.floor(v * (v < 1 ? 100 : 10)) / (v < 1 ? 100 : 10), v < 1 ? 2 : 1) : L.format(v)) + ' $/s';
  const rate = v => (v < 10 ? comma((Math.round(v * 10) / 10).toFixed(1)) : L.format(v)) + '/s';
  const r2 = v => comma((v || 0).toFixed(2));
  const pct = v => Math.round(v * 100) + '\u00a0%';
  const plus = f => '+' + Math.round((f - 1) * 100) + '\u00a0%';
  const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const later = s => (s >= 60 ? Math.ceil(s / 60) + ' min' : Math.ceil(s) + ' s');
  const hours = s => dec(s / 3600, 1) + ' h';
  function pair(a, b, d) {
    if (a >= 1000) return [L.format(a), L.format(b)];
    if (d == null) d = a >= 100 ? 0 : a >= 10 ? 1 : 2;
    while (d < 3 && a.toFixed(d) === b.toFixed(d)) d++;
    return [dec(a, d), dec(b, d)];
  }

  const E = {};
  for (const id of ['money', 'income', 'cust', 'pop', 'goal', 'goalText', 'goalSub', 'goalBar', 'under', 'toasts', 'festBadge', 'festTime', 'card', 'cardIcon', 'cardTitle', 'cardSub', 'cardBody', 'cardClose', 'hallBtn', 'hallDot', 'homeBtn', 'menuBtn', 'arrows', 'top', 'modal', 'modalTitle', 'modalBody', 'modalBtns']) E[id] = $(id);
  const hud = $('hud');
  hud.hidden = false;
  let shown = null, slowT = 1, goalT = 9, mode = 1, lastTab = 'build', card = { kind: null, i: -1, k: {} }, goal = null, hint = null, hold = null, wasFest = null, starAt = [];

  // ---------- Toasts ----------
  const recent = new Map();
  function toast(msg, kind = '', ms = 2600) {
    const now = performance.now();
    if (now - (recent.get(msg) || -1e9) < 1200) return;
    recent.set(msg, now);
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    E.toasts.append(el);
    while (E.toasts.children.length > 3) E.toasts.firstElementChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
  }

  // ---------- Dialoge ----------
  const queue = [];
  let cur = null;
  function dialog(o) { queue.push(o); if (!cur) nextDialog(); }
  function nextDialog() {
    cur = queue.shift() || null;
    if (!cur) return;
    stopHold();
    cur.prev = cur.prev || document.activeElement;
    E.modalTitle.textContent = cur.title;
    E.modalBody.innerHTML = cur.body;
    E.modalBtns.textContent = '';
    for (const b of cur.buttons || [{ label: 'OK', kind: 'primary' }]) {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'btn ' + (b.kind || ''); el.textContent = b.label;
      if (b.id) el.id = b.id;
      el.addEventListener('click', () => closeDialog(b.action));
      E.modalBtns.append(el);
    }
    E.modal.hidden = false;
    const f = E.modalBtns.querySelector('.primary') || E.modalBtns.querySelector('button');
    f?.focus({ preventScroll: true });
  }
  function closeDialog(action) {
    const c = cur;
    if (!c) return;
    cur = null;
    E.modal.hidden = true;
    const p = c.prev;
    if (p && p.isConnected && p.focus && !E.modal.contains(p)) p.focus({ preventScroll: true });
    else document.activeElement?.blur?.();
    action?.();
    c.onClose?.();
    if (!cur) nextDialog();
  }
  function clearDialogs() { queue.length = 0; if (cur) { cur.onClose = null; closeDialog(); } }
  document.addEventListener('keydown', e => {
    if (!cur) return;
    if (e.key === 'Escape') { e.preventDefault(); if (!cur.sticky) closeDialog(); return; }
    if (e.key !== 'Tab') return;
    const f = [...E.modal.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled);
    if (!f.length) return e.preventDefault();
    const first = f[0], last = f[f.length - 1], a = document.activeElement, out = !E.modal.contains(a);
    if (e.shiftKey && (a === first || out)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || out)) { e.preventDefault(); first.focus(); }
  });
  E.modal.addEventListener('pointerdown', e => { if (e.target === E.modal && cur && !cur.sticky) closeDialog(); });

  // ---------- Aktionen ----------
  const can = () => !cur && G.canAct();
  const builtShop = i => i >= 0 && i < NS && !!G.state.shops[i]?.built;
  const cardK = (kind, i, key) => (card.kind === kind && (i == null || card.i === i) ? card.k[key] : null);
  function deny(el, i) { anim(el, 'shake'); if (i >= 0) world.feedback('deny', i); }
  function afterBuy() { goal = null; goalT = 9; slowT = 1; G.changed?.(); }
  function trackN(st, i, t) {
    const room = TMAX - L.trackLevel(st, i, t);
    if (room <= 0 || !st.shops[i].built) return 0;
    if (mode === 'max') return Math.max(1, L.maxTrackUpgrades(st, i, t));
    return Math.min(mode, room);
  }
  function buyTrack(i, t, quiet) {
    const st = G.state, btn = cardK('shop', i, 't' + t);
    if (!can() || !builtShop(i) || !(t >= 0 && t < TRACKS.length)) return false;
    const n = trackN(st, i, t), before = st.shops[i].level;
    const r = n > 0 ? L.upgradeTrack(st, i, t, n) : null;
    if (!r) { if (!quiet && n > 0) deny(btn, i); return false; }
    world.feedback(r.perk ? 'perk' : 'upgrade', i);
    if (r.perk) toast(`Bonus freigeschaltet: ${r.perk}!`, 'gold', 3200);
    const t0 = lookTier(before), t1 = lookTier(st.shops[i].level);
    if (t1 > t0) toast('Neues Aussehen: ' + LOOK_NAMES[t1] + '!', 'gold');
    anim(btn, 'popped');
    afterBuy();
    return true;
  }
  function hire(i) {
    const st = G.state, btn = cardK('shop', i, 'st');
    if (!can() || !builtShop(i)) return false;
    if (!L.hireStaff(st, i)) { if (st.shops[i].staff < L.maxStaff(st, i)) deny(btn, i); return false; }
    world.feedback('staff', i);
    toast('Neue Mitarbeiterin bei ' + SHOPS[i].name + '!', 'good', 1800);
    anim(btn, 'popped');
    afterBuy();
    return true;
  }
  function setPrice(i, m) {
    if (!can() || !builtShop(i) || !L.setPrice(G.state, i, m)) return false;
    anim(card.kind === 'shop' && card.i === i ? E.cardBody.querySelector(`[data-price="${m}"]`) : null, 'popped');
    afterBuy();
    return true;
  }
  function buildShop(i) {
    const st = G.state;
    if (!can() || !(i >= 0 && i < NS)) return false;
    if (!L.build(st, i)) { deny(cardK('lot', i, 'b'), i); return false; }
    starAt[i] = undefined;
    world.sync(st);
    world.feedback('build', i);
    toast(SHOPS[i].name + ' eröffnet!', 'good');
    afterBuy();
    openShop(i, false, 'build');
    return true;
  }
  function unlock() {
    const st = G.state, d = st.districts;
    if (!can()) return false;
    if (!L.unlockDistrict(st)) { anim(cardK('district', null, 'b'), 'shake'); world.feedback('deny', d, 'district'); return false; }
    world.sync(st);
    world.feedback('district', d);
    world.focusDistrict(d);
    toast(DISTRICTS[d].name + ' freigeschaltet!', 'gold');
    closeCard();
    afterBuy();
    return true;
  }
  function buyProject(id) {
    const st = G.state, idx = PROJECTS.findIndex(p => p.id === id), btn = cardK('hall', null, 'p_' + id);
    if (!can() || idx < 0) return false;
    if (!L.buyProject(st, id)) { if (Number.isFinite(L.projectCost(st, id))) deny(btn, -1); return false; }
    world.feedback('project', idx);
    toast(`${PROJECTS[idx].name}: Stufe ${L.projectLevel(st, id)}!`, 'good', 2200);
    anim(btn, 'popped');
    afterBuy();
    return true;
  }
  function startFest() {
    const st = G.state, btn = cardK('hall', null, 'fest');
    if (!can()) return false;
    if (!L.startFest(st)) { deny(btn, -1); return false; }
    world.feedback('fest');
    toast('Das Stadtfest beginnt!', 'gold', 2600);
    anim(btn, 'popped');
    wasFest = true;
    afterBuy();
    return true;
  }

  // Antippen = 1x kaufen, Gedrückthalten = wiederholt kaufen, Wischen = scrollen (kein Kauf)
  function holdDown(e, fn) {
    if (e.button > 0 || hold) return;
    hold = { fn, n: 0, id: e.pointerId, x: e.clientX, y: e.clientY, rep: false, t: setTimeout(step, 420) };
    function step() {
      if (!hold) return;
      if (!hold.fn(hold.rep)) return stopHold();
      hold.rep = true; hold.n++;
      hold.t = setTimeout(step, Math.max(45, 240 * Math.pow(0.86, hold.n)));
    }
  }
  function holdUp(e) { if (!hold || e.pointerId !== hold.id) return; const h = hold; stopHold(); if (!h.rep) h.fn(false); }
  function holdMove(e) { if (hold && e.pointerId === hold.id && !hold.rep && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12) stopHold(); }
  function stopHold() { if (!hold) return; clearTimeout(hold.t); hold = null; }
  function holdable(btn, fn) {
    btn.addEventListener('pointerdown', e => holdDown(e, fn));
    btn.addEventListener('pointerup', holdUp);
    btn.addEventListener('pointermove', holdMove);
    for (const ev of ['pointercancel', 'pointerleave']) btn.addEventListener(ev, stopHold);
    btn.addEventListener('click', e => { if (e.detail === 0) fn(false); });
  }

  // ---------- Karten ----------
  function showCard(kind, i, color, icon, title, body) {
    stopHold();
    card = { kind, i, k: {}, tab: null };
    E.card.style.setProperty('--c', color);
    E.card.dataset.kind = kind;
    E.cardIcon.innerHTML = icon;
    E.cardTitle.textContent = title;
    E.cardSub._t = undefined; E.cardSub.textContent = '';
    E.cardBody.innerHTML = body;
    for (const el of E.cardBody.querySelectorAll('[data-k]')) card.k[el.dataset.k] = el;
    const wasHidden = E.card.hidden;
    E.card.hidden = false;
    if (!wasHidden) anim(E.card, 'swap');
    E.card.scrollTop = 0;
    document.body.classList.add('card-open');
    slowT = 1;
  }
  function ensureVisible(i) {
    requestAnimationFrame(() => {
      if (card.i !== i || E.card.hidden) return;
      const r = E.card.getBoundingClientRect(), p = world.shopScreenPos(i), b = world.shopScreenPos(i, true);
      const under = q => q.y + 20 > r.top && q.x > r.left - 30 && q.x < r.right + 30;
      if (!p.visible || !b.visible || under(p) || under(b) || p.y < topB) world.focus(i, ...viewShift());
    });
  }
  // Kamera-Versatz, damit das Ziel mitten in der freien Fläche neben (breit: rechts) bzw. über der Karte (schmal) erscheint
  function viewShift() {
    if (E.card.hidden) return [0, 0];
    const r = E.card.getBoundingClientRect();
    if (vw >= 760 && r.right > 0 && r.right < vw * 0.7) return [Math.round(r.right / 2), Math.round(topB / 2)];
    if (r.top > topB + 80) return [0, Math.round((topB + r.top) / 2 - vh / 2)];
    return [0, 0];
  }
  function closeCard() {
    stopHold();
    if (card.kind === null) return;
    card = { kind: null, i: -1, k: {} };
    E.card.hidden = true;
    delete E.card.dataset.kind;
    document.body.classList.remove('card-open');
    world.select(null);
  }
  const buyBtn = (k, label, sub, extra = '') => `<button type="button" class="buy${extra ? ' ' + extra : ''}" data-k="${k}"><span class="buy-main"><span class="buy-l" data-k="${k}L">${label}</span><span class="buy-s" data-k="${k}S">${sub}</span></span><span class="buy-r"><span class="buy-p num" data-k="${k}P"></span><span class="buy-n num" data-k="${k}N"></span></span><span class="bar"><i data-k="${k}Bar"></i></span></button>`;
  const kv = (label, k) => `<div class="kv"><span>${label}</span><b data-k="${k}"></b></div>`;
  const rowHead = (name, short, k) => `<div class="track-h"><b>${esc(name)}</b><span class="track-s">${esc(short)}</span><span class="track-lv num" data-k="${k}"></span></div>`;

  function openShop(i, focus, tab) {
    const st = G.state;
    if (!(i >= 0 && i < NS)) return;
    if (!st.shops[i].built) return openLot(i, focus);
    world.select(i);
    if (tab === 'build' || tab === 'team') lastTab = tab;
    if (card.kind === 'shop' && card.i === i) { if (focus) world.focus(i, ...viewShift()); setTab(lastTab); return; }
    const S = SHOPS[i];
    showCard('shop', i, S.color, SVG.shop, S.name,
      `<div class="shead">
        <div class="happy" data-k="hap"><span class="smiley" data-k="sm"></span><div class="happy-m"><div class="happy-l"><span>Zufriedenheit</span><span class="trend" data-k="trend"></span><b class="num" data-k="hapV"></b></div><span class="bar"><i data-k="hapBar"></i></span></div></div>
        ${kv('Einnahmen', 'inc')}
      </div>
      <div class="tabbar"><div class="tabs" role="tablist" aria-label="Bereiche"><button type="button" role="tab" data-tab="build" id="tabBuild">Ausbau</button><button type="button" role="tab" data-tab="team" id="tabTeam">Team &amp; Preise</button></div>
        <div class="seg" data-k="segBox" role="group" aria-label="Kaufmenge für alle Wege"><button type="button" data-m="1">x1</button><button type="button" data-m="10">x10</button><button type="button" data-m="max">Max</button></div></div>
      <div class="pane" data-pane="build" role="tabpanel" aria-labelledby="tabBuild">
        ${TRACKS.map((T, t) => `<div class="track" data-track="${t}">${rowHead(T.name, T.short, `t${t}Lv`)}<div class="perk"><span class="perk-l" data-k="t${t}Pk"></span><span class="bar"><i data-k="t${t}PkBar"></i></span></div>${buyBtn('t' + t, '', '')}</div>`).join('')}
        <div class="prog look"><div class="prog-l" data-k="lookL"></div><span class="bar"><i data-k="lookBar"></i></span></div>
      </div>
      <div class="pane" data-pane="team" role="tabpanel" aria-labelledby="tabTeam" hidden>
        ${buyBtn('st', 'Mitarbeiter', '', 'alt')}
        <div class="note-line" data-k="neck"><span class="note-ic" data-k="neckI"></span><span class="note-m"><b data-k="neckT"></b><span data-k="neckS"></span></span></div>
        <div class="prices" role="group" aria-label="Preisstrategie">${PM.map((P, m) => `<button type="button" class="price" data-price="${m}" aria-pressed="false"><span class="price-n">${esc(P.name)}<i class="star" data-k="star${m}" hidden>${SVG.star}</i></span><span class="price-s">${esc(P.short)}</span><b class="price-v num" data-k="pi${m}"></b></button>`).join('')}</div>
        <p class="expl" data-k="pExpl"></p>
      </div>`);
    if (focus) world.focus(i, ...viewShift()); else ensureVisible(i);
    const k = card.k;
    k.tabs = [...E.cardBody.querySelectorAll('[data-tab]')];
    k.panes = [...E.cardBody.querySelectorAll('[data-pane]')];
    for (const b of k.tabs) b.addEventListener('click', () => setTab(b.dataset.tab));
    for (let t = 0; t < TRACKS.length; t++) holdable(k['t' + t], q => buyTrack(i, t, q));
    k.st.addEventListener('click', () => hire(i));
    k.seg = [...E.cardBody.querySelectorAll('.seg button')];
    for (const b of k.seg) b.addEventListener('click', () => { mode = b.dataset.m === 'max' ? 'max' : +b.dataset.m; slowT = 1; updateCard(G.state); });
    k.prices = [...E.cardBody.querySelectorAll('[data-price]')];
    for (const b of k.prices) b.addEventListener('click', () => setPrice(i, +b.dataset.price));
    setTab(lastTab);
  }
  function setTab(tab) {
    if (card.kind !== 'shop' || (tab !== 'build' && tab !== 'team')) return;
    lastTab = card.tab = tab;
    for (const b of card.k.tabs) { const on = b.dataset.tab === tab; attr(b, 'aria-selected', String(on)); attr(b, 'tabindex', on ? '0' : '-1'); }
    for (const p of card.k.panes) p.hidden = p.dataset.pane !== tab;
    card.k.segBox.hidden = tab !== 'build';
    slowT = 1;
    updateCard(G.state);
  }
  function openLot(i, focus) {
    const st = G.state;
    if (!(i >= 0 && i < NS)) return;
    if (st.shops[i].built) return openShop(i, focus);
    if (!L.shopUnlocked(st, i)) return openDistrict(SHOPS[i].district, focus);
    world.select(i);
    if (card.kind === 'lot' && card.i === i) { if (focus) world.focus(i, ...viewShift()); return; }
    const S = SHOPS[i];
    showCard('lot', i, S.color, SVG.lot, S.name + ' bauen',
      `<p>Neuer Laden – verkauft <b>${esc(S.product)}</b>. Danach baust du Qualität, Schaufenster und Ausstattung einzeln aus.</p>
      <div class="kvs three">${kv('Verkaufswert', 'value')}${kv('Bedienzeit', 'time')}${kv('Preis', 'price')}</div>
      ${buyBtn('b', 'Bauen', 'Laden eröffnen')}`);
    if (focus) world.focus(i, ...viewShift()); else ensureVisible(i);
    txt(card.k.value, usd(S.baseValue));
    txt(card.k.time, L.formatTime(S.serviceTime));
    card.k.b.addEventListener('click', () => buildShop(i));
    updateCard(st);
  }
  function openDistrict(d, focus) {
    const st = G.state;
    if (!(d >= 0 && d < DISTRICTS.length)) return;
    if (d < st.districts) return closeCard();
    world.select(null);
    if (card.kind === 'district' && card.i === d) { if (focus) world.focusDistrict(d, ...viewShift()); return; }
    const D = DISTRICTS[d], req = d === st.districts ? L.districtRequirements(st) : null;
    const tags = D.shops.map(j => `<span class="tag"><i style="background:${SHOPS[j].color}"></i>${esc(SHOPS[j].name)}</span>`).join('');
    const rows = req ? req.items.map((it, n) => `<button type="button" class="req" data-req="${n}" data-k="r${n}"><span class="req-ic">${SVG.check}</span><span class="req-m"><span class="req-t">${esc(it.text)}</span><span class="bar"><i data-k="r${n}Bar"></i></span></span><span class="req-v num" data-k="r${n}V"></span><span class="req-go">${SVG.chev}</span></button>`).join('') : '';
    showCard('district', d, '#c98f4e', req ? SVG.map : SVG.lock, D.name,
      `<p>Bringt <b>3 neue Bauplätze</b> und <b>+${L.format(D.population)} Einwohner</b> – mehr Kunden für alle Läden.</p>
      <div class="tags">${tags}</div>
      ${req ? `<div class="reqs"><div class="reqs-h" data-k="reqH"></div>${rows}</div>${buyBtn('b', 'Freischalten', 'Stadt vergrößern')}` : `<div class="lock-note">${SVG.lock}<span>Zuerst ${esc(DISTRICTS[d - 1].name)} freischalten</span></div>`}`);
    if (req) {
      card.n = req.items.length;
      for (let n = 0; n < req.items.length; n++) card.k['r' + n].addEventListener('click', () => reqGo(n));
      card.k.b.addEventListener('click', unlock);
    }
    if (focus) world.focusDistrict(d, ...viewShift());
    updateCard(st);
  }
  // offener Punkt der Stadtteil-Checkliste -> passender Laden / Rathaus (nur wenn eindeutig ableitbar)
  function reqTarget(st, n) {
    const r = L.districtRequirements(st), it = r && r.items[n];
    if (!it || it.done) return null;
    const prev = DISTRICTS[r.district - 1], np = Object.keys(DISTRICTS[r.district].req?.projects || {}).length;
    if (n === 0 && /gebaut/.test(it.text)) { const i = prev.shops.find(j => !st.shops[j].built); return i == null ? null : { k: 'lot', i }; }
    if (n === 1 && /Stufe/.test(it.text)) { let i = prev.shops[0]; for (const j of prev.shops) if (st.shops[j].level < st.shops[i].level) i = j; return { k: st.shops[i].built ? 'shop' : 'lot', i }; }
    if (n >= 3 && n < 3 + np && /Stufe/.test(it.text)) return { k: 'hall' };
    return null;
  }
  function reqGo(n) {
    if (cur) return;
    const g = reqTarget(G.state, n);
    if (!g) return;
    if (g.k === 'hall') openHall(true);
    else if (g.k === 'lot') openLot(g.i, true);
    else openShop(g.i, true, 'build');
  }
  function openHall(focus) {
    if (card.kind === 'hall') { if (focus) world.focusHall?.(...viewShift()); slowT = 1; return; }
    world.select(null);
    showCard('hall', -1, '#3d6fd6', SVG.hall, 'Rathaus',
      `<p>Projekte wirken auf <b>die ganze Stadt</b> und bleiben für immer.</p>
      ${PROJECTS.map(P => `<div class="track proj" data-project="${P.id}">${rowHead(P.name, P.short, `p_${P.id}Lv`)}${buyBtn('p_' + P.id, '', '')}</div>`).join('')}
      <div class="fest-box" data-k="festBox"><div class="fest-h">${SVG.fest}<span><b>Stadtfest</b><span>${Math.round(L.FEST_DURATION)} s lang: Kunden ×${dec(L.FEST_BOOST, 1)}, Festpreise ×${dec(L.FEST_VALUE, 1)}, niemand ärgert sich</span></span></div>${buyBtn('fest', 'Stadtfest starten', '', 'fest')}</div>`);
    for (const P of PROJECTS) card.k['p_' + P.id].addEventListener('click', () => buyProject(P.id));
    if (focus) world.focusHall?.(...viewShift());
    card.k.fest.id = 'festBtn';
    card.k.fest.addEventListener('click', () => { if (!card.k.fest.classList.contains('done')) startFest(); });
    updateCard(G.state);
  }

  function setBuy(p, o) {
    const k = card.k, b = k[p];
    if (!b) return;
    const m = G.state.money, done = !!o.done, cost = o.cost;
    const ok = !done && (o.ok ?? m >= cost);
    cls(b, 'done', done); cls(b, 'off', !done && !ok);
    attr(b, 'aria-disabled', done ? 'true' : null);
    if (o.label != null) txt(k[p + 'L'], o.label);
    if (o.sub != null) txt(k[p + 'S'], o.sub);
    txt(k[p + 'P'], done || !Number.isFinite(cost) ? '' : cost > 0 ? usd(cost, true) : 'gratis');
    const need = ok || done ? '' : o.need ?? 'noch ' + usd(cost - m, true);
    txt(k[p + 'N'], need);
    bar(k[p + 'Bar'], done ? 1 : o.frac ?? m / cost);
    attr(b, 'aria-label', [o.label ?? k[p + 'L']._t, o.sub ?? k[p + 'S']._t, k[p + 'P']._t, need].filter(Boolean).join(', '));
  }
  function previewText(p) {
    if (!p) return '';
    if (p.stat === 'value') { const [a, b] = pair(p.before, p.after); return `Wert ${a} → ${b}\u00a0$`; }
    if (p.stat === 'arrival') { if (p.after - p.before < 5e-4) return `Kunden ${r2(p.before)}/s (Höchstwert)`; const [a, b] = pair(p.before, p.after, 2); return `Kunden ${a} → ${b}/s`; }
    const [a, b] = pair(p.before, p.after, 1); return `Bedienzeit ${a} → ${b}\u00a0s`;
  }
  const PLABEL = { ads: 'Kunden', bus: 'Einwohner', school: 'Arbeitstempo' };
  const bankCap = lv => L.OFFLINE_CAP + (L.OFFLINE_CAP_MAX - L.OFFLINE_CAP) * lv / L.PROJECTS.find(p => p.id === 'bank').max;
  const bankEff = v => pct(Math.min(L.OFFLINE_EFFICIENCY_MAX, v));
  function projectText(st, P) {
    const lv = L.projectLevel(st, P.id), done = lv >= P.max, pv = L.projectPreview(st, P.id);
    if (P.id === 'bank') return done ? [`Offline ${bankEff(pv.before)} · ${hours(bankCap(lv))}`, 'voll ausgebaut']
      : [`Offline ${bankEff(pv.before)} → ${bankEff(pv.after)}`, `Grenze ${hours(bankCap(lv))} → ${hours(bankCap(lv + 1))} · Stufe ${lv + 1}`];
    if (P.id === 'park') { const a = Math.round(pv.before * 100), b = Math.round(Math.min(1, pv.after) * 100); return done ? [`Zufriedenheit ${a}\u00a0%`, 'voll ausgebaut'] : [`Zufriedenheit ${a} → ${b}\u00a0%`, `Grundwert · Stufe ${lv + 1}`]; }
    return done ? [`${PLABEL[P.id]} ${plus(pv.before)}`, 'voll ausgebaut'] : [`${PLABEL[P.id]} ${plus(pv.before)} → ${plus(pv.after)}`, `Stufe ${lv + 1}`];
  }

  function updateCard(st) {
    const k = card.k, i = card.i, m = st.money;
    if (card.kind === 'shop') {
      const s = st.shops[i], S = SHOPS[i];
      if (!s.built) return closeCard();
      txt(E.cardSub, `${S.product} · Gesamtstufe ${s.level}`);
      const h = L.happiness(st, i), tr = L.happyTrend(st, i), face = h >= 0.66 ? 0 : h >= 0.4 ? 1 : 2, dir = tr > 2e-4 ? 'up' : tr < -2e-4 ? 'down' : 'flat';
      txt(k.hapV, pct(h)); bar(k.hapBar, h);
      if (k.sm._f !== face) { k.sm._f = face; k.sm.innerHTML = smiley(face); k.hap.dataset.face = face; }
      if (k.trend._d !== dir) { k.trend._d = dir; k.trend.innerHTML = TREND[dir]; k.trend.dataset.dir = dir; }
      attr(k.hap, 'aria-label', `Zufriedenheit ${pct(h)}, ${dir === 'up' ? 'steigt' : dir === 'down' ? 'sinkt' : 'stabil'}`);
      txt(k.inc, usdRate(L.shopIncome(st, i)));
      if (card.tab === 'build') {
        for (const b of k.seg) attr(b, 'aria-pressed', String(b.dataset.m === String(mode)));
        for (let t = 0; t < TRACKS.length; t++) {
          const lv = L.trackLevel(st, i, t), np = L.nextPerk(st, i, t), n = trackN(st, i, t);
          txt(k[`t${t}Lv`], `Stufe ${lv}/${TMAX}`);
          if (np) { txt(k[`t${t}Pk`], `Bonus „${np.name}“ bei ${np.level} · ×${dec(TRACKS[t].perk, 1)}`); bar(k[`t${t}PkBar`], (lv - (np.level - PSTEP)) / PSTEP); }
          else { txt(k[`t${t}Pk`], 'Alle Boni freigeschaltet'); bar(k[`t${t}PkBar`], 1); }
          if (n <= 0) setBuy('t' + t, { done: true, label: 'Höchststufe erreicht', sub: previewText(L.trackPreview(st, i, t, 1)).replace(/ → .*/, '') });
          else setBuy('t' + t, { cost: L.trackCost(st, i, t, n), label: previewText(L.trackPreview(st, i, t, n)), sub: `+${n} ${n === 1 ? 'Stufe' : 'Stufen'}${np && lv + n >= np.level ? ' · mit Bonus!' : ''}` });
        }
        const lv = s.level, nl = nextLookLevel(lv), tier = lookTier(lv);
        if (nl) { txt(k.lookL, `Neues Aussehen bei Gesamtstufe ${nl}: ${LOOK_NAMES[tier + 1]}`); bar(k.lookBar, (lv % 10) / 10); }
        else { txt(k.lookL, `Alle Aussehen freigeschaltet: ${LOOK_NAMES[tier]}`); bar(k.lookBar, 1); }
      } else if (card.tab === 'team') {
        const max = L.maxStaff(st, i), cap = L.capacity(st, i), arr = L.arrivalRate(st, i), short = arr > cap * 1.05;
        if (s.staff >= max) setBuy('st', { done: true, label: `Volles Team (${s.staff}/${max})`, sub: `schafft ${r2(cap)} Kunden/s` });
        else setBuy('st', { cost: L.staffCost(st, i), label: `Mitarbeiter +1 (${s.staff}/${max})`, sub: `schafft ${r2(cap)} → ${r2(cap * (s.staff + 1) / s.staff)} Kunden/s` });
        const pa = short ? null : L.trackPreview(st, i, 1, 1), full = !!pa && pa.after - pa.before < 5e-4;
        txt(k.neckT, short ? 'Zu wenig Personal – Kunden warten' : full ? 'Kundenzahl am Limit – Qualität lohnt sich' : 'Mehr Kunden nötig – Schaufenster ausbauen');
        txt(k.neckS, `Kunden ${r2(arr)}/s · Team schafft ${r2(cap)}/s${short && s.staff >= max ? ' · Ausstattung ausbauen' : ''}`);
        cls(k.neck, 'warn', short);
        html(k.neckI, short ? SVG.warn : SVG.info);
        // Stern mit Hysterese: wechselt nur, wenn die neue Empfehlung > 3 % mehr bringt als die bisher markierte (anfangs: aktive) Stufe
        const adv = L.priceAdvice(st, i);
        if (adv) { const prev = starAt[i] ?? s.price; starAt[i] = adv.incomes[adv.best] > adv.incomes[prev] * 1.03 ? adv.best : prev; }
        const star = adv ? starAt[i] : -1;
        for (let p = 0; p < PM.length; p++) {
          attr(k.prices[p], 'aria-pressed', String(s.price === p));
          txt(k['pi' + p], adv ? '≈ ' + usdRate(adv.incomes[p]) : '');
          if (k['star' + p].hidden === (star === p)) k['star' + p].hidden = star !== p;
          attr(k.prices[p], 'aria-label', `${PM[p].name}: ${PM[p].short}, etwa ${adv ? usdRate(adv.incomes[p]) : ''}${star === p ? ', Tipp' : ''}${s.price === p ? ', aktiv' : ''}`);
        }
        const P = PM[s.price], w = (v, a, b) => (v > 1 ? a : v < 1 ? b : 'normal');
        txt(k.pExpl, `${P.name}: Verkaufswert ×${dec(P.value, 2)}, Kunden ×${dec(P.arrival, 2)}. Zufriedenheit steigt ${w(P.gain, 'schneller', 'langsamer')} und sinkt bei Wartezeit ${w(P.loss, 'stärker', 'schwächer')}. Preiserhöhung verärgert Kunden kurz. Stern = beste Wahl auf Dauer.`);
      }
    } else if (card.kind === 'lot') {
      if (st.shops[i].built) return openShop(i);
      if (!L.shopUnlocked(st, i)) return closeCard();
      const c = L.buildCost(st, i);
      txt(E.cardSub, 'Freier Bauplatz');
      txt(k.price, c > 0 ? usd(c, true) : 'gratis');
      setBuy('b', { cost: c, label: 'Bauen', sub: 'Laden eröffnen' });
    } else if (card.kind === 'district') {
      if (i < st.districts) return closeCard();
      if (i !== st.districts) { txt(E.cardSub, 'Gesperrt'); return; }
      const r = L.districtRequirements(st);
      if (!r || !k.b || r.items.length !== card.n) { card.kind = null; return openDistrict(i); }
      txt(E.cardSub, 'Nächster Stadtteil');
      let done = 0;
      r.items.forEach((it, n) => {
        const money = n === r.items.length - 1 && /Geld/.test(it.text), f = v => (money ? usd(v) : L.format(Math.floor(v)));
        if (it.done) done++;
        cls(k['r' + n], 'done', it.done);
        const go = !!reqTarget(st, n);
        cls(k['r' + n], 'go', go);
        attr(k['r' + n], 'aria-disabled', go ? null : 'true');
        txt(k[`r${n}V`], money ? `${L.format(Math.min(it.have, it.need))}/${usd(it.need)}` : `${f(Math.min(it.have, it.need))}/${f(it.need)}`);
        bar(k[`r${n}Bar`], it.need > 0 ? it.have / it.need : 1);
        attr(k['r' + n], 'aria-label', `${it.text}: ${k[`r${n}V`]._t}${it.done ? ', erfüllt' : ', offen'}${go ? ', antippen zum Hingehen' : ''}`);
      });
      txt(k.reqH, `${done}/${r.items.length} Bedingungen erfüllt`);
      const open = r.items.filter(x => !x.done), onlyMoney = open.length === 1 && /Geld/.test(open[0].text);
      setBuy('b', { cost: r.cost, label: 'Freischalten', sub: 'Stadt vergrößern', ok: L.canUnlockDistrict(st), need: open.length === 0 || onlyMoney ? undefined : `${open.length} ${open.length === 1 ? 'Bedingung' : 'Bedingungen'} offen`, frac: done / r.items.length });
    } else if (card.kind === 'hall') {
      txt(E.cardSub, 'Projekte für die ganze Stadt');
      for (const P of PROJECTS) {
        const lv = L.projectLevel(st, P.id), [label, sub] = projectText(st, P);
        txt(k[`p_${P.id}Lv`], `Stufe ${lv}/${P.max}`);
        setBuy('p_' + P.id, lv >= P.max ? { done: true, label, sub } : { cost: L.projectCost(st, P.id), label, sub });
      }
      const f = L.festState(st);
      cls(k.fest, 'live', f.active);
      if (f.active) setBuy('fest', { done: true, label: `Fest läuft · ${clock(f.left)}`, sub: 'Alle Läden feiern mit' });
      else if (!f.ready) setBuy('fest', { done: true, label: `Wieder in ${later(f.cooldown)}`, sub: 'Das nächste Fest wird vorbereitet' });
      else setBuy('fest', { cost: f.cost, label: 'Stadtfest starten', sub: 'kostet etwa 30 s Einnahmen' });
    }
  }
  E.cardClose.addEventListener('click', closeCard);
  for (const ev of ['pointerdown', 'wheel', 'contextmenu']) hud.addEventListener(ev, e => { if (ev === 'contextmenu') e.preventDefault(); e.stopPropagation(); }, { passive: ev !== 'contextmenu' });

  // ---------- Ziel ----------
  function trackGain(st, i, t, inc, arr, cap, val) {
    const p = L.trackPreview(st, i, t, 1);
    if (!p || !(p.before > 0)) return 0;
    if (p.stat === 'value') return inc * (p.after / p.before - 1);
    if (p.stat === 'arrival') return (Math.min(p.after, cap) - Math.min(p.before, cap)) * val;
    return (Math.min(arr, cap * p.before / p.after) - Math.min(arr, cap)) * val;
  }
  function computeGoal(st) {
    let best = null, ready = null, nBuilt = 0;
    const add = g => {
      if (!Number.isFinite(g.cost) || g.cost < 0) return;
      g.score = g.cost / g.w;
      if (st.money >= g.cost) { if (!ready || g.w > ready.w || (g.w === ready.w && g.cost > ready.cost)) ready = g; }
      else if (!best || g.score < best.score) best = g;
    };
    // Sparziel: nächster Laden bzw. Mitarbeiter bei Engpass, wenn mit den aktuellen Einnahmen in ≤ 4 min erreichbar –
    // dann schlägt er bezahlbare Kleinkäufe (sonst wird z. B. die Bäckerei nie gebaut)
    const incNow = L.incomePerSecond(st), reach = c => Number.isFinite(c) && c > st.money && c - st.money <= SAVE_SECONDS * incNow;
    let save = null, saveStaff = null;
    for (let i = 0; i < NS; i++) if (st.shops[i].built) nBuilt++;
    for (let i = 0; i < NS; i++) if (L.shopUnlocked(st, i) && !st.shops[i].built) {
      const g = { k: 'build', i, cost: L.buildCost(st, i), w: 4, text: SHOPS[i].name + ' bauen' };
      add(g);
      if (reach(g.cost)) save = { ...g, save: 'Auf ' + SHOPS[i].name + ' sparen' };
      break;
    }
    let tb = null;
    for (let i = 0; i < NS; i++) {
      const s = st.shops[i];
      if (!s.built) continue;
      const name = SHOPS[i].name, inc = L.shopIncome(st, i), arr = L.arrivalRate(st, i), cap = L.capacity(st, i), val = L.saleValue(st, i);
      for (let t = 0; t < TRACKS.length; t++) {
        const c = L.trackCost(st, i, t, 1);
        if (!Number.isFinite(c)) continue;
        const r = trackGain(st, i, t, inc, arr, cap, val) / c;
        if (r > 0 && (!tb || r > tb.r)) tb = { r, i, t, cost: c };
        const np = L.nextPerk(st, i, t), lv = s.tracks[t];
        if (np && np.level - lv <= 10) add({ k: 'perk', i, t, cost: L.trackCost(st, i, t, np.level - lv), w: 2.5, text: `${name}: ${TRACKS[t].name} auf ${np.level} – Bonus „${np.name}“` });
      }
      if (arr > cap * 1.05 && s.staff < L.maxStaff(st, i)) {
        const g = { k: 'staff', i, cost: L.staffCost(st, i), w: 3, text: `Mitarbeiter für ${name} – Kunden warten` };
        add(g);
        if (reach(g.cost) && (!saveStaff || g.cost < saveStaff.cost)) saveStaff = { ...g, save: `Auf Mitarbeiter für ${name} sparen` };
      }
    }
    save = save || saveStaff;
    if (tb) add({ k: 'track', i: tb.i, t: tb.t, cost: tb.cost, w: 1, text: `${SHOPS[tb.i].name}: ${TRACKS[tb.t].name} ausbauen` });
    const req = L.districtRequirements(st), need = req ? DISTRICTS[req.district].req?.projects || {} : {};
    let cheap = null;
    for (const P of PROJECTS) {
      const c = L.projectCost(st, P.id);
      if (!Number.isFinite(c)) continue;
      if (need[P.id] > L.projectLevel(st, P.id)) add({ k: 'project', id: P.id, cost: c, w: 3, text: `Rathaus: ${P.name} bauen` });
      else if (!cheap || c < cheap.cost) cheap = { k: 'project', id: P.id, cost: c, w: 1.2, text: `Rathaus: ${P.name} ausbauen` };
    }
    if (cheap && nBuilt >= 2) add(cheap);
    const fs = L.festState(st);
    if (fs.ready && fs.affordable && nBuilt >= 2) add({ k: 'fest', cost: fs.cost, w: 2.5, text: 'Stadtfest feiern!' });
    if (req && req.items.every(x => x.done || /Geld/.test(x.text))) add({ k: 'district', d: req.district, cost: req.cost, w: 6, text: DISTRICTS[req.district].name + ' freischalten' });
    // wichtige bezahlbare Ziele (Laden, Mitarbeiter, Stadtteil, Pflicht-Projekt) bleiben vorn, Kleinkäufe warten aufs Sparziel
    if (save && !(ready && ready.w >= 3)) return save;
    return ready || best;
  }
  function longGoal(st) {
    const r = L.districtRequirements(st);
    if (r) return { text: `${DISTRICTS[r.district].name}: ${r.items.filter(x => x.done).length}/${r.items.length} Bedingungen`, d: r.district };
    let sum = 0;
    for (const s of st.shops) sum += s.level;
    return { text: `Alle Stadtteile frei · Gesamtstufen ${L.format(sum)}/${L.format(NS * L.MAX_LEVEL)}`, d: -1 };
  }
  function updateGoal(st) {
    if (!goal || goalT > 0.5) { goalT = 0; goal = computeGoal(st); goal && (goal.long = longGoal(st)); }
    const lg = goal ? goal.long : longGoal(st);
    txt(E.goalSub, lg.text);
    if (!goal) { txt(E.goalText, 'Alles erreicht – großartig!'); bar(E.goalBar, 1); cls(E.goal, 'ready', false); return; }
    const ok = st.money >= goal.cost, nb = s => s.replace(' $', '\u00a0$');
    let label = `${goal.text} · ${nb(usd(goal.cost, true))}`;
    if (goal.save && !ok) {
      const rest = goal.cost - st.money, inc = L.incomePerSecond(st), sec = inc > 0 ? rest / inc : Infinity;
      label = `${goal.save} · noch ${nb(usd(rest, true))}${Number.isFinite(sec) ? ' · ca.\u00a0' + later(Math.max(1, sec)).replace(' ', '\u00a0') : ''}`;
    }
    const prev = E.goalText._t;
    txt(E.goalText, label);
    if (prev !== label) requestAnimationFrame(measure);
    bar(E.goalBar, goal.cost > 0 ? st.money / goal.cost : 1);
    cls(E.goal, 'ready', ok);
    attr(E.goal, 'aria-label', `Nächstes Ziel: ${label}${ok ? ', jetzt bezahlbar' : ''}. ${lg.text}`);
    E.goal.dataset.kind = goal.k;
  }
  E.goal.addEventListener('click', () => {
    const g = goal;
    if (cur) return;
    if (!g) { const r = L.districtRequirements(G.state); if (r) openDistrict(r.district, true); return; }
    if (g.k === 'district') openDistrict(g.d, true);
    else if (g.k === 'project' || g.k === 'fest') openHall(true);
    else if (g.k === 'build') openLot(g.i, true);
    else if (g.k === 'staff') openShop(g.i, true, 'team');
    else {
      if (g.k === 'track') mode = 1;
      openShop(g.i, true, 'build');
      const row = E.cardBody.querySelector(`[data-track="${g.t}"]`);
      if (row) { row.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); anim(row, 'flash'); }
      slowT = 1;
    }
  });
  E.hallBtn.addEventListener('click', () => { if (cur) return; card.kind === 'hall' ? closeCard() : openHall(true); });
  E.festBadge.addEventListener('click', () => { if (!cur) openHall(true); });
  let homeIdx = 0, homeT = -1e9;
  E.homeBtn.addEventListener('click', () => {
    const st = G.state, now = performance.now();
    homeIdx = now - homeT < 4000 ? (homeIdx + 1) % st.districts : 0;
    homeT = now;
    world.focusDistrict(homeIdx);
    if (st.districts > 1) toast(DISTRICTS[homeIdx].name, '', 1200);
  });
  E.menuBtn.addEventListener('click', () => G.openMenu());

  // ---------- Pfeil-Chips + Starthinweis ----------
  const mkChip = (label, icon, data, onClick) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'arrow'; b.hidden = true;
    Object.assign(b.dataset, data);
    b.setAttribute('aria-label', label);
    b.innerHTML = '<span>' + icon + '</span>';
    b.addEventListener('click', () => { if (!cur) onClick(); });
    E.arrows.append(b);
    return { b, on: false, t: 0, tf: '' };
  };
  const arrows = SHOPS.map((S, i) => mkChip(S.name + ': Ausbau bezahlbar', SVG.up, { shop: i }, () => openShop(i)));
  const hintEl = document.createElement('div');
  hintEl.className = 'hint'; hintEl.hidden = true; hintEl.innerHTML = '<span>Tippe auf deinen Stand!</span>';
  E.arrows.append(hintEl);
  let vw = innerWidth, vh = innerHeight, topB = 60;
  const measure = () => { vw = innerWidth; vh = innerHeight; topB = E.top.getBoundingClientRect().bottom; const tb = Math.round(topB) + 'px'; if (tb !== measure.tb) { measure.tb = tb; E.under.style.top = Math.round(topB + 8) + 'px'; document.documentElement.style.setProperty('--topb', tb); } };
  addEventListener('resize', () => { measure(); slowT = 1; });
  const shopAfford = (st, i) => { for (let t = 0; t < TRACKS.length; t++) if (L.trackCost(st, i, t, 1) <= st.money) return true; return false; };
  // Projekte sofort, das Stadtfest erst ab 2 Läden (wie beim Ziel-Chip)
  function hallAfford(st) {
    for (const P of PROJECTS) if (L.projectCost(st, P.id) <= st.money) return true;
    const f = L.festState(st);
    return f.ready && f.affordable && st.shops.filter(s => s.built).length >= 2;
  }
  function placeChip(a, cond, getPos, dt) {
    let want = false, p = null;
    if (cond) {
      a.t += dt;
      if (a.on || a.t > 0.3) {
        p = getPos();
        const m = a.on ? 0 : 18;
        // p.side: Chip links neben dem Stufen-Schild (≈ 84×26 px, über dem Schild steigen die Geld-Texte auf), sonst darüber
        if (p && p.side) p = { ...p, x: p.x - 78, y: p.y + 35 };
        want = !!p && p.visible && p.x > m && p.x < vw - m && p.y > topB + 30 + m && p.y < vh - m;
      }
    } else a.t = 0;
    if (want) {
      const tf = `translate3d(${Math.round(p.x - 24)}px,${Math.round(p.y - 46)}px,0)`;
      if (tf !== a.tf) { a.tf = tf; a.b.style.transform = tf; }
    }
    if (want !== a.on) { a.on = want; a.b.hidden = !want; if (want) anim(a.b, 'pop'); }
  }
  let hallOk = false;
  function updateArrows(st, dt) {
    const blocked = !!cur;
    for (let i = 0; i < NS; i++) {
      const s = st.shops[i];
      placeChip(arrows[i], !blocked && s.built && !(card.kind === 'shop' && card.i === i) && !(hint && hint.i === i) && shopAfford(st, i), () => ({ ...world.shopScreenPos(i), side: true }), dt);
    }
    if (hint) {
      const i = hint.i, p = blocked || card.kind ? null : world.shopScreenPos(i);
      const on = !!p && p.visible && p.y > topB + 50;
      if (on) {
        const hw = hint.w || (hint.w = hintEl.hidden ? 0 : hintEl.offsetWidth) || 200, x = Math.max(8, Math.min(vw - hw - 8, p.x - hw / 2));
        const tf = `translate3d(${Math.round(x)}px,${Math.round(p.y - 12)}px,0) translateY(-100%)`;
        if (tf !== hint.tf) { hint.tf = tf; hintEl.style.transform = tf; hintEl.style.setProperty('--ax', Math.round(p.x - x) + 'px'); }
      }
      if (hintEl.hidden === on) hintEl.hidden = !on;
    }
  }

  // ---------- Schleife ----------
  function frame(dt) {
    const st = G.state;
    const target = st.money;
    if (shown === null || reduced || !Number.isFinite(shown) || Math.abs(target - shown) <= Math.max(0.5, target * 1e-4)) shown = target;
    else shown += (target - shown) * (1 - Math.exp(-dt * (target < shown ? 16 : 7)));
    txt(E.money, (shown < 100 ? (Math.floor(shown * 10 + 1e-6) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '') : L.format(shown)) + ' $');
    updateArrows(st, dt);
    slowT += dt; goalT += dt;
    if (slowT >= 0.1) { slowT = 0; slow(st); }
  }
  function slow(st) {
    txt(E.income, '+' + usdRate(L.incomePerSecond(st)));
    txt(E.cust, rate(L.customersPerSecond(st)));
    txt(E.pop, L.format(Math.floor(L.population(st))));
    hallOk = hallAfford(st);
    cls(E.hallBtn, 'afford', hallOk);
    E.hallDot.hidden = !hallOk;
    attr(E.hallBtn, 'aria-label', 'Rathaus: Projekte und Stadtfest' + (hallOk ? ' – etwas bezahlbar' : ''));
    const f = L.festState(st);
    if (f.active) txt(E.festTime, clock(f.left));
    if (E.festBadge.hidden === f.active) { E.festBadge.hidden = !f.active; document.body.classList.toggle('fest-on', f.active); }
    if (wasFest && !f.active) toast('Das Stadtfest ist vorbei', '', 3000);
    wasFest = f.active;
    updateGoal(st);
    if (card.kind) updateCard(st);
  }
  function onShopTap(i) {
    if (hint) { hint = null; hintEl.hidden = true; }
    openShop(i);
  }
  function reset() {
    clearDialogs(); closeCard(); shown = null; goal = null; goalT = 9; slowT = 1; wasFest = null; starAt = [];
    for (const a of arrows) { a.on = false; a.t = 0; a.b.hidden = true; }
  }
  measure();
  requestAnimationFrame(measure);

  return {
    frame, toast, dialog, closeDialog, clearDialogs, closeCard, openShop, openLot, openDistrict, openHall, onShopTap, reset, setTab,
    showHint(i = 0) { hint = { i, tf: '' }; },
    get modalOpen() { return !!cur; },
    get card() { return { kind: card.kind, i: card.i, tab: card.tab || null }; },
    get goal() { return goal && { ...goal }; },
    get mode() { return mode; },
    setMode(m) { mode = m === 'max' ? 'max' : m === 10 ? 10 : 1; slowT = 1; },
    buyTrack: (i, t) => buyTrack(i, t), hire, setPrice, buildShop, unlock, buyProject, startFest,
    refresh() { slowT = 1; goalT = 9; frame(0); }
  };
}
