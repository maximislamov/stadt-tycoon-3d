const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const txt = (el, v) => { if (el && el._t !== v) { el._t = v; el.textContent = v; } };
const cls = (el, c, on) => { on = !!on; if (el && el.classList.contains(c) !== on) el.classList.toggle(c, on); };
const attr = (el, a, v) => { const k = '_a_' + a; if (el && el[k] !== v) { el[k] = v; v == null ? el.removeAttribute(a) : el.setAttribute(a, v); } };
const bar = (el, p) => { const v = Math.round(Math.max(0, Math.min(1, p || 0)) * 200) / 200; if (el && el._p !== v) { el._p = v; el.style.transform = `scaleX(${v})`; } };
const anim = (el, c) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); clearTimeout(el['_' + c]); el['_' + c] = setTimeout(() => el.classList.remove(c), 500); };

const SVG = {
  shop: '<svg viewBox="0 0 24 24"><path d="M4 9.5 5.5 4h13L20 9.5a2.7 2.7 0 0 1-5.3.6 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 9.5zM5.5 12.5V20h13v-7.5M10 20v-4.5h4V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  lot: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z M9 4v13.5M15 6.5V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  ads: '<svg viewBox="0 0 24 24"><path d="M3.5 10v4a1.5 1.5 0 0 0 1.5 1.5h2l1.3 4.3a1 1 0 0 0 1 .7h1.2a.8.8 0 0 0 .8-1l-1.1-4h.3l7 3.5V5L10.5 8.5H5A1.5 1.5 0 0 0 3.5 10z" fill="currentColor"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V6M6 11.5 12 5.5l6 6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

export function createHud(G) {
  const { L, world } = G;
  const { lookTier, nextLookLevel, LOOK_NAMES, LOOK_STEP } = G.look;
  const SHOPS = L.SHOPS, DISTRICTS = L.DISTRICTS, NS = SHOPS.length;
  const MAXLV = L.MAX_LEVEL || 5000;
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const usd = (n, up) => L.format(n, up) + ' $';
  const mult = v => '×' + (Math.round(v * 100) / 100).toFixed(2).replace('.', ',').replace(/,?0+$/, '');
  const usdRate = v => (v > 0 && v < 10 ? (Math.floor(v * 10) / 10).toFixed(1).replace('.', ',').replace(',0', '') : L.format(v)) + ' $/s';
  const rate = v => (v < 10 ? (Math.round(v * 10) / 10).toFixed(1).replace('.', ',') : L.format(v)) + '/s';
  const E = { money: $('money'), income: $('income'), cust: $('cust'), pop: $('pop'), goal: $('goal'), goalText: $('goalText'), goalBar: $('goalBar'), toasts: $('toasts'), card: $('card'), cardIcon: $('cardIcon'), cardTitle: $('cardTitle'), cardSub: $('cardSub'), cardBody: $('cardBody'), cardClose: $('cardClose'), adsBtn: $('adsBtn'), adsLvl: $('adsLvl'), homeBtn: $('homeBtn'), menuBtn: $('menuBtn'), arrows: $('arrows'), top: $('top'), modal: $('modal'), modalTitle: $('modalTitle'), modalBody: $('modalBody'), modalBtns: $('modalBtns') };
  const hud = $('hud');
  hud.hidden = false;
  let shown = null, slowT = 1, mode = 1, card = { kind: null, i: -1, k: {} }, goal = null, hint = null, hold = null;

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
  function deny(el, i) { anim(el, 'shake'); if (i >= 0) world.feedback('deny', i); }
  function upgradeN(st, i) {
    const lv = st.shops[i].level, room = MAXLV - lv;
    if (room <= 0) return 0;
    if (mode === 'max') return Math.max(1, Math.min(room, L.maxUpgrades(st, i)));
    return Math.min(mode, room);
  }
  function buyUpgrade(i, quiet) {
    const st = G.state, btn = card.k.up;
    if (!can()) return false;
    const n = upgradeN(st, i), before = st.shops[i].level;
    const r = n > 0 ? L.upgrade(st, i, n) : null;
    if (!r) { if (!quiet) deny(btn, i); return false; }
    world.feedback(r.speedup ? 'speedup' : 'upgrade', i);
    const t0 = lookTier(before), t1 = lookTier(st.shops[i].level);
    if (t1 > t0) toast('Neues Aussehen: ' + LOOK_NAMES[t1] + '!', 'gold');
    else if (r.speedup) toast(SHOPS[i].name + ' arbeitet jetzt schneller!', 'good');
    anim(btn, 'popped');
    afterBuy();
    return true;
  }
  function hire(i) {
    const st = G.state, btn = card.k.st;
    if (!can()) return;
    if (!L.hireStaff(st, i)) { if (st.shops[i].staff < L.maxStaff(st, i)) deny(btn, i); return; }
    world.feedback('staff', i);
    toast('Neue Mitarbeiterin bei ' + SHOPS[i].name + '!', 'good', 1800);
    anim(btn, 'popped');
    afterBuy();
  }
  function buildShop(i) {
    const st = G.state;
    if (!can()) return;
    if (!L.build(st, i)) return deny(card.k.b, i);
    world.sync(st);
    world.feedback('build', i);
    toast(SHOPS[i].name + ' eröffnet!', 'good');
    afterBuy();
    openShop(i);
  }
  function unlock(d) {
    const st = G.state;
    if (!can()) return;
    if (d !== st.districts || !L.unlockDistrict(st)) { anim(card.k.b, 'shake'); world.feedback('deny', d, 'district'); return; }
    world.sync(st);
    world.feedback('district', d);
    world.focusDistrict(d);
    toast(DISTRICTS[d].name + ' freigeschaltet!', 'gold');
    closeCard();
    afterBuy();
  }
  function buyAds() {
    const st = G.state;
    if (!can()) return;
    if (!L.buyAds(st)) { if (st.ads < (L.MAX_ADS || 50)) deny(card.k.b, -1); return; }
    world.feedback('ads');
    toast('Werbung läuft: ' + mult(L.adsMultiplier(st)) + ' Kunden', 'good', 1800);
    anim(card.k.b, 'popped');
    afterBuy();
  }
  function afterBuy() { goal = null; slowT = 1; G.changed?.(); }

  // Gedrückthalten = wiederholt kaufen
  function startHold(e, i) {
    if (e.button > 0 || hold) return;
    e.preventDefault();
    const btn = e.currentTarget;
    try { btn.setPointerCapture(e.pointerId); } catch { }
    if (!buyUpgrade(i)) return;
    hold = { i, n: 0, id: e.pointerId, btn, t: setTimeout(step, 450) };
    function step() {
      if (!hold) return;
      if (!buyUpgrade(hold.i, true)) return stopHold();
      hold.n++;
      hold.t = setTimeout(step, Math.max(45, 240 * Math.pow(0.86, hold.n)));
    }
  }
  function stopHold() { if (!hold) return; clearTimeout(hold.t); try { hold.btn.releasePointerCapture(hold.id); } catch { } hold = null; }

  // ---------- Karten ----------
  function showCard(kind, i, color, icon, title, html) {
    stopHold();
    card = { kind, i, k: {} };
    E.card.style.setProperty('--c', color);
    E.cardIcon.innerHTML = icon;
    E.cardTitle.textContent = title;
    E.cardSub._t = undefined; E.cardSub.textContent = '';
    E.cardBody.innerHTML = html;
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
      const r = E.card.getBoundingClientRect(), p = world.shopScreenPos(i);
      if (!p.visible || (p.y + 30 > r.top && p.x > r.left - 30 && p.x < r.right + 30) || p.y < topB) world.focus(i);
    });
  }
  function closeCard() {
    stopHold();
    if (card.kind === null) return;
    card = { kind: null, i: -1, k: {} };
    E.card.hidden = true;
    document.body.classList.remove('card-open');
    world.select(null);
  }
  const buyBtn = (k, label, sub, alt) => `<button type="button" class="buy${alt ? ' alt' : ''}" data-k="${k}"><span class="buy-main"><span class="buy-l" data-k="${k}L">${label}</span><span class="buy-s" data-k="${k}S">${sub}</span></span><span class="buy-r"><span class="buy-p num" data-k="${k}P"></span><span class="buy-n num" data-k="${k}N"></span></span><span class="bar"><i data-k="${k}Bar"></i></span></button>`;
  const kv = (label, k) => `<div class="kv"><span>${label}</span><b data-k="${k}"></b></div>`;

  function openShop(i, focus) {
    const st = G.state;
    if (!(i >= 0 && i < NS)) return;
    if (st.shops[i].level <= 0) return openLot(i, focus);
    world.select(i);
    if (focus) world.focus(i);
    if (card.kind === 'shop' && card.i === i) { slowT = 1; return; }
    const S = SHOPS[i];
    showCard('shop', i, S.color, SVG.shop, S.name,
      `<div class="kvs">${kv('Verkaufswert', 'value')}${kv('Bedienzeit', 'time')}${kv('Schlange', 'queue')}${kv('Einnahmen', 'inc')}</div>
      <div class="seg" role="group" aria-label="Kaufmenge"><button type="button" data-m="1">x1</button><button type="button" data-m="10">x10</button><button type="button" data-m="max">Max</button></div>
      ${buyBtn('up', 'Verbessern', '')}
      ${buyBtn('st', 'Mitarbeiter einstellen', 'mehr Kunden, schneller bedient', true)}
      <div class="prog look"><div class="prog-l" data-k="lookL"></div><span class="bar"><i data-k="lookBar"></i></span></div>
      <div class="prog ms"><div class="prog-l" data-k="msL"></div><span class="bar"><i data-k="msBar"></i></span></div>`);
    if (!focus) ensureVisible(i);
    const k = card.k;
    k.up.addEventListener('pointerdown', e => startHold(e, i));
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) k.up.addEventListener(ev, stopHold);
    k.up.addEventListener('click', e => { if (e.detail === 0) buyUpgrade(i); });
    k.st.addEventListener('click', () => hire(i));
    k.seg = [...E.cardBody.querySelectorAll('.seg button')];
    for (const b of k.seg) b.addEventListener('click', () => { mode = b.dataset.m === 'max' ? 'max' : +b.dataset.m; slowT = 1; updateCard(G.state); });
    updateCard(st);
  }
  function openLot(i, focus) {
    const st = G.state;
    if (!(i >= 0 && i < NS)) return;
    if (st.shops[i].level > 0) return openShop(i, focus);
    if (!L.shopUnlocked(st, i)) return openDistrict(SHOPS[i].district, focus);
    world.select(i);
    if (focus) world.focus(i);
    if (card.kind === 'lot' && card.i === i) return;
    const S = SHOPS[i];
    showCard('lot', i, S.color, SVG.lot, S.name + ' bauen',
      `<p>Neuer Laden – verkauft <b>${esc(S.product)}</b>.</p>
      <div class="kvs three">${kv('Verkaufswert', 'value')}${kv('Bedienzeit', 'time')}${kv('Preis', 'price')}</div>
      ${buyBtn('b', 'Bauen', 'Laden eröffnen')}`);
    if (!focus) ensureVisible(i);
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
    if (focus) world.focusDistrict(d);
    if (card.kind === 'district' && card.i === d) return;
    const D = DISTRICTS[d], next = d === st.districts;
    const tags = D.shops.map(j => `<span class="tag"><i style="background:${SHOPS[j].color}"></i>${esc(SHOPS[j].name)}</span>`).join('');
    showCard('district', d, '#c98f4e', next ? SVG.map : SVG.lock, D.name,
      `<p>Bringt <b>3 neue Bauplätze</b> und <b>+${L.format(D.population)} Einwohner</b> – mehr Kunden für alle Läden.</p>
      <div class="tags">${tags}</div>
      ${next ? buyBtn('b', 'Freischalten', 'Stadt vergrößern') : `<div class="lock-note">${SVG.lock}<span>Zuerst ${esc(DISTRICTS[d - 1].name)} freischalten</span></div>`}`);
    card.k.b?.addEventListener('click', () => unlock(d));
    updateCard(st);
  }
  function openAds() {
    if (card.kind === 'ads') return closeCard();
    world.select(null);
    showCard('ads', -1, '#ff7a3d', SVG.ads, 'Werbung',
      `<p>Werbung lockt <b>mehr Kunden in alle Läden</b>.</p>
      <div class="kvs three">${kv('Stufe', 'lvl')}${kv('Wirkung', 'now')}${kv('Danach', 'next')}</div>
      ${buyBtn('b', 'Werbung schalten', '')}`);
    card.k.b.addEventListener('click', buyAds);
    updateCard(G.state);
  }

  function setBuy(prefix, cost, money, label, sub, done) {
    const k = card.k, b = k[prefix];
    if (!b) return;
    const ok = !done && money >= cost;
    cls(b, 'done', done); cls(b, 'off', !done && !ok);
    attr(b, 'aria-disabled', done ? 'true' : null);
    if (label != null) txt(k[prefix + 'L'], label);
    if (sub != null) txt(k[prefix + 'S'], sub);
    txt(k[prefix + 'P'], done ? '' : usd(cost, true));
    txt(k[prefix + 'N'], ok || done ? '' : 'noch ' + usd(cost - money, true));
    bar(k[prefix + 'Bar'], done ? 1 : money / cost);
    attr(b, 'aria-label', done ? label : `${label}, ${usd(cost, true)}${ok ? '' : ', noch ' + usd(cost - money, true)}`);
  }
  function prevMilestone(lv) {
    let p = 0;
    for (const t of [10, 25, 50, 100]) if (lv >= t) p = t;
    if (lv >= 200) p = Math.floor(lv / 100) * 100;
    return p;
  }
  function updateCard(st) {
    const k = card.k, i = card.i, m = st.money;
    if (card.kind === 'shop') {
      const s = st.shops[i], lv = s.level, S = SHOPS[i];
      txt(E.cardSub, `${S.product} · Stufe ${L.format(lv)}`);
      txt(k.value, usd(L.saleValue(st, i)));
      txt(k.time, L.formatTime(L.serviceTime(st, i)));
      txt(k.queue, `${s.queue}/${L.maxQueue(st, i)}`);
      txt(k.inc, usdRate(L.shopIncome(st, i)));
      for (const b of k.seg || []) attr(b, 'aria-pressed', String(b.dataset.m === String(mode)));
      const n = upgradeN(st, i);
      if (n <= 0) setBuy('up', Infinity, m, 'Höchststufe erreicht', '', true);
      else {
        const tmp = { shops: [] };
        tmp.shops[i] = { level: lv + n, staff: s.staff };
        const v0 = L.saleValue(st, i), v1 = L.saleValue(tmp, i), fast = L.milestoneCount(lv + n) > L.milestoneCount(lv);
        setBuy('up', L.upgradeCost(st, i, n), m, `Verbessern +${L.format(n)}`, `${fast ? 'Schneller! · ' : ''}Wert ${L.format(v0)} → ${L.format(v1)}`);
      }
      const max = L.maxStaff(st, i);
      if (s.staff >= max) setBuy('st', Infinity, m, `Volles Team (${s.staff}/${max})`, 'alle Mitarbeiter eingestellt', true);
      else setBuy('st', L.staffCost(st, i), m, `Mitarbeiter +1 (${s.staff}/${max})`, 'mehr Kunden, schneller bedient');
      const nl = nextLookLevel(lv), tier = lookTier(lv);
      if (nl) { txt(k.lookL, `Neues Aussehen bei Stufe ${nl}: ${LOOK_NAMES[tier + 1]}`); bar(k.lookBar, (lv - tier * LOOK_STEP) / (nl - tier * LOOK_STEP)); }
      else { txt(k.lookL, `Alle Aussehen freigeschaltet: ${LOOK_NAMES[tier]}`); bar(k.lookBar, 1); }
      const nm = L.nextMilestone(lv), pm = prevMilestone(lv);
      txt(k.msL, `Tempo-Bonus bei Stufe ${nm}: 2× Wert, 1,6× schneller`);
      bar(k.msBar, (lv - pm) / Math.max(1, nm - pm));
    } else if (card.kind === 'lot') {
      if (st.shops[i].level > 0) return openShop(i);
      if (!L.shopUnlocked(st, i)) return closeCard();
      const c = L.buildCost(st, i);
      txt(E.cardSub, 'Freier Bauplatz');
      txt(k.price, c > 0 ? usd(c, true) : 'gratis');
      setBuy('b', c, m, 'Bauen', 'Laden eröffnen');
    } else if (card.kind === 'district') {
      if (i < st.districts) return closeCard();
      const next = i === st.districts;
      txt(E.cardSub, next ? 'Neuer Stadtteil' : 'Gesperrt');
      if (next && k.b) setBuy('b', L.districtCost(st), m, 'Freischalten', 'Stadt vergrößern');
      else if (next && !k.b) { const d = i; card.kind = null; openDistrict(d); }
    } else if (card.kind === 'ads') {
      const c = L.adCost(st), done = !Number.isFinite(c);
      txt(E.cardSub, 'für alle Läden');
      txt(k.lvl, String(st.ads));
      txt(k.now, mult(L.adsMultiplier(st)));
      txt(k.next, done ? '–' : mult(L.adsMultiplier({ ...st, ads: st.ads + 1 })));
      setBuy('b', c, m, done ? 'Maximum erreicht' : 'Werbung schalten', done ? '' : 'mehr Kunden überall', done);
    }
  }
  E.cardClose.addEventListener('click', closeCard);
  for (const ev of ['pointerdown', 'wheel', 'contextmenu']) hud.addEventListener(ev, e => { if (ev === 'contextmenu') e.preventDefault(); e.stopPropagation(); }, { passive: ev !== 'contextmenu' });

  // ---------- Ziel ----------
  function computeGoal(st) {
    let best = null, ready = null;
    const add = g => {
      if (!Number.isFinite(g.cost) || g.cost < 0) return;
      g.score = g.cost / g.w;
      if (st.money >= g.cost) { if (!ready || g.w > ready.w || (g.w === ready.w && g.cost > ready.cost)) ready = g; }
      else if (!best || g.score < best.score) best = g;
    };
    let built = 0, open = 0;
    for (let i = 0; i < NS; i++) if (st.shops[i].level > 0) built++;
    for (let i = 0; i < NS; i++) if (L.shopUnlocked(st, i) && st.shops[i].level === 0) { open++; add({ k: 'build', i, cost: L.buildCost(st, i), w: 4, text: SHOPS[i].name + ' bauen' }); break; }
    if (st.districts < DISTRICTS.length) add({ k: 'district', d: st.districts, cost: L.districtCost(st), w: open ? 2 : 6, text: DISTRICTS[st.districts].name + ' freischalten' });
    for (let i = 0; i < NS; i++) {
      const s = st.shops[i], lv = s.level;
      if (lv <= 0 || lv >= MAXLV) continue;
      const nl = nextLookLevel(lv) ?? Infinity, nm = L.nextMilestone(lv), n5 = lv < 5 ? lv + 1 : lv < 50 ? (Math.floor(lv / 5) + 1) * 5 : Infinity;
      const t = Math.min(nl, nm, n5, MAXLV), name = SHOPS[i].name;
      const g = t === nm ? { w: 2, text: `${name} auf Stufe ${t} – schneller` } : t === nl ? { w: 1.6, text: `${name} auf Stufe ${t} – neues Aussehen` } : t === lv + 1 ? { w: 1, text: `${name} verbessern` } : { w: 1, text: `${name} auf Stufe ${t}` };
      add({ ...g, k: 'up', i, cost: L.upgradeCost(st, i, t - lv) });
      if (s.staff < L.maxStaff(st, i)) add({ k: 'staff', i, cost: L.staffCost(st, i), w: 0.9, text: `Mitarbeiter für ${name}` });
    }
    add({ k: 'ads', cost: L.adCost(st), w: 0.4 + 0.25 * built, text: 'Werbung schalten' });
    return ready || best;
  }
  function updateGoal(st) {
    goal = computeGoal(st);
    if (!goal) { txt(E.goalText, 'Alles erreicht – großartig!'); bar(E.goalBar, 1); cls(E.goal, 'ready', false); return; }
    const ok = st.money >= goal.cost;
    const label = `${goal.text} · ${usd(goal.cost, true)}`;
    const prev = E.goalText._t;
    txt(E.goalText, label);
    if (prev !== label) requestAnimationFrame(measure);
    bar(E.goalBar, goal.cost > 0 ? st.money / goal.cost : 1);
    cls(E.goal, 'ready', ok);
    attr(E.goal, 'aria-label', 'Nächstes Ziel: ' + label + (ok ? ', jetzt bezahlbar' : ''));
  }
  E.goal.addEventListener('click', () => {
    const g = goal;
    if (!g || cur) return;
    if (g.k === 'district') openDistrict(g.d, true);
    else if (g.k === 'ads') { if (card.kind !== 'ads') openAds(); }
    else if (g.k === 'build') openLot(g.i, true);
    else { if (g.k === 'up') mode = 1; card.kind === 'shop' && card.i === g.i ? (world.focus(g.i), slowT = 1) : openShop(g.i, true); }
  });
  E.adsBtn.addEventListener('click', openAds);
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
  const arrows = SHOPS.map((S, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'arrow'; b.hidden = true; b.dataset.shop = i;
    b.setAttribute('aria-label', S.name + ': Verbesserung bezahlbar');
    b.innerHTML = '<span>' + SVG.up + '</span>';
    b.addEventListener('click', () => { if (!cur) openShop(i); });
    E.arrows.append(b);
    return { b, on: false, t: 0, tf: '' };
  });
  const hintEl = document.createElement('div');
  hintEl.className = 'hint'; hintEl.hidden = true; hintEl.innerHTML = '<span>Tippe auf deinen Stand!</span>';
  E.arrows.append(hintEl);
  let vw = innerWidth, vh = innerHeight, topB = 60;
  const measure = () => { vw = innerWidth; vh = innerHeight; topB = E.top.getBoundingClientRect().bottom; E.toasts.style.top = Math.round(topB + 8) + 'px'; };
  addEventListener('resize', () => { measure(); slowT = 1; });
  function updateArrows(st, dt) {
    const blocked = !!cur;
    for (let i = 0; i < NS; i++) {
      const a = arrows[i], s = st.shops[i];
      let want = false, p = null;
      if (!blocked && s.level > 0 && !(card.kind === 'shop' && card.i === i) && !(hint && hint.i === i) && st.money >= L.upgradeCost(st, i, 1)) {
        a.t += dt;
        if (a.on || a.t > 0.3) {
          p = world.shopScreenPos(i);
          const m = a.on ? 0 : 18;
          want = p.visible && p.x > m && p.x < vw - m && p.y > topB + 30 + m && p.y < vh - m;
        }
      } else a.t = 0;
      if (want) {
        const tf = `translate3d(${Math.round(p.x - 24)}px,${Math.round(p.y - 46)}px,0)`;
        if (tf !== a.tf) { a.tf = tf; a.b.style.transform = tf; }
      }
      if (want !== a.on) { a.on = want; a.b.hidden = !want; if (want) anim(a.b, 'pop'); }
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
    slowT += dt;
    if (slowT >= 0.1) { slowT = 0; slow(st); }
  }
  function slow(st) {
    txt(E.income, '+' + usdRate(L.incomePerSecond(st)));
    txt(E.cust, rate(L.customersPerSecond(st)));
    txt(E.pop, L.format(Math.floor(L.population(st))));
    txt(E.adsLvl, String(st.ads));
    cls(E.adsBtn, 'afford', st.money >= L.adCost(st));
    attr(E.adsBtn, 'aria-label', `Werbung, Stufe ${st.ads}`);
    updateGoal(st);
    if (card.kind) updateCard(st);
  }
  function onShopTap(i) {
    if (hint) { hint = null; hintEl.hidden = true; }
    openShop(i);
  }
  function reset() {
    clearDialogs(); closeCard(); shown = null; goal = null; slowT = 1;
    for (const a of arrows) { a.on = false; a.t = 0; a.b.hidden = true; }
  }
  measure();
  requestAnimationFrame(measure);

  return {
    frame, toast, dialog, closeDialog, clearDialogs, closeCard, openShop, openLot, openDistrict, openAds, onShopTap, reset,
    showHint(i = 0) { hint = { i, tf: '' }; },
    get modalOpen() { return !!cur; },
    get card() { return { kind: card.kind, i: card.i }; },
    get goal() { return goal && { ...goal }; },
    get mode() { return mode; },
    setMode(m) { mode = m === 'max' ? 'max' : m === 10 ? 10 : 1; slowT = 1; },
    buyUpgrade: i => buyUpgrade(i), hire, buildShop, unlock, buyAds,
    refresh() { slowT = 1; frame(0); }
  };
}
