const SAVE_KEY = 'stadtTycoon3dSave_v1', TKEY = 'ui', TSAVE = 'stadtTycoon3dTest_' + TKEY;
const stage = document.getElementById('stage'), log = document.getElementById('log');
const out = [];
let passed = 0, failed = 0;
const ok = (cond, name) => { if (cond) { passed++; out.push('PASS ' + name); } else { failed++; out.push('FAIL ' + name); } log.textContent = out.join('\n'); };
const info = s => { out.push('INFO ' + s); log.textContent = out.join('\n'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 8000, step = 40) {
  const t = performance.now();
  for (;;) {
    let v = null; try { v = fn(); } catch { v = null; }
    if (v) return v;
    if (performance.now() - t > ms) return null;
    await sleep(step);
  }
}

const frames = [], errors = [], external = [];
async function open(src, w = 600, h = 800) {
  const f = document.createElement('iframe');
  f.style.width = w + 'px'; f.style.height = h + 'px';
  f.src = src;
  stage.append(f);
  await new Promise(r => f.addEventListener('load', r, { once: true }));
  const win = f.contentWindow, doc = f.contentDocument;
  const errs = [];
  win.addEventListener('error', e => errs.push(e.message || String(e)));
  win.addEventListener('unhandledrejection', e => errs.push(String(e.reason)));
  const ce = win.console.error.bind(win.console);
  win.console.error = (...a) => { errs.push(a.map(String).join(' ')); ce(...a); };
  const g = await until(() => win.__game, 10000);
  const F = { f, win, doc, g, errs, src, $: id => doc.getElementById(id), q: s => doc.querySelector(s), qa: s => [...doc.querySelectorAll(s)] };
  frames.push(F);
  return F;
}
function close(F) {
  if (!F || !F.f.isConnected) return;
  try {
    for (const e of F.win.performance.getEntriesByType('resource')) if (new URL(e.name).origin !== location.origin) external.push(e.name);
  } catch { }
  for (const e of F.errs) errors.push(F.src + ': ' + e);
  F.f.remove();
}
const nextFrames = (F, n = 2) => new Promise(r => { let k = 0; const step = () => (++k >= n ? r() : F.win.requestAnimationFrame(step)); F.win.requestAnimationFrame(step); });
const visible = el => !!el && el.getClientRects().length > 0 && F_style(el).visibility !== 'hidden';
const F_style = el => el.ownerDocument.defaultView.getComputedStyle(el);
const rect = el => el.getBoundingClientRect();
const inside = (el, w, h) => { const r = rect(el); return r.left >= -0.5 && r.top >= -0.5 && r.right <= w + 0.5 && r.bottom <= h + 0.5; };
const big = el => { const r = rect(el); return r.width >= 40 && r.height >= 40; };

// ---------- Start, Geld, Kaufen ----------
async function testStart() {
  const F = await open('index.html?nosave=1');
  ok(!!F.g, 'Spiel startet (__game vorhanden)');
  if (!F.g) return close(F);
  const cv = F.$('scene');
  ok(F.$('fatal').hidden, 'kein Fehlerbildschirm');
  ok(visible(cv) && cv.width > 0 && cv.height > 0 && rect(cv).width >= 599, 'WebGL-Canvas sichtbar und groß');
  ok(!!(cv.getContext('webgl2') || cv.getContext('webgl')), 'WebGL-Kontext vorhanden');
  const sale = await until(() => F.g.state.shops[0].sold > 0 && F.win.performance.now(), 12000);
  info('Erster Verkauf nach ' + (sale / 1000).toFixed(2) + ' s (ab Seitenaufruf)');
  ok(sale && sale <= 7000, 'erster Verkauf nach ≤ 7 s');
  ok(F.g.state.money > 0, 'Geld steigt nach einigen Sekunden');
  ok(/\d/.test(F.$('money').textContent) && /\$/.test(F.$('money').textContent), 'Geldanzeige mit Betrag');
  const gt = F.$('goalText').textContent;
  ok(gt.length > 5 && gt !== '…' && /\$/.test(gt), 'Ziel-Chip-Text vorhanden: ' + gt);
  ok(F.qa('aside, nav, .sidebar, .side, .side-list, .shop-list, #shopList, #list, #side').length === 0, 'keine Seitenliste vorhanden');
  ok(F.qa('#arrows .arrow[data-shop]').length === 12, '12 Pfeil-Chips angelegt');
  close(F);
}

async function testBuy() {
  const F = await open('index.html?nosave=1');
  const { g } = F, L = g.L, st = () => g.state;
  st().money = 1000;
  g.hud.openShop(0);
  await nextFrames(F, 3);
  ok(!F.$('card').hidden && F.$('cardTitle').textContent === 'Limonadenstand', 'Laden-Karte öffnet sich');
  const up = F.q('#cardBody .buy[data-k="up"]');
  const c1 = L.upgradeCost(st(), 0, 1);
  ok(up && up.querySelector('[data-k="upP"]').textContent === L.format(c1, true) + ' $', 'Preis im Knopf = Logik-Preis');
  ok(!up.classList.contains('off'), 'Verbessern-Knopf aktiv bei genug Geld');
  let m0 = st().money;
  up.click();
  ok(st().shops[0].level === 2 && Math.abs(st().money - (m0 - c1)) < 1e-6, 'Verbessern senkt Geld und erhöht Stufe');
  F.q('.seg button[data-m="10"]').click();
  await nextFrames(F, 2);
  ok(F.q('.seg button[data-m="10"]').getAttribute('aria-pressed') === 'true', 'x10 ausgewählt');
  const c10 = L.upgradeCost(st(), 0, 10); m0 = st().money;
  ok(F.q('[data-k="upP"]').textContent === L.format(c10, true) + ' $' && /\+10/.test(F.q('[data-k="upL"]').textContent), 'x10-Vorschau: Preis und +10');
  up.click();
  ok(st().shops[0].level === 12 && Math.abs(st().money - (m0 - c10)) < 1e-6, 'x10 kauft 10 Stufen');
  st().money = 5e4;
  F.q('.seg button[data-m="max"]').click();
  await nextFrames(F, 2);
  const n = L.maxUpgrades(st(), 0), lv = st().shops[0].level;
  ok(n > 1 && F.q('[data-k="upL"]').textContent.includes('+' + L.format(n)), 'Max-Vorschau zeigt +' + n);
  up.click();
  ok(st().shops[0].level === lv + n && st().money < L.upgradeCost(st(), 0, 1), 'Max kauft alle bezahlbaren Stufen');
  await nextFrames(F, 3);
  ok(up.classList.contains('off') && /noch/.test(F.q('[data-k="upN"]').textContent), 'Knopf aus + "noch …" ohne Geld');
  st().money = 1e6;
  await sleep(150);
  ok(!up.classList.contains('off'), 'Knopf wird wieder aktiv, sobald Geld da ist');
  const sc = L.staffCost(st(), 0); m0 = st().money;
  F.q('#cardBody .buy[data-k="st"]').click();
  ok(st().shops[0].staff === 2 && Math.abs(st().money - (m0 - sc)) < 1e-6, 'Mitarbeiter einstellen');
  g.hud.openLot(1);
  await nextFrames(F, 2);
  ok(F.$('cardTitle').textContent === 'Bäckerei bauen', 'Bauplatz-Karte');
  m0 = st().money;
  F.q('#cardBody .buy[data-k="b"]').click();
  await nextFrames(F, 2);
  ok(st().shops[1].level === 1 && st().money === m0 - L.SHOPS[1].buildCost && F.$('cardTitle').textContent === 'Bäckerei', 'Bauen eröffnet Laden');
  st().money = 1e5;
  g.hud.openDistrict(1);
  await nextFrames(F, 2);
  F.q('#cardBody .buy[data-k="b"]').click();
  ok(st().districts === 2 && st().money === 1e5 - L.DISTRICTS[1].unlockCost, 'Stadtteil freischalten');
  await nextFrames(F, 2);
  g.hud.openLot(3);
  await nextFrames(F, 2);
  ok(F.$('cardTitle').textContent === 'Pizzeria bauen', 'neuer Stadtteil hat Bauplätze');
  F.$('adsBtn').click();
  await nextFrames(F, 2);
  ok(F.$('cardTitle').textContent === 'Werbung', 'Werbung-Karte');
  const ac = L.adCost(st()); m0 = st().money;
  F.q('#cardBody .buy[data-k="b"]').click();
  await sleep(150);
  ok(st().ads === 1 && st().money === m0 - ac && F.$('adsLvl').textContent === '1', 'Werbung schalten');
  F.$('cardClose').click();
  ok(F.$('card').hidden, 'Karte schließen');
  st().money = 1e9;
  const arrow = await until(() => F.qa('#arrows .arrow[data-shop]').find(a => !a.hidden), 4000);
  ok(!!arrow, 'Pfeil-Chips erscheinen bei Geld');
  if (arrow) { arrow.click(); await nextFrames(F, 2); ok(!F.$('card').hidden && +arrow.dataset.shop === F.g.hud.card.i, 'Pfeil öffnet Laden-Karte'); }
  g.hud.closeCard();
  await sleep(200);
  const gl = F.g.hud.goal;
  F.$('goal').click();
  await nextFrames(F, 2);
  ok(gl && (!F.$('card').hidden), 'Ziel-Chip öffnet passende Karte (' + (gl && gl.k) + ')');
  close(F);
}

// ---------- Speicher / Grafik ----------
async function testMemory() {
  const F = await open('index.html?nosave=1');
  const { g } = F;
  const snap = [];
  for (let c = 0; c < 4; c++) {
    g.state.money = 1e200;
    g.hud.setMode(10);
    for (let k = 0; k < 11; k++) { g.hud.buyUpgrade(0); g.hud.buyUpgrade(1) || g.hud.buildShop(1); await nextFrames(F, 2); }
    g.reset();
    await nextFrames(F, 4);
    const s = g.world.stats();
    snap.push(s);
  }
  info('Speicher je Runde: ' + snap.map(s => `geo=${s.geometries} tex=${s.textures} calls=${s.calls}`).join(' | '));
  ok(snap[3].geometries <= snap[1].geometries + 2 && snap[3].textures <= snap[1].textures, 'keine wachsenden Geometrien/Texturen nach vielen Aussehen-Wechseln');
  ok(Math.abs(snap[3].calls - snap[1].calls) <= 4, 'Draw-Calls stabil');
  close(F);
}

async function testDemo() {
  const F = await open('index.html?demo=1');
  let maxW = 0;
  for (let k = 0; k < 40; k++) { await sleep(250); maxW = Math.max(maxW, F.g.world.stats().walkers); }
  const s = F.g.world.stats();
  info(`Demo: max walkers=${maxW}, waiting=${s.waiting}, calls=${s.calls}, fps=${s.fps}`);
  ok(maxW > 5 && maxW <= 50, 'Figurenlimit bei Demo (≤ 50)');
  close(F);
}

// ---------- Layout ----------
async function testLayout(w, h) {
  const F = await open('index.html?nosave=1', w, h);
  const tag = `${w}×${h}`, W = F.win;
  await sleep(600);
  const noScroll = () => F.doc.documentElement.scrollWidth <= W.innerWidth && F.doc.body.scrollWidth <= W.innerWidth && W.scrollX === 0;
  const hudEls = () => ['.money-pill', '#goal', '.stats-pill', '#menuBtn', '#homeBtn', '#adsBtn', '#card', '.modal'].map(s => F.q(s)).filter(visible);
  ok(noScroll(), tag + ': kein horizontales Scrollen');
  let bad = hudEls().filter(el => !inside(el, W.innerWidth, W.innerHeight));
  ok(!bad.length, tag + ': HUD im Viewport ' + bad.map(e => e.id || e.className).join(','));
  bad = ['#menuBtn', '#homeBtn', '#adsBtn', '#goal'].map(s => F.q(s)).filter(el => visible(el) && !big(el));
  ok(!bad.length, tag + ': Touch-Ziele ≥ 40 px ' + bad.map(e => e.id).join(','));
  const top = F.q('#top').getBoundingClientRect(), gr = rect(F.$('goal'));
  ok(gr.height <= 70 && top.bottom < h * 0.35, tag + ': obere Leiste kompakt');
  F.g.state.money = 1e5;
  F.g.hud.openShop(0);
  await sleep(400);
  ok(noScroll(), tag + ': Karte offen – kein horizontales Scrollen');
  bad = hudEls().filter(el => !inside(el, W.innerWidth, W.innerHeight));
  ok(!bad.length, tag + ': Karte offen – alles im Viewport ' + bad.map(e => e.id || e.className).join(','));
  const cr = rect(F.$('card'));
  ok(cr.top > rect(F.$('goal')).bottom - 1 || cr.left >= gr.right || cr.right <= gr.left, tag + ': Karte verdeckt Ziel-Chip nicht');
  bad = [...F.qa('#card button')].filter(el => visible(el) && !big(el));
  ok(!bad.length, tag + ': Karten-Knöpfe ≥ 40 px ' + bad.map(e => e.textContent.trim().slice(0, 12)).join(','));
  F.g.state.shops[0].level = 3999; F.g.state.money = 1.5e15; F.g.hud.refresh();
  await nextFrames(F, 2);
  const ov = F.qa('#cardBody .kv b, #cardBody .buy-p, #cardBody .buy-l').filter(el => el.scrollWidth > el.clientWidth + 1);
  ok(!ov.length, tag + ': Werte in der Karte nicht abgeschnitten ' + ov.map(e => e.textContent).join(','));
  F.g.hud.closeCard();
  const arrow = await until(() => F.qa('#arrows .arrow[data-shop]').find(a => !a.hidden), 3000);
  ok(!arrow || (big(arrow) && inside(arrow, W.innerWidth, W.innerHeight)), tag + ': Pfeil-Chip ≥ 40 px im Viewport');
  F.$('menuBtn').click();
  await sleep(100);
  ok(!F.$('modal').hidden && inside(F.q('.modal'), W.innerWidth, W.innerHeight), tag + ': Menü-Dialog im Viewport');
  bad = F.qa('#modalBtns button').filter(el => !big(el));
  ok(!bad.length && F.$('resetBtn'), tag + ': Dialog-Knöpfe ≥ 40 px');
  F.q('#modalBtns .primary').click();
  ok(F.$('modal').hidden, tag + ': Dialog schließt');
  close(F);
}

// ---------- Speichern ----------
async function testSave() {
  localStorage.removeItem(TSAVE); localStorage.removeItem(TSAVE + '_backup');
  let F = await open(`index.html?key=${TKEY}`);
  ok(await until(() => F.g.owner && !F.g.suspended, 3000), 'Test-Tab ist Besitzer');
  ok(F.g.persist && F.g.canSave(), 'Speichern aktiv mit Testschlüssel');
  F.g.state.money = 12345;
  F.g.state.shops[0].level = 33;
  ok(F.g.save() === true, 'save() erfolgreich');
  const raw = localStorage.getItem(TSAVE);
  ok(raw && JSON.parse(raw).money === 12345, 'Spielstand im Testschlüssel');
  close(F);
  F = await open(`index.html?key=${TKEY}`);
  await sleep(500);
  ok(F.g.state.shops[0].level === 33 && F.g.state.money >= 12345 && F.g.state.money < 13000, 'Neuladen stellt Spielstand wieder her');
  ok(F.$('modal').hidden, 'kein Dialog nach kurzem Neuladen');
  close(F);

  const d = JSON.parse(localStorage.getItem(TSAVE));
  d.lastSaved = Date.now() - 3600e3; d.money = 0;
  localStorage.setItem(TSAVE, JSON.stringify(d));
  F = await open(`index.html?key=${TKEY}`);
  const ok1 = await until(() => F.$('welcomeOk'), 3000);
  ok(!!ok1 && /Willkommen/.test(F.$('modalTitle').textContent), 'Offline-Dialog erscheint');
  const m = F.g.state.money;
  ok(m > 0 && /\+/.test(F.q('#modalBody .big').textContent), 'Offline-Verdienst gutgeschrieben: ' + F.g.L.format(m));
  ok1?.click();
  ok(F.$('modal').hidden, 'Offline-Dialog schließt');
  close(F);

  localStorage.setItem(TSAVE, '{kaputt');
  F = await open(`index.html?key=${TKEY}`);
  await sleep(200);
  ok(!F.$('modal').hidden && /beschädigt/.test(F.$('modalTitle').textContent), 'kaputter Spielstand: Hinweis');
  ok(localStorage.getItem(TSAVE + '_backup') === '{kaputt', 'kaputter Stand als Sicherung aufbewahrt');
  ok(F.g.state.money === 0 && F.g.state.shops[0].level === 1, 'kaputter Stand: neues Spiel');
  close(F);

  localStorage.setItem(TSAVE, JSON.stringify({ version: 1, money: 'x', districts: 99, ads: -5, shops: [{ level: 1e9, staff: 77 }, null, 'a'] }));
  F = await open(`index.html?key=${TKEY}`);
  await sleep(200);
  const s = F.g.state;
  ok(s.districts === 4 && s.ads === 0 && s.money >= 0 && s.shops[0].level === 5000 && s.shops[0].staff === 5, 'ungültige Werte werden begrenzt');
  close(F);
}

async function testTabs() {
  localStorage.removeItem(TSAVE);
  const A = await open(`index.html?key=${TKEY}`, 420, 600);
  await until(() => A.g.owner, 3000);
  A.g.state.money = 777;
  A.g.save();
  const B = await open(`index.html?key=${TKEY}`, 420, 600);
  const tb = await until(() => B.$('takeoverBtn'), 3000);
  ok(!!tb && B.g.suspended && !A.g.suspended && A.g.owner, 'zweiter Tab pausiert');
  const m = B.g.state.money;
  await sleep(600);
  ok(B.g.state.money === m, 'pausierter Tab verdient nichts');
  tb?.click();
  ok(await until(() => A.g.suspended && A.$('takeoverBtn') && !B.g.suspended && B.g.owner, 3000), 'Übernahme: erster Tab pausiert, zweiter spielt');
  ok(B.g.state.money >= 777, 'übernommener Tab hat Spielstand');
  A.$('takeoverBtn')?.click();
  ok(await until(() => B.g.suspended && !A.g.suspended, 3000), 'Rückübernahme klappt');
  close(B); close(A);
}

// ---------- Ablauf ----------
const real = localStorage.getItem(SAVE_KEY), realBackup = localStorage.getItem(SAVE_KEY + '_backup');
const tests = [testStart, testBuy, testMemory, testDemo, () => testLayout(390, 844), () => testLayout(844, 390), () => testLayout(820, 1180), () => testLayout(1280, 800), testSave, testTabs];
for (const t of tests) {
  try { await t(); } catch (e) { failed++; out.push(`FAIL ${t.name || 'test'} wirft: ${e && e.stack || e}`); }
  for (const F of frames) close(F);
  frames.length = 0;
}
for (const k of [TSAVE, TSAVE + '_backup', TSAVE + '_probe']) localStorage.removeItem(k);
const restore = (k, v) => { if (localStorage.getItem(k) !== v) v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); };
restore(SAVE_KEY, real); restore(SAVE_KEY + '_backup', realBackup);
ok(localStorage.getItem(SAVE_KEY) === real && localStorage.getItem(SAVE_KEY + '_backup') === realBackup, 'echter Spielstand unverändert');
for (const e of performance.getEntriesByType('resource')) if (new URL(e.name).origin !== location.origin) external.push(e.name);
ok(!external.length, 'keine externen Requests ' + external.slice(0, 3).join(' '));
ok(!errors.length, 'keine Konsolenfehler ' + errors.slice(0, 5).join(' | '));
const res = `RESULT: ${passed} passed, ${failed} failed`;
out.push(res);
log.textContent = out.join('\n');
document.title = res;
