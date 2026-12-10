// Stadt Tycoon 3D – UI-Tests (Version 2). Spiel läuft in iframes; eigene Testschlüssel, echter Spielstand bleibt unverändert.
import * as L from './logic.js';

const TEST_PREFIX = 'stadtTycoon3dTest_', MY = TEST_PREFIX + 'qa2';
const tkey = name => TEST_PREFIX + name;
const stage = document.getElementById('stage'), log = document.getElementById('log'), status = document.getElementById('status');
const out = [];
let passed = 0, failed = 0, section = '';
function render() { log.textContent = out.join('\n'); status.textContent = `${section} – ${passed} ok, ${failed} Fehler`; }
const ok = (cond, name) => { if (cond) { passed++; out.push('PASS ' + name); } else { failed++; out.push('FAIL ' + name); } render(); return !!cond; };
const info = s => { out.push('INFO ' + s); render(); };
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
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const usd = (n, up) => L.format(n, up) + ' $';

// ---------- echter Spielstand sichern ----------
const isReal = k => k.startsWith('stadtTycoon3d') && !k.startsWith(TEST_PREFIX) && !k.endsWith('_probe');
const realSnap = {};
for (let n = 0; n < localStorage.length; n++) { const k = localStorage.key(n); if (isReal(k)) realSnap[k] = localStorage.getItem(k); }
const cleanMine = () => { for (const k of Object.keys(localStorage)) if (k.startsWith(MY)) localStorage.removeItem(k); };
cleanMine();

// ---------- iframes ----------
const frames = [], errors = [], external = [];
function hook(F) {
  let win, href = '';
  try { win = F.f.contentWindow; href = win.location.href; } catch { return; }
  if (!win || win.__qaHooked || !href.includes('index.html')) return;
  win.__qaHooked = true;
  F.hookBeforeGame = !win.__game;
  win.addEventListener('error', e => F.errs.push('error: ' + (e.message || (e.target && (e.target.src || e.target.href)) || 'unbekannt')), true);
  win.addEventListener('unhandledrejection', e => F.errs.push('rejection: ' + (e.reason && e.reason.stack || e.reason)));
  const ce = win.console.error.bind(win.console);
  win.console.error = (...a) => { F.errs.push('console.error: ' + a.map(String).join(' ')); ce(...a); };
}
async function open(src, w = 600, h = 800) {
  const f = document.createElement('iframe');
  f.style.width = w + 'px'; f.style.height = h + 'px';
  const F = { f, errs: [], src };
  const loaded = new Promise(r => f.addEventListener('load', r, { once: true }));
  // Fehler-Hooks so früh wie möglich setzen (MessageChannel-Schleife, ungedrosselt), damit auch Fehler beim Modulstart erfasst werden
  let polling = true;
  const mc = new MessageChannel();
  mc.port1.onmessage = () => { if (!polling) return; hook(F); if (!F.f.contentWindow?.__qaHooked) mc.port2.postMessage(0); };
  mc.port2.postMessage(0);
  f.src = src;
  stage.append(f);
  await loaded;
  polling = false;
  mc.port1.close();
  hook(F);
  const win = f.contentWindow, doc = f.contentDocument;
  Object.assign(F, { win, doc, $: id => doc.getElementById(id), q: s => doc.querySelector(s), qa: s => [...doc.querySelectorAll(s)] });
  F.g = await until(() => win.__game, 12000);
  frames.push(F);
  if (F.g) await nextFrames(F, 3);
  return F;
}
function close(F) {
  if (!F || !F.f.isConnected) return;
  try {
    for (const e of F.win.performance.getEntriesByType('resource')) { const u = new URL(e.name); if (/^https?:$/.test(u.protocol) && u.origin !== location.origin) external.push(e.name); }
  } catch { }
  for (const e of F.errs) errors.push(F.src + ': ' + e);
  F.f.remove();
}
const nextFrames = (F, n = 2) => new Promise(r => { let k = 0; const step = () => (++k >= n ? r() : F.win.requestAnimationFrame(step)); F.win.requestAnimationFrame(step); });
const css = el => el.ownerDocument.defaultView.getComputedStyle(el);
const visible = el => !!el && !el.hidden && el.getClientRects().length > 0 && css(el).visibility !== 'hidden';
const rect = el => el.getBoundingClientRect();
const inside = (el, w, h) => { const r = rect(el); return r.left >= -0.5 && r.top >= -0.5 && r.right <= w + 0.5 && r.bottom <= h + 0.5; };
const big = el => { const r = rect(el); return r.width >= 40 && r.height >= 40; };
const name = el => el.id || (el.dataset && (el.dataset.k || el.dataset.tab || el.dataset.m || el.dataset.price || el.dataset.req)) || el.className || el.tagName;
const refresh = async F => { F.g.hud.refresh(); await nextFrames(F, 1); };
const toastHas = (F, re, ms = 3000) => until(() => re.test(F.$('toasts').textContent), ms);
const syncLevel = s => { s.level = s.built ? 1 + s.tracks[0] + s.tracks[1] + s.tracks[2] : 0; };
function pointer(F, el, type, dx = 0, dy = 0) {
  const r = rect(el), x = r.left + r.width / 2 + dx, y = r.top + r.height / 2 + dy;
  el.dispatchEvent(new F.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
}

// ---------- Start ----------
async function testStart() {
  const F = await open('index.html?nosave=1');
  ok(!!F.g, 'Start: Spiel startet (__game vorhanden)');
  ok(F.hookBeforeGame === true, 'Start: Fehler-Hooks vor dem Modulstart gesetzt (Startfehler werden erfasst)');
  if (!F.g) return;
  const cv = F.$('scene');
  ok(F.$('fatal').hidden, 'Start: kein #fatal-Fehlerbildschirm');
  ok(visible(cv) && cv.width > 0 && cv.height > 0, 'Start: WebGL-Canvas sichtbar');
  ok(!F.$('hud').hidden, 'Start: HUD sichtbar');
  ok(F.$('modal').hidden, 'Start: kein Dialog beim ersten Start (nosave)');
  const m0 = F.g.state.money;
  const grew = await until(() => F.g.state.money > m0 && F.g.state.shops[0].sold > 0, 14000);
  ok(!!grew, 'Start: Geld steigt (erster Verkauf)');
  await until(() => F.$('money').textContent !== '0 $', 2000);
  ok(/\d/.test(F.$('money').textContent) && /\$/.test(F.$('money').textContent) && F.$('money').textContent !== '0 $', 'Start: Geldanzeige zählt hoch: ' + F.$('money').textContent);
  ok(/\$\/s/.test(F.$('income').textContent), 'Start: Einnahmen-Anzeige ' + F.$('income').textContent);
  ok(/\/s/.test(F.$('cust').textContent) && /\d/.test(F.$('pop').textContent), 'Start: Kunden/Einwohner-Anzeige');
  ok(!F.$('side') && !F.$('list') && !F.$('adsBtn'), 'Start: keine Seitenliste (#side/#list/#adsBtn fehlen)');
  ok(F.qa('#hud ul, #hud ol, #hud table, #hud aside').length === 0, 'Start: keine ul/ol/table/aside im HUD');
  ok(F.qa('#arrows .arrow[data-shop]').length === 12, 'Start: 12 Pfeil-Chips angelegt');
  ok(!!F.$('hallBtn') && F.$('festBadge').hidden, 'Start: Rathaus-Knopf da, Fest-Abzeichen versteckt');
  ok(F.errs.length === 0, 'Start: keine Konsolenfehler ' + F.errs.slice(0, 3).join(' | '));
  close(F);
}

// ---------- Laden-Karte, Wege ----------
async function testShop() {
  const F = await open('index.html?nosave=1');
  const { g } = F, st = () => g.state, s0 = () => st().shops[0];
  st().money = 1e4;
  g.openShop(0, 'build');
  await nextFrames(F, 2);
  const card = F.$('card');
  ok(!card.hidden && card.dataset.kind === 'shop' && F.$('cardTitle').textContent === 'Limonadenstand', 'Laden: Karte öffnet sich (data-kind=shop)');
  ok(/Gesamtstufe 1/.test(F.$('cardSub').textContent), 'Laden: Untertitel zeigt Gesamtstufe');
  const pane = p => F.q(`[data-pane="${p}"]`);
  ok(F.$('tabBuild').getAttribute('aria-selected') === 'true' && !pane('build').hidden && pane('team').hidden, 'Laden: Reiter Ausbau aktiv');
  ok(F.qa('[data-track]').length === 3 && [0, 1, 2].every(t => F.q(`[data-track="${t}"] [data-k="t${t}"]`)), 'Laden: 3 Wege mit Kauf-Knopf');
  F.$('tabTeam').click();
  await nextFrames(F, 1);
  ok(F.$('tabTeam').getAttribute('aria-selected') === 'true' && pane('build').hidden && !pane('team').hidden && g.hud.card.tab === 'team', 'Laden: Reiter Team & Preise per Klick');
  F.$('tabBuild').click();
  await nextFrames(F, 1);
  ok(!pane('build').hidden && pane('team').hidden, 'Laden: zurück zu Ausbau');

  for (let t = 0; t < 3; t++) {
    await refresh(F);
    const c = L.trackCost(st(), 0, t, 1), lv = s0().tracks[t], m0 = st().money;
    ok(F.q(`[data-k="t${t}P"]`).textContent === usd(c, true), `Laden: Weg ${t} Preis im Knopf = trackCost (${usd(c, true)})`);
    ok(g.buyTrack(0, t) === true, `Laden: Weg ${t} kaufen`);
    const s = s0();
    ok(s.tracks[t] === lv + 1 && L.trackLevel(st(), 0, t) === lv + 1, `Laden: Weg ${t} trackLevel +1`);
    ok(s.level === 1 + s.tracks[0] + s.tracks[1] + s.tracks[2], `Laden: level = 1 + Summe (${s.level})`);
    ok(near(st().money, m0 - c), `Laden: Weg ${t} Geld sinkt um trackCost`);
  }
  await refresh(F);
  ok(F.q('[data-k="t0Lv"]').textContent === 'Stufe 1/100', 'Laden: Stufenanzeige ' + F.q('[data-k="t0Lv"]').textContent);

  // x10
  st().money = 1e5;
  F.q('.seg [data-m="10"]').click();
  await refresh(F);
  ok(F.q('.seg [data-m="10"]').getAttribute('aria-pressed') === 'true' && g.hud.mode === 10, 'Laden: x10 gewählt (aria-pressed)');
  let c10 = L.trackCost(st(), 0, 0, 10), m0 = st().money, lv0 = s0().tracks[0];
  ok(F.q('[data-k="t0P"]').textContent === usd(c10, true) && /\+10 Stufen/.test(F.q('[data-k="t0S"]').textContent), 'Laden: x10-Vorschau Preis und +10');
  g.buyTrack(0, 0);
  ok(s0().tracks[0] === lv0 + 10 && near(st().money, m0 - c10) && s0().level === 1 + s0().tracks.reduce((a, b) => a + b, 0), 'Laden: x10 kauft 10 Stufen');
  ok(await toastHas(F, /Neues Aussehen: /), 'Laden: Toast „Neues Aussehen“ bei Gesamtstufe 10');
  // Max
  st().money = 5e4;
  F.q('.seg [data-m="max"]').click();
  await refresh(F);
  const n = L.maxTrackUpgrades(st(), 0, 1), lv1 = s0().tracks[1];
  ok(n > 1 && F.q('[data-k="t1S"]').textContent.includes('+' + n), 'Laden: Max-Vorschau +' + n);
  g.buyTrack(0, 1);
  ok(s0().tracks[1] === lv1 + n && st().money < L.trackCost(st(), 0, 1, 1), 'Laden: Max kauft alle bezahlbaren Stufen');
  F.q('.seg [data-m="1"]').click();
  await refresh(F);
  ok(F.q('[data-k="t1"]').classList.contains('off') && /noch/.test(F.q('[data-k="t1N"]').textContent), 'Laden: Knopf .off + „noch …“ ohne Geld');
  const mPoor = st().money, lvPoor = s0().tracks[1];
  ok(g.buyTrack(0, 1) === false && s0().tracks[1] === lvPoor && st().money >= mPoor, 'Laden: Kauf ohne Geld scheitert');

  // Bonus bei Stufe 25
  st().money = 1e7;
  s0().tracks[2] = 24; syncLevel(s0());
  await refresh(F);
  ok(/mit Bonus/.test(F.q('[data-k="t2S"]').textContent), 'Laden: Vorschau „mit Bonus!“ vor Stufe 25');
  g.buyTrack(0, 2);
  ok(s0().tracks[2] === 25, 'Laden: Ausstattung Stufe 25');
  ok(await toastHas(F, new RegExp('Bonus freigeschaltet: ' + L.PERKS[2][0])), 'Laden: Bonus-Toast „' + L.PERKS[2][0] + '“');
  await refresh(F);
  ok(F.q('[data-k="t2Pk"]').textContent.includes(L.PERKS[2][1]) && /50/.test(F.q('[data-k="t2Pk"]').textContent), 'Laden: nächster Bonus angezeigt');
  // Höchststufe
  s0().tracks[0] = 100; syncLevel(s0());
  await refresh(F);
  const mMax = st().money;
  ok(F.q('[data-k="t0"]').classList.contains('done') && /Höchststufe/.test(F.q('[data-k="t0L"]').textContent), 'Laden: Höchststufe 100 → .done');
  ok(g.buyTrack(0, 0) === false && st().money === mMax && s0().tracks[0] === 100, 'Laden: kein Kauf über 100');
  s0().tracks[0] = 30; syncLevel(s0());

  // echte Pointer-Events
  st().money = 1e12;
  await refresh(F);
  const b1 = F.q('[data-k="t1"]');
  let lv = s0().tracks[1];
  pointer(F, b1, 'pointerdown'); pointer(F, b1, 'pointerup');
  ok(s0().tracks[1] === lv + 1, 'Laden: Antippen (pointerdown/up) kauft 1 Stufe');
  lv = s0().tracks[1];
  pointer(F, b1, 'pointerdown');
  await sleep(1150);
  pointer(F, b1, 'pointerup');
  const held = s0().tracks[1] - lv;
  ok(held >= 2, 'Laden: Gedrückthalten kauft wiederholt (+' + held + ')');
  lv = s0().tracks[1];
  pointer(F, b1, 'pointerdown'); pointer(F, b1, 'pointermove', 0, 40); pointer(F, b1, 'pointerup', 0, 40);
  await sleep(500);
  ok(s0().tracks[1] === lv, 'Laden: Wischen über Knopf kauft nicht');
  lv = s0().tracks[1];
  b1.click();
  ok(s0().tracks[1] === lv + 1, 'Laden: Tastatur-Klick (detail 0) kauft');
  F.$('cardClose').click();
  ok(F.$('card').hidden && !F.$('card').dataset.kind, 'Laden: Karte schließen');
  close(F);
}

// ---------- Team & Preise ----------
async function testTeam() {
  const F = await open('index.html?nosave=1');
  const { g } = F, st = () => g.state, s0 = () => st().shops[0];
  st().money = 1e5;
  g.openShop(0, 'team');
  await refresh(F);
  ok(!F.q('[data-pane="team"]').hidden && F.q('[data-pane="build"]').hidden, 'Team: Reiter Team per openShop(…,"team")');
  ok(/Mitarbeiter \+1 \(1\/5\)/.test(F.q('[data-k="stL"]').textContent), 'Team: Knopf „Mitarbeiter +1 (1/5)“');
  let c = L.staffCost(st(), 0), m0 = st().money;
  ok(F.q('[data-k="stP"]').textContent === usd(c, true), 'Team: Preis = staffCost');
  ok(g.hire(0) === true && s0().staff === 2 && near(st().money, m0 - c), 'Team: Mitarbeiter einstellen (Geld sinkt)');
  ok(await toastHas(F, /Neue Mitarbeiterin/), 'Team: Toast Mitarbeiterin');
  c = L.staffCost(st(), 0); m0 = st().money;
  F.q('[data-k="st"]').click();
  ok(s0().staff === 3 && near(st().money, m0 - c), 'Team: Mitarbeiter per Klick');
  s0().staff = 5; st().money = 1e9;
  await refresh(F);
  ok(F.q('[data-k="st"]').classList.contains('done') && g.hire(0) === false && s0().staff === 5, 'Team: höchstens 5 Mitarbeiter (.done)');
  s0().staff = 1;

  // Preise
  const pb = m => F.q(`[data-price="${m}"]`);
  await refresh(F);
  ok(F.qa('[data-price]').length === 3 && pb(1).getAttribute('aria-pressed') === 'true' && s0().price === 1, 'Team: 3 Preisstufen, Normal aktiv');
  pb(2).click();
  await refresh(F);
  ok(s0().price === 2 && pb(2).getAttribute('aria-pressed') === 'true' && pb(1).getAttribute('aria-pressed') === 'false' && pb(0).getAttribute('aria-pressed') === 'false', 'Team: Premium per Klick (state.price + aria-pressed)');
  ok(/Premium/.test(F.q('[data-k="pExpl"]').textContent), 'Team: Erklärung zu Premium');
  ok(g.setPrice(0, 0) === true, 'Team: setPrice Günstig');
  await refresh(F);
  ok(s0().price === 0 && pb(0).getAttribute('aria-pressed') === 'true' && pb(2).getAttribute('aria-pressed') === 'false', 'Team: Günstig aktiv');
  ok([0, 1, 2].filter(m => !F.q(`[data-k="star${m}"]`).hidden).length === 1, 'Team: genau ein Stern (Tipp)');
  ok([0, 1, 2].every(m => /\$\/s/.test(F.q(`[data-k="pi${m}"]`).textContent)), 'Team: Einnahmen je Preisstufe');
  ok(g.setPrice(0, 5) === false && s0().price === 0, 'Team: ungültige Preisstufe abgelehnt');

  // Engpass-Hinweis
  const neck = F.q('[data-k="neck"]');
  ok(visible(neck) && F.q('[data-k="neckT"]').textContent.length > 5 && /Kunden .*\/s/.test(F.q('[data-k="neckS"]').textContent), 'Team: Engpass-Hinweis vorhanden: ' + F.q('[data-k="neckT"]').textContent);
  s0().tracks = [0, 60, 0]; s0().staff = 1; s0().price = 1; syncLevel(s0());
  await refresh(F);
  ok(L.arrivalRate(st(), 0) > L.capacity(st(), 0) && neck.classList.contains('warn') && /Personal/.test(F.q('[data-k="neckT"]').textContent), 'Team: Engpass Personal erkannt');
  s0().tracks = [0, 0, 40]; s0().staff = 5; syncLevel(s0());
  await refresh(F);
  ok(!neck.classList.contains('warn') && /Schaufenster|Qualität/.test(F.q('[data-k="neckT"]').textContent), 'Team: ohne Personal-Engpass Hinweis auf Kunden');
  ok(visible(F.q('[data-k="hap"]')) && /%/.test(F.q('[data-k="hapV"]').textContent), 'Team: Zufriedenheit angezeigt');
  close(F);
}

// ---------- Bauplatz ----------
async function testBuild() {
  const F = await open('index.html?nosave=1');
  const { g } = F, st = () => g.state;
  st().money = 0;
  g.openShop(1);
  await refresh(F);
  ok(F.$('card').dataset.kind === 'lot' && F.$('cardTitle').textContent === 'Bäckerei bauen', 'Bauen: Bauplatz-Karte (data-kind=lot)');
  const b = F.q('#cardBody [data-k="b"]');
  ok(b && b.classList.contains('off') && /noch/.test(F.q('[data-k="bN"]').textContent), 'Bauen: Knopf aus ohne Geld');
  ok(g.buildShop(1) === false && !st().shops[1].built, 'Bauen: ohne Geld nicht möglich');
  st().money = 1000;
  await refresh(F);
  ok(!b.classList.contains('off') && F.q('[data-k="bP"]').textContent === usd(L.SHOPS[1].buildCost, true), 'Bauen: Knopf aktiv mit Preis');
  b.click();
  await nextFrames(F, 2);
  const s = st().shops[1];
  ok(s.built && s.level === 1 && s.staff === 1 && near(st().money, 1000 - L.SHOPS[1].buildCost), 'Bauen: Bäckerei gebaut, Geld sinkt');
  ok(F.$('card').dataset.kind === 'shop' && F.$('cardTitle').textContent === 'Bäckerei', 'Bauen: Karte wechselt zur Laden-Karte');
  ok(await toastHas(F, /eröffnet/), 'Bauen: Toast „eröffnet“');
  g.openShop(3);
  await nextFrames(F, 1);
  ok(F.$('card').dataset.kind === 'district', 'Bauen: gesperrter Bauplatz öffnet Stadtteil-Karte');
  close(F);
}

// ---------- Stadtteile ----------
async function testDistrict() {
  const F = await open('index.html?nosave=1');
  const { g } = F, st = () => g.state;
  st().money = 1e5;
  g.openDistrict(1);
  await refresh(F);
  const req = L.districtRequirements(st());
  const reqs = F.qa('.req[data-req]');
  ok(F.$('card').dataset.kind === 'district' && F.$('cardTitle').textContent === 'Marktviertel', 'Stadtteil: Karte Marktviertel');
  ok(reqs.length === req.items.length && reqs.length >= 4, 'Stadtteil: ' + reqs.length + ' Bedingungen angezeigt');
  ok(/Einwohner/.test(F.$('cardBody').textContent) && /Stufe 40/.test(F.$('cardBody').textContent) && /gebaut/.test(F.$('cardBody').textContent), 'Stadtteil: Bedingungen-Texte (gebaut, Stufe, Einwohner)');
  ok(/\d\/\d Bedingungen erfüllt/.test(F.q('[data-k="reqH"]').textContent), 'Stadtteil: Zähler „x/y Bedingungen erfüllt“');
  const b = F.q('#cardBody [data-k="b"]');
  ok(b.classList.contains('off') && /Bedingung/.test(F.q('[data-k="bN"]').textContent), 'Stadtteil: Freischalten gesperrt (offene Bedingungen)');
  ok(g.unlock() === false && st().districts === 1 && st().money === 1e5, 'Stadtteil: unlock() scheitert');
  reqs[0].click();
  await nextFrames(F, 1);
  ok(F.$('card').dataset.kind === 'lot', 'Stadtteil: offene Bedingung antippen führt zum Bauplatz');
  for (const i of [0, 1, 2]) { const s = st().shops[i]; s.built = true; s.staff = Math.max(1, s.staff); s.tracks = [13, 13, 13]; syncLevel(s); }
  g.state = st();
  await nextFrames(F, 2);
  ok(L.canUnlockDistrict(st()), 'Stadtteil: alle Bedingungen erfüllt (Logik)');
  g.openDistrict(1);
  await refresh(F);
  ok(F.qa('.req[data-req]').every(r => r.classList.contains('done')), 'Stadtteil: alle Bedingungen als erfüllt markiert');
  const b2 = F.q('#cardBody [data-k="b"]');
  ok(!b2.classList.contains('off'), 'Stadtteil: Freischalten jetzt möglich');
  b2.click();
  await nextFrames(F, 2);
  ok(st().districts === 2 && near(st().money, 1e5 - L.DISTRICTS[1].unlockCost), 'Stadtteil: freigeschaltet, Geld sinkt');
  ok(await toastHas(F, /Marktviertel freigeschaltet/), 'Stadtteil: Toast');
  g.openDistrict(2);
  await refresh(F);
  ok(F.qa('.req[data-req]').length === L.districtRequirements(st()).items.length && /Buslinie Stufe 1/.test(F.$('cardBody').textContent), 'Stadtteil: Neustadt verlangt Buslinie');
  g.openDistrict(3);
  await refresh(F);
  ok(!F.q('#cardBody [data-k="b"]') && /Zuerst Neustadt/.test(F.$('cardBody').textContent), 'Stadtteil: Hafen-City gesperrt bis Neustadt');
  close(F);
}

// ---------- Rathaus + Stadtfest ----------
async function testHall() {
  const F = await open('index.html?nosave=1');
  const { g } = F, st = () => g.state;
  st().money = 0;
  F.$('hallBtn').click();
  await refresh(F);
  ok(F.$('card').dataset.kind === 'hall' && F.$('cardTitle').textContent === 'Rathaus', 'Rathaus: Karte per #hallBtn');
  const ids = F.qa('[data-project]').map(e => e.dataset.project);
  ok(ids.length === 5 && L.PROJECTS.every(p => ids.includes(p.id) && F.q(`[data-k="p_${p.id}"]`)), 'Rathaus: 5 Projekte ' + ids.join(','));
  ok(['Stadtwerbung', 'Buslinie', 'Stadtpark', 'Berufsschule', 'Sparkasse'].every(n => F.$('cardBody').textContent.includes(n)), 'Rathaus: Projektnamen');
  ok(F.q('[data-k="p_park"]').classList.contains('off') && g.buyProject('park') === false, 'Rathaus: Projekt ohne Geld gesperrt');
  st().money = 1e6;
  await refresh(F);
  ok(!F.$('hallDot').hidden && F.$('hallBtn').classList.contains('afford'), 'Rathaus: Punkt am Knopf, wenn bezahlbar');
  let c = L.projectCost(st(), 'ads'), m0 = st().money;
  ok(F.q('[data-k="p_adsP"]').textContent === usd(c, true), 'Rathaus: Preis = projectCost');
  ok(g.buyProject('ads') === true && st().projects.ads === 1 && near(st().money, m0 - c), 'Rathaus: Stadtwerbung kaufen (Geld sinkt)');
  ok(await toastHas(F, /Stadtwerbung: Stufe 1/), 'Rathaus: Toast Projekt');
  await refresh(F);
  ok(F.q('[data-k="p_adsLv"]').textContent === 'Stufe 1/10', 'Rathaus: Stufe 1/10 angezeigt');
  c = L.projectCost(st(), 'bank'); m0 = st().money;
  F.q('[data-k="p_bank"]').click();
  ok(st().projects.bank === 1 && near(st().money, m0 - c), 'Rathaus: Sparkasse per Klick');
  await refresh(F);
  ok(/Offline/.test(F.q('[data-k="p_bankL"]').textContent), 'Rathaus: Sparkasse zeigt Offline-Wirkung');
  F.$('hallBtn').click();
  await nextFrames(F, 1);
  ok(F.$('card').hidden, 'Rathaus: #hallBtn schließt Karte wieder');

  // Stadtfest
  g.openHall();
  await refresh(F);
  const fb = F.$('festBtn');
  ok(!!fb && !fb.classList.contains('off') && !fb.classList.contains('done'), 'Fest: #festBtn bereit');
  const fc = L.festState(st()).cost; m0 = st().money;
  ok(g.startFest() === true && st().fest.left > 0 && near(st().money, m0 - fc), 'Fest: starten kostet ' + usd(fc));
  ok(await toastHas(F, /Stadtfest beginnt/), 'Fest: Start-Toast');
  await refresh(F);
  ok(visible(F.$('festBadge')) && /^\d+:\d\d$/.test(F.$('festTime').textContent) && F.doc.body.classList.contains('fest-on'), 'Fest: #festBadge sichtbar mit Zeit ' + F.$('festTime').textContent);
  ok(fb.classList.contains('done') && /Fest läuft/.test(F.q('[data-k="festL"]').textContent), 'Fest: Knopf zeigt „Fest läuft“');
  g.hud.closeCard();
  F.$('festBadge').click();
  await nextFrames(F, 1);
  ok(F.$('card').dataset.kind === 'hall', 'Fest: Abzeichen öffnet Rathaus');
  st().fest.left = 0.4;
  ok(await toastHas(F, /Stadtfest ist vorbei/, 4000), 'Fest: Ende -> Toast „vorbei“');
  await refresh(F);
  ok(F.$('festBadge').hidden && !F.doc.body.classList.contains('fest-on'), 'Fest: Abzeichen verschwindet');
  ok(/Wieder in/.test(F.q('[data-k="festL"]').textContent) && g.startFest() === false, 'Fest: Abklingzeit');
  close(F);
}

// ---------- Ziel-Chip + Pfeile ----------
async function testGoal() {
  const F = await open('index.html?nosave=1');
  const { g } = F;
  const txt = await until(() => { const t = F.$('goalText').textContent; return t && t !== '…' && t; }, 3000);
  ok(!!txt && /\$/.test(txt), 'Ziel: Text vorhanden: ' + txt);
  ok(F.$('goalSub').textContent.length > 3, 'Ziel: Langzeitziel: ' + F.$('goalSub').textContent);
  ok(!!F.$('goal').dataset.kind, 'Ziel: data-kind=' + F.$('goal').dataset.kind);
  const map = { track: 'shop', perk: 'shop', staff: 'shop', build: 'lot', project: 'hall', fest: 'hall', district: 'district' };
  const check = async label => {
    g.hud.closeCard();
    await refresh(F);
    const k = F.$('goal').dataset.kind;
    F.$('goal').click();
    await nextFrames(F, 1);
    ok(!F.$('card').hidden && F.$('card').dataset.kind === map[k], `Ziel (${label}): Antippen öffnet passende Karte (${k} → ${F.$('card').dataset.kind})`);
  };
  await check('Start');
  g.state.money = 200;
  await check('200 $');
  g.state.money = 1e6;
  await check('1 Mio.');
  // Pfeil-Chips
  g.hud.onShopTap(0); // Starthinweis weg
  g.hud.closeCard();
  const st = g.state;
  st.money = 1e4;
  st.shops[1].built = true; st.shops[1].staff = 1; syncLevel(st.shops[1]);
  g.state = st;
  st.money = 1e9;
  const arrow = await until(() => F.qa('#arrows .arrow[data-shop]').find(a => !a.hidden), 4000);
  ok(!!arrow, 'Pfeile: Pfeil-Chip erscheint bei Geld');
  if (arrow) {
    ok(big(arrow), 'Pfeile: Chip ≥ 40 px');
    arrow.click();
    await nextFrames(F, 1);
    ok(F.$('card').dataset.kind === 'shop' && g.hud.card.i === +arrow.dataset.shop, 'Pfeile: Chip öffnet Laden-Karte');
    await refresh(F); await nextFrames(F, 2);
    ok(arrow.hidden, 'Pfeile: Chip des offenen Ladens versteckt');
  }
  g.hud.closeCard();
  const hallChip = await until(() => F.qa('#arrows .arrow[data-hall]').find(a => !a.hidden), 3000);
  info('Rathaus-Chip ' + (hallChip ? 'sichtbar' : 'nicht sichtbar (Rathaus evtl. außerhalb des Bildes)'));
  st.money = 0;
  await refresh(F); await sleep(200);
  ok(F.qa('#arrows .arrow[data-shop]').every(a => a.hidden), 'Pfeile: ohne Geld keine Chips');
  close(F);
}

// ---------- Layout ----------
async function testLayout(w, h) {
  const F = await open('index.html?nosave=1', w, h);
  const tag = `${w}×${h}`, W = F.win, { g } = F;
  await sleep(400);
  const noScroll = () => F.doc.documentElement.scrollWidth <= W.innerWidth && F.doc.body.scrollWidth <= W.innerWidth && W.scrollX === 0;
  const hudSel = ['.money-pill', '#goal', '.stats-pill', '#menuBtn', '#homeBtn', '#hallBtn', '#festBadge', '#card', '#toasts .toast'];
  const touchSel = '#menuBtn, #homeBtn, #hallBtn, #goal, #festBadge, #card button, #arrows .arrow';
  const check = phase => {
    const p = `${tag} ${phase}: `;
    ok(noScroll(), p + 'kein horizontales Scrollen');
    const out1 = hudSel.flatMap(s => F.qa(s)).filter(visible).filter(el => !inside(el, W.innerWidth, W.innerHeight));
    ok(!out1.length, p + 'HUD im Viewport ' + out1.map(name).join(','));
    const small = F.qa(touchSel).filter(visible).filter(el => !big(el));
    ok(!small.length, p + 'Touch-Ziele ≥ 40 px ' + small.map(el => name(el) + ' ' + Math.round(rect(el).width) + '×' + Math.round(rect(el).height)).join(', '));
    const hidden = ['#menuBtn', '#goal', '#hallBtn', '#homeBtn', '#cardClose', '#festBadge'].map(s => F.q(s)).filter(visible).filter(el => {
      const r = rect(el), e = F.doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !(e && (e === el || el.contains(e)));
    });
    ok(!hidden.length, p + 'Knöpfe nicht verdeckt ' + hidden.map(name).join(','));
  };
  check('Start');
  const top = rect(F.q('#top'));
  ok(rect(F.$('goal')).height <= 80 && top.bottom < h * 0.4, tag + ': obere Leiste kompakt (' + Math.round(top.bottom) + ' px)');
  g.state.money = 1e5;
  g.hud.onShopTap(0);
  g.hud.setTab('build');
  await sleep(300);
  check('Laden-Karte Ausbau');
  g.hud.setTab('team');
  await sleep(200);
  check('Laden-Karte Team');
  const s = g.state.shops[0];
  s.tracks = [99, 99, 99]; syncLevel(s); g.state.money = 1.5e15;
  g.hud.setTab('build');
  await refresh(F);
  const ov = F.qa('#cardBody .kv b, #cardBody .buy-p, #cardBody .track-lv').filter(visible).filter(el => el.scrollWidth > el.clientWidth + 1);
  ok(!ov.length, tag + ': große Werte in der Karte nicht abgeschnitten ' + ov.map(e => e.textContent).join(','));
  s.tracks = [5, 5, 5]; syncLevel(s);
  g.hud.closeCard();
  g.state.money = 1e9;
  g.openHall();
  g.startFest();
  await sleep(500);
  check('Rathaus-Karte + Fest');
  g.hud.closeCard();
  await sleep(300);
  check('ohne Karte + Fest');
  F.$('menuBtn').click();
  await sleep(100);
  ok(!F.$('modal').hidden && inside(F.q('.modal'), W.innerWidth, W.innerHeight), tag + ': Menü-Dialog im Viewport');
  const smallB = F.qa('#modalBtns button').filter(el => !big(el));
  ok(!smallB.length && !!F.$('resetBtn'), tag + ': Dialog-Knöpfe ≥ 40 px, Zurücksetzen vorhanden');
  F.q('#modalBtns .primary').click();
  ok(F.$('modal').hidden, tag + ': Dialog schließt');
  close(F);
}

// ---------- Speichern ----------
async function testSave() {
  const K = 'qa2save', S = tkey(K);
  localStorage.removeItem(S);
  let F = await open(`index.html?key=${K}`);
  ok(await until(() => F.g.owner && !F.g.suspended, 3000), 'Speichern: Test-Tab ist Besitzer');
  ok(F.g.persist && F.g.canSave(), 'Speichern: aktiv mit Testschlüssel');
  const { g } = F;
  g.state.money = 1e6;
  g.buyTrack(0, 0); g.buyTrack(0, 0); g.buyTrack(0, 1); g.hire(0); g.setPrice(0, 2); g.buyProject('ads');
  g.state.shops[0].happy = 0.5;
  const want = JSON.parse(JSON.stringify({ tracks: g.state.shops[0].tracks, staff: g.state.shops[0].staff, price: g.state.shops[0].price, ads: g.state.projects.ads }));
  const money = g.state.money;
  ok(g.save() === true, 'Speichern: save() erfolgreich');
  const raw = localStorage.getItem(S);
  let d = null; try { d = JSON.parse(raw); } catch { }
  ok(d && d.version === 2 && d.shops[0].tracks[0] === 2 && d.projects.ads === 1 && typeof d.lastSaved === 'number', 'Speichern: Stand v2 im Testschlüssel ' + S);
  ok(localStorage.getItem(L.SAVE_KEY) === (realSnap[L.SAVE_KEY] ?? null), 'Speichern: echter Schlüssel nicht berührt');
  close(F);
  F = await open(`index.html?key=${K}`);
  await until(() => F.g.owner, 3000);
  const s = F.g.state.shops[0];
  ok(JSON.stringify(s.tracks) === JSON.stringify(want.tracks) && s.staff === want.staff && s.price === want.price && F.g.state.projects.ads === want.ads, 'Speichern: Neuladen stellt Wege, Team, Preis, Projekte wieder her');
  ok(s.level === 1 + s.tracks[0] + s.tracks[1] + s.tracks[2], 'Speichern: Gesamtstufe nach Laden korrekt');
  ok(F.g.state.money >= money && F.g.state.money < money + 1000, 'Speichern: Geld wiederhergestellt');
  ok(F.$('modal').hidden, 'Speichern: kein Dialog nach kurzem Neuladen');
  close(F);
}

async function testV1() {
  const K = 'qa2v1', S = tkey(K), V1 = S + '_v1';
  localStorage.removeItem(S); localStorage.removeItem(S + '_backup');
  const v1raw = JSON.stringify({ version: 1, money: 999, ads: 2, districts: 2, shops: [{ level: 50, staff: 3 }, { level: 10 }] });
  localStorage.setItem(V1, v1raw);
  let F = await open(`index.html?key=${K}`);
  const t = await until(() => !F.$('modal').hidden && F.$('modalTitle').textContent, 3000);
  ok(t === 'Neue Version', 'v1: Hinweis „Neue Version“ (' + t + ')');
  ok(F.g.state.money < 50 && F.g.state.shops[0].level === 1 && F.g.state.districts === 1, 'v1: neues Spiel gestartet');
  F.$('newVersionOk')?.click();
  ok(F.$('modal').hidden, 'v1: Hinweis schließt');
  await until(() => localStorage.getItem(S), 2000);
  ok(localStorage.getItem(V1) === v1raw, 'v1: v1-Schlüssel bleibt unverändert');
  let d = null; try { d = JSON.parse(localStorage.getItem(S)); } catch { }
  ok(d && d.version === 2, 'v1: neuer Stand als v2 gespeichert');
  close(F);
  F = await open(`index.html?key=${K}`);
  await sleep(300);
  ok(F.$('modal').hidden, 'v1: Hinweis nur einmal');
  close(F);
  // alter Stand unter dem neuen Schlüssel
  localStorage.removeItem(V1);
  const old = JSON.stringify({ version: 1, money: 5, shops: [{ level: 7 }] });
  localStorage.setItem(S, old);
  F = await open(`index.html?key=${K}`);
  const t2 = await until(() => !F.$('modal').hidden && F.$('modalTitle').textContent, 3000);
  ok(t2 === 'Neue Version', 'v1 (version<2): Hinweis „Neue Version“');
  ok(localStorage.getItem(S + '_backup') === old, 'v1 (version<2): alter Stand als Sicherung');
  close(F);
}

async function testCorrupt() {
  const K = 'qa2bad', S = tkey(K);
  localStorage.removeItem(S + '_backup');
  localStorage.setItem(S, '{kaputt');
  const F = await open(`index.html?key=${K}`);
  const t = await until(() => !F.$('modal').hidden && F.$('modalTitle').textContent, 3000);
  ok(/beschädigt/.test(t || ''), 'Kaputt: Hinweis „beschädigt“');
  ok(/Sicherung/.test(F.$('modalBody').textContent), 'Kaputt: Hinweis nennt Sicherung');
  ok(localStorage.getItem(S + '_backup') === '{kaputt', 'Kaputt: Backup aufbewahrt');
  ok(F.g.state.money < 50 && F.g.state.shops[0].level === 1, 'Kaputt: neues Spiel');
  F.q('#modalBtns .primary').click();
  ok(F.$('modal').hidden, 'Kaputt: Hinweis schließt');
  close(F);
}

async function testOffline() {
  const K = 'qa2off', S = tkey(K);
  const run = async (bank, hours, effText, label) => {
    const st = L.createState();
    st.shops[0].tracks = [10, 10, 10]; syncLevel(st.shops[0]);
    st.projects.bank = bank;
    const d = JSON.parse(L.serialize(st));
    d.lastSaved = Date.now() - hours * 3600e3;
    localStorage.setItem(S, JSON.stringify(d));
    const ref = L.deserialize(JSON.stringify(d));
    const expect = L.incomePerSecond(ref) * Math.min(hours * 3600, L.offlineCap(ref)) * L.offlineEfficiency(ref);
    const F = await open(`index.html?key=${K}`);
    const w = await until(() => F.$('welcomeOk'), 3000);
    ok(!!w && /Willkommen/.test(F.$('modalTitle').textContent), `Offline ${label}: Dialog erscheint`);
    const body = F.$('modalBody').textContent;
    ok(new RegExp(effText + '\\s?%').test(body), `Offline ${label}: nennt Effizienz ${effText} %`);
    ok(/\+/.test(F.q('#modalBody .big')?.textContent || ''), `Offline ${label}: Betrag angezeigt ` + (F.q('#modalBody .big')?.textContent || ''));
    const m = F.g.state.money;
    ok(expect > 0 && m >= expect * 0.999 && m <= expect * 1.03, `Offline ${label}: Verdienst ≈ Einnahmen × Zeit × Effizienz (${L.format(m)} / ${L.format(expect)})`);
    if (hours * 3600 > L.offlineCap(ref)) ok(/gezählt: 30 min/.test(body), `Offline ${label}: Obergrenze 30 min genannt`);
    w?.click();
    ok(F.$('modal').hidden, `Offline ${label}: Dialog schließt`);
    close(F);
  };
  await run(0, 1, '30', '(1 h, ohne Sparkasse)');
  await run(5, 20, '80', '(20 h, Sparkasse 5)');
}

async function testTabs() {
  const K = 'qa2tab', S = tkey(K);
  localStorage.removeItem(S);
  const A = await open(`index.html?key=${K}`, 420, 600);
  ok(await until(() => A.g.owner && !A.g.suspended, 3000), 'Tabs: erster Tab ist Besitzer');
  A.g.state.money = 777;
  A.g.save();
  const B = await open(`index.html?key=${K}`, 420, 600);
  const tb = await until(() => B.$('takeoverBtn'), 3000);
  ok(!!tb && B.g.suspended && !A.g.suspended && A.g.owner, 'Tabs: zweiter Tab pausiert');
  ok(/anderen Tab/.test(B.$('modalTitle').textContent), 'Tabs: Hinweis „in einem anderen Tab“');
  const m = B.g.state.money;
  await sleep(600);
  ok(B.g.state.money === m, 'Tabs: pausierter Tab verdient nichts');
  ok(B.g.buyTrack(0, 0) === false, 'Tabs: pausierter Tab kann nicht kaufen');
  tb?.click();
  ok(await until(() => A.g.suspended && A.$('takeoverBtn') && !B.g.suspended && B.g.owner, 3000), 'Tabs: Übernahme – erster pausiert, zweiter spielt');
  ok(B.g.state.money >= 777, 'Tabs: übernommener Tab hat Spielstand');
  A.$('takeoverBtn')?.click();
  ok(await until(() => B.g.suspended && !A.g.suspended, 3000), 'Tabs: Rückübernahme klappt');
  close(B); close(A);
}

// ---------- Demo / Grafik ----------
async function testDemo() {
  const F = await open('index.html?demo=1');
  ok(!!F.g && F.$('fatal').hidden, 'Demo: startet');
  let maxW = 0;
  for (let k = 0; k < 40; k++) { await sleep(250); maxW = Math.max(maxW, F.g.world.stats().walkers); }
  const s = F.g.world.stats();
  info(`Demo: max walkers=${maxW}, waiting=${s.waiting}, strollers=${s.strollers}, calls=${s.calls}, fps=${s.fps}`);
  ok(maxW > 5 && maxW <= 50, 'Demo: Figurenlimit (5 < walkers ≤ 50): ' + maxW);
  ok(!F.g.persist, 'Demo: speichert nicht');
  close(F);
  const Fl = await open('index.html?looks=1');
  ok(!!Fl.g && Fl.$('fatal').hidden && Fl.g.state.shops[10].level === 100, 'looks=1: startet (Laden 11 mit Gesamtstufe 100)');
  close(Fl);
  const Ff = await open('index.html?fest=1');
  await refresh(Ff);
  ok(!!Ff.g && visible(Ff.$('festBadge')) && Ff.g.state.fest.left > 0, 'fest=1: Fest läuft, Abzeichen sichtbar');
  close(Ff);
}

async function testMemory() {
  const F = await open('index.html?nosave=1');
  const { g } = F;
  const snap = [];
  for (let c = 0; c < 4; c++) {
    g.state.money = 1e200;
    g.hud.setMode(10);
    for (let k = 0; k < 10; k++) {
      for (let i = 0; i < 3; i++) { if (!g.state.shops[i].built) g.buildShop(i); for (let t = 0; t < 3; t++) g.buyTrack(i, t); }
      g.hire(k % 3);
      if (k === 5) g.startFest();
      await nextFrames(F, 2);
    }
    ok(g.state.shops[0].level === 301, `Speicher Runde ${c + 1}: Gesamtstufe 301 erreicht`);
    g.buyProject('ads'); g.buyProject('park');
    await nextFrames(F, 3);
    g.reset();
    await nextFrames(F, 6);
    snap.push(g.world.stats());
  }
  info('Speicher je Runde: ' + snap.map(s => `geo=${s.geometries} tex=${s.textures} calls=${s.calls}`).join(' | '));
  ok(snap[3].geometries <= snap[1].geometries + 2 && snap[3].textures <= snap[1].textures, 'Speicher: Geometrien/Texturen stabil nach vielen Käufen');
  ok(Math.abs(snap[3].calls - snap[1].calls) <= 6, 'Speicher: Draw-Calls stabil');
  close(F);
}

// ---------- Ablauf ----------
const tests = [
  ['Start', testStart], ['Laden', testShop], ['Team', testTeam], ['Bauen', testBuild], ['Stadtteil', testDistrict], ['Rathaus', testHall], ['Ziel', testGoal],
  ['Layout 390×844', () => testLayout(390, 844)], ['Layout 844×390', () => testLayout(844, 390)], ['Layout 820×1180', () => testLayout(820, 1180)], ['Layout 1280×800', () => testLayout(1280, 800)],
  ['Speichern', testSave], ['v1', testV1], ['Kaputt', testCorrupt], ['Offline', testOffline], ['Tabs', testTabs], ['Demo', testDemo], ['Speicher', testMemory]
];
for (const [n, t] of tests) {
  section = n; render();
  try { await t(); } catch (e) { failed++; out.push(`FAIL ${n} wirft: ${e && e.stack || e}`); render(); }
  for (const F of frames) close(F);
  frames.length = 0;
}
section = 'Abschluss';
cleanMine();
ok(!Object.keys(localStorage).some(k => k.startsWith(MY)), 'Testschlüssel gelöscht');
let changed = [];
for (let n = 0; n < localStorage.length; n++) { const k = localStorage.key(n); if (isReal(k) && !(k in realSnap)) changed.push(k); }
for (const k of Object.keys(realSnap)) if (localStorage.getItem(k) !== realSnap[k]) changed.push(k);
for (const k of changed) { if (k in realSnap) localStorage.setItem(k, realSnap[k]); else localStorage.removeItem(k); }
const same = Object.keys(realSnap).every(k => localStorage.getItem(k) === realSnap[k]);
ok(!changed.length && same, 'echter Spielstand unverändert (' + Object.keys(realSnap).join(', ') + ')' + (changed.length ? ' – wiederhergestellt: ' + changed.join(',') : ''));
for (const e of performance.getEntriesByType('resource')) { const u = new URL(e.name); if (/^https?:$/.test(u.protocol) && u.origin !== location.origin) external.push(e.name); }
ok(!external.length, 'keine externen Requests ' + external.slice(0, 3).join(' '));
ok(!errors.length, 'keine Konsolenfehler ' + errors.slice(0, 5).join(' | '));
const res = `RESULT: ${passed} passed, ${failed} failed`;
out.push(res);
log.textContent = out.join('\n');
status.textContent = res;
document.title = res;
