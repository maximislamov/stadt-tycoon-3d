import * as L from './logic.js';

let out = [];
let passed = 0, failed = 0;
const ok = (cond, name) => {
  if (cond) { passed++; out.push('PASS ' + name); } else { failed++; out.push('FAIL ' + name); }
};
const info = s => out.push('INFO ' + s);
const eq = (a, b, name) => ok(a === b, `${name} (erwartet ${JSON.stringify(b)}, ist ${JSON.stringify(a)})`);
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function sane(st) {
  if (!Number.isFinite(st.money) || st.money < 0) return false;
  if (!Number.isFinite(st.lifetime) || st.lifetime < 0) return false;
  if (!Number.isFinite(st.playTime) || st.playTime < 0) return false;
  if (!Number.isInteger(st.districts) || st.districts < 1 || st.districts > 4) return false;
  for (const p of L.PROJECTS) { const v = st.projects[p.id]; if (!Number.isInteger(v) || v < 0 || v > p.max) return false; }
  const f = st.fest;
  if (!(f.left >= 0 && f.left <= L.FEST_DURATION && f.cooldown >= 0 && f.cooldown <= L.FEST_DURATION + L.FEST_COOLDOWN)) return false;
  if (st.shops.length !== 12) return false;
  for (let i = 0; i < 12; i++) {
    const s = st.shops[i];
    for (const k of ['level', 'staff', 'queue', 'progress', 'sold', 'spawn', 'happy', 'tipCd']) if (!Number.isFinite(s[k]) || s[k] < 0) return false;
    if (s.happy > 1) return false;
    if (!Array.isArray(s.tracks) || s.tracks.length !== 3 || !s.tracks.every(v => Number.isInteger(v) && v >= 0 && v <= L.TRACK_MAX)) return false;
    if (!(s.price === 0 || s.price === 1 || s.price === 2)) return false;
    if (s.level !== (s.built ? 1 + s.tracks[0] + s.tracks[1] + s.tracks[2] : 0)) return false;
    if (!s.built && (s.staff !== 0 || s.tracks.some(v => v !== 0))) return false;
    if (s.built && (s.staff < 1 || s.staff > L.maxStaff(st, i))) return false;
    if (s.queue > L.maxQueue(st, i)) return false;
    if (s.built && L.SHOPS[i].district >= st.districts) return false;
  }
  return st.shops[0].built && st.shops[0].level >= 1;
}

function rich(m = 1e30) { const s = L.createState(); s.money = m; return s; }
function unlockAll(s) { s.districts = 4; }
function setTracks(s, i, q, a, sp) { const sh = s.shops[i]; sh.tracks = [q, a, sp]; sh.level = sh.built ? 1 + q + a + sp : 0; }
function buildFree(s, i) { s.shops[i].built = true; s.shops[i].staff = 1; setTracks(s, i, 0, 0, 0); }

// ---------------------------------------------------------------- API
function testApi() {
  eq(L.SAVE_KEY, 'stadtTycoon3dSave_v2', 'SAVE_KEY');
  eq(L.OFFLINE_CAP, 1800, 'OFFLINE_CAP');
  eq(L.OFFLINE_CAP_MAX, 1800, 'OFFLINE_CAP_MAX');
  eq(L.TRACK_MAX, 100, 'TRACK_MAX');
  eq(L.PERK_STEP, 25, 'PERK_STEP');
  eq(L.MAX_STAFF, 5, 'MAX_STAFF');
  eq(L.SHOPS.length, 12, 'SHOPS Anzahl');
  const ids = ['lemon', 'bakery', 'ice', 'pizza', 'flowers', 'books', 'cinema', 'tech', 'gym', 'hotel', 'mall', 'space'];
  const names = ['Limonadenstand', 'Bäckerei', 'Eisdiele', 'Pizzeria', 'Blumenladen', 'Buchladen', 'Kino', 'Elektronikmarkt', 'Fitnessstudio', 'Hotel', 'Kaufhaus', 'Raumfahrt-Shop'];
  const prods = ['Limonade', 'Brezel', 'Eis', 'Pizza', 'Blumen', 'Buch', 'Kinokarte', 'Kopfhörer', 'Training', 'Übernachtung', 'Einkaufstüte', 'Raketenmodell'];
  const colors = ['#f6c945', '#c8743a', '#ff8fc7', '#e63b2e', '#4cc35a', '#8a5a2b', '#7b3fe4', '#1e90ff', '#ff7a00', '#00b3a4', '#e0218a', '#2b3a8f'];
  ok(L.SHOPS.every((s, i) => s.id === ids[i] && s.name === names[i] && s.product === prods[i] && s.district === Math.floor(i / 3) && s.color === colors[i]), 'SHOPS ids/Namen/Produkte/district/Farben');
  ok(L.SHOPS.every(s => s.buildCost >= 0 && s.baseValue > 0 && s.serviceTime > 0 && s.costs.length === 3 && s.costs.every(c => c > 0)), 'SHOPS Felder gueltig');
  ok(L.SHOPS.every((s, i) => i === 0 || (s.buildCost > L.SHOPS[i - 1].buildCost && s.baseValue > L.SHOPS[i - 1].baseValue)), 'Baukosten/Werte steigend');
  ok(L.SHOPS.every(s => new Set(s.costs).size === 3), 'Wege je Laden unterschiedlich teuer');
  eq(L.DISTRICTS.length, 4, 'DISTRICTS Anzahl');
  const dn = ['Altstadt', 'Marktviertel', 'Neustadt', 'Hafen-City'];
  ok(L.DISTRICTS.every((d, i) => d.id === i && d.name === dn[i] && d.population > 0 && d.shops.join() === [3 * i, 3 * i + 1, 3 * i + 2].join()), 'DISTRICTS Felder');
  ok(L.DISTRICTS[0].unlockCost === 0 && L.DISTRICTS.every((d, i) => i === 0 || d.unlockCost > L.DISTRICTS[i - 1].unlockCost), 'DISTRICTS Kosten steigend');
  ok(L.TRACKS.map(t => t.id).join() === 'quality,attract,speed' && L.TRACKS.map(t => t.name).join() === 'Qualität,Schaufenster,Ausstattung' && L.TRACKS.every(t => typeof t.short === 'string' && t.short.length > 0), 'TRACKS');
  ok(L.TRACKS.every(t => t.growth >= 1.18 && t.growth <= 1.25), 'Wege-Kostenwachstum 1,18-1,25');
  ok(L.PERKS.length === 3 && L.PERKS.every(p => p.length === 4 && p.every(n => typeof n === 'string' && n.length > 0)), 'PERKS 3x4 Namen');
  ok(L.PRICE_MODES.map(p => p.id).join() === 'cheap,normal,premium' && L.PRICE_MODES.map(p => p.name).join() === 'Günstig,Normal,Premium', 'PRICE_MODES');
  ok(L.PROJECTS.map(p => p.id).join() === 'ads,bus,park,school,bank' && L.PROJECTS.every(p => p.max >= 1 && typeof p.name === 'string' && typeof p.short === 'string'), 'PROJECTS');
  const st = L.createState();
  ok(st.version === 2 && st.money === 0 && st.lifetime === 0 && st.districts === 1 && st.playTime === 0 && typeof st.lastSaved === 'number', 'createState Grundfelder');
  ok(L.PROJECTS.every(p => st.projects[p.id] === 0) && st.fest.left === 0 && st.fest.cooldown === 0, 'createState Projekte/Fest');
  ok(st.shops.length === 12 && st.shops[0].level === 1 && st.shops[0].staff === 1 && st.shops.slice(1).every(s => s.level === 0 && s.staff === 0), 'createState Laeden');
  ok(st.shops.every(s => s.tracks.join() === '0,0,0' && s.price === 1 && s.happy === 0.75), 'createState tracks/price/happy');
  ok(st.shops[0].spawn === 0.8, 'erster Kunde sofort (spawn 0,8)');
  ok(sane(st), 'createState sane');
  const fns = ['createState', 'population', 'arrivalRate', 'serviceTime', 'saleValue', 'maxQueue', 'buildCost', 'staffCost', 'maxStaff', 'districtCost', 'canBuild', 'build', 'shopUnlocked', 'hireStaff', 'unlockDistrict', 'canUnlockDistrict', 'districtRequirements',
    'tick', 'arrive', 'tapShop', 'shopIncome', 'incomePerSecond', 'customersPerSecond', 'applyOffline', 'serialize', 'deserialize', 'format', 'formatTime',
    'trackLevel', 'trackCost', 'maxTrackUpgrades', 'upgradeTrack', 'nextPerk', 'trackPreview', 'setPrice', 'happiness', 'projectLevel', 'projectCost', 'buyProject', 'projectEffect', 'projectPreview',
    'offlineEfficiency', 'offlineCap', 'festCost', 'startFest', 'festState', 'capacity', 'happyTrend', 'happyEquilibrium', 'priceAdvice'];
  const missing = fns.filter(f => typeof L[f] !== 'function');
  ok(missing.length === 0, 'alle API-Funktionen vorhanden ' + missing.join(','));
  const gone = ['upgrade', 'upgradeCost', 'maxUpgrades', 'buyAds', 'adCost', 'adsMultiplier', 'MILESTONES', 'milestoneCount', 'nextMilestone', 'MAX_ADS'].filter(k => k in L);
  ok(gone.length === 0, 'alte API entfernt ' + gone.join(','));
  ok(L.population(st) > 0, 'population > 0');
  ok(L.arrivalRate(st, 0) > 0 && L.arrivalRate(st, 1) === 0, 'arrivalRate nur fuer gebaute Laeden');
  ok(L.maxQueue(st, 0) === 3 + st.shops[0].staff, 'maxQueue = 3 + staff');
  eq(L.maxStaff(st, 0), 5, 'maxStaff');
  ok(L.MAX_LEVEL === 301, 'Gesamtstufe max 301');
  ok(12 * L.ARRIVAL_MAX * L.WALK_TIME <= 60, 'max. ~60 Kunden unterwegs (Zustrom-Obergrenze)');
}

// ---------------------------------------------------------------- Wege
function testTracks() {
  const st = L.createState();
  ok(L.upgradeTrack(st, 0, 0) === null && st.money === 0, 'upgradeTrack ohne Geld null');
  ok(L.upgradeTrack(rich(), 1, 0) === null, 'upgradeTrack ungebaut null');
  const r0 = rich();
  ok([0, -1, NaN, 0.5].every(n => L.upgradeTrack(r0, 0, 0, n) === null) && r0.shops[0].level === 1, 'upgradeTrack n ungueltig null');
  ok([-1, 3, 1.5, NaN, '0', undefined].every(t => L.upgradeTrack(r0, 0, t) === null && L.trackCost(r0, 0, t) === Infinity && L.trackLevel(r0, 0, t) === 0 && L.nextPerk(r0, 0, t) === null && L.trackPreview(r0, 0, t) === null), 't ungueltig');
  ok(L.trackCost(st, 1, 0) === Infinity && L.maxTrackUpgrades(st, 1, 0) === 0, 'trackCost ungebaut Infinity');
  for (let t = 0; t < 3; t++) {
    const s = L.createState();
    const g = L.TRACKS[t].growth;
    const c1 = L.trackCost(s, 0, t, 1), c2 = L.trackCost(s, 0, t, 2), c5 = L.trackCost(s, 0, t, 5);
    ok(near(c1, L.SHOPS[0].costs[t]) && near(c2, c1 * (1 + g)) && near(c5, c1 * (g ** 5 - 1) / (g - 1)), `Weg ${t}: Kosten geometrisch`);
    s.money = c1;
    const r = L.upgradeTrack(s, 0, t, 1);
    ok(r && r.levels === 1 && near(r.cost, c1) && r.perk === null && s.money === 0 && L.trackLevel(s, 0, t) === 1 && s.shops[0].level === 2, `Weg ${t}: genau bezahlbar, level=2`);
    ok(near(L.trackCost(s, 0, t, 1), c1 * g), `Weg ${t}: naechste Stufe teurer`);
    const p = L.nextPerk(s, 0, t);
    ok(p && p.level === 25 && p.name === L.PERKS[t][0], `Weg ${t}: nextPerk`);
    s.money = 1e300;
    const r24 = L.upgradeTrack(s, 0, t, 23);
    ok(r24 && r24.perk === null && L.trackLevel(s, 0, t) === 24, `Weg ${t}: kein Bonus vor 25`);
    const pv = L.trackPreview(s, 0, t, 1);
    const r25 = L.upgradeTrack(s, 0, t, 1);
    ok(r25 && r25.perk === L.PERKS[t][0], `Weg ${t}: Bonus "${L.PERKS[t][0]}" bei 25`);
    const now = t === 0 ? L.saleValue(s, 0) : t === 1 ? L.arrivalRate(s, 0) : L.serviceTime(s, 0);
    ok(pv && pv.stat === ['value', 'arrival', 'time'][t] && near(pv.after, now), `Weg ${t}: trackPreview = Wert nach Kauf`);
    const r26 = L.upgradeTrack(s, 0, t, 60);
    ok(r26 && r26.perk === L.PERKS[t][2] && L.trackLevel(s, 0, t) === 85, `Weg ${t}: Mehrfachkauf meldet hoechsten neuen Bonus`);
    ok(L.trackCost(s, 0, t, 16) === Infinity && Number.isFinite(L.trackCost(s, 0, t, 15)), `Weg ${t}: max 100`);
    ok(L.maxTrackUpgrades(s, 0, t) === 15 && L.upgradeTrack(s, 0, t, 15).perk === L.PERKS[t][3], `Weg ${t}: bis 100, letzter Bonus`);
    ok(L.trackCost(s, 0, t, 1) === Infinity && L.upgradeTrack(s, 0, t, 1) === null && L.nextPerk(s, 0, t) === null && L.maxTrackUpgrades(s, 0, t) === 0, `Weg ${t}: am Maximum gesperrt`);
    ok(s.shops[0].level === 101 && sane(s), `Weg ${t}: level = 1 + Summe`);
  }
  // Wirkungen
  const s = rich();
  s.shops[0].happy = 0.5;
  const v0 = L.saleValue(s, 0), a0 = L.arrivalRate(s, 0), t0 = L.serviceTime(s, 0);
  L.upgradeTrack(s, 0, 0, 10);
  // (Zustrom steigt bei jeder Stufe minimal ueber die Einwohnerzahl)
  const popOnly = (a, b) => b >= a && b < a * 1.03;
  ok(L.saleValue(s, 0) > v0 * 1.5 && popOnly(a0, L.arrivalRate(s, 0)) && near(L.serviceTime(s, 0), t0), 'Qualitaet erhoeht saleValue');
  const v1 = L.saleValue(s, 0), a05 = L.arrivalRate(s, 0);
  L.upgradeTrack(s, 0, 1, 10);
  ok(L.arrivalRate(s, 0) > a05 * 1.2 && L.saleValue(s, 0) === v1 && near(L.serviceTime(s, 0), t0), 'Schaufenster erhoeht arrivalRate');
  const a1 = L.arrivalRate(s, 0);
  L.upgradeTrack(s, 0, 2, 10);
  ok(L.serviceTime(s, 0) < t0 / 1.3 && popOnly(a1, L.arrivalRate(s, 0)) && L.saleValue(s, 0) === v1, 'Ausstattung senkt serviceTime');
  // Bonus spuerbar
  const jump = t => { const x = L.createState(); const f = () => t === 0 ? L.saleValue(x, 0) : t === 2 ? 1 / L.serviceTime(x, 0) : 0; setTracks(x, 0, ...[0, 1, 2].map(k => k === t ? 24 : 0)); const b = f(); setTracks(x, 0, ...[0, 1, 2].map(k => k === t ? 25 : 0)); return f() / b; };
  ok(jump(0) >= 1.4 && jump(2) >= 1.4, `Bonus-Stufe deutlich spuerbar (Qualitaet x${jump(0).toFixed(2)}, Ausstattung x${jump(2).toFixed(2)})`);
  const mono = [];
  for (let t = 0; t < 3; t++) { const x = L.createState(); let prev = t === 2 ? Infinity : 0, okm = true; for (let lv = 0; lv <= 100; lv++) { setTracks(x, 0, t === 0 ? lv : 0, t === 1 ? lv : 0, t === 2 ? lv : 0); x.shops[0].happy = 0; const v = t === 0 ? L.saleValue(x, 0) : t === 1 ? L.arrivalRate(x, 0) : L.serviceTime(x, 0); if (t === 2 ? !(v < prev) : !(v > prev)) okm = false; prev = v; } mono.push(okm); }
  ok(mono.every(Boolean), 'Wirkungen streng monoton je Stufe');
  const x = L.createState(); setTracks(x, 0, 100, 100, 100);
  ok(L.saleValue(x, 0) / L.SHOPS[0].baseValue < 200 && L.SHOPS[0].serviceTime / L.serviceTime(x, 0) < 60, 'Wirkung bei 100 moderat (kein Explodieren)');
  // maxTrackUpgrades exakt
  let allExact = true;
  const rnd = mulberry(7);
  for (let k = 0; k < 400; k++) {
    const y = L.createState();
    const t = k % 3;
    setTracks(y, 0, Math.floor(rnd() * 101), Math.floor(rnd() * 101), Math.floor(rnd() * 101));
    y.money = Math.pow(10, rnd() * 25);
    const n = L.maxTrackUpgrades(y, 0, t);
    if (n > 0 && L.trackCost(y, 0, t, n) > y.money) allExact = false;
    if (L.trackCost(y, 0, t, n + 1) <= y.money) allExact = false;
    if (n > 0) { const r = L.upgradeTrack(y, 0, t, n); if (!r || y.money < 0 || !sane(y)) allExact = false; }
  }
  ok(allExact, 'maxTrackUpgrades exakt maximal (400 Zufallsfaelle)');
  // Kostenreihenfolge unterschiedlich je Laden
  const cheapestTrack = L.SHOPS.map(s => s.costs.indexOf(Math.min(...s.costs)));
  ok(new Set(cheapestTrack).size === 3, 'guenstigster Weg wechselt zwischen Laeden');
}

// ---------------------------------------------------------------- Bauen / Personal
function testBuildStaff() {
  const st = L.createState();
  ok(!L.canBuild(st, 1) && !L.build(st, 1), 'Bäckerei ohne Geld nicht baubar');
  ok(!L.canBuild(st, 3), 'Pizzeria gesperrt');
  ok(!L.canBuild(st, 0), 'Limonadenstand schon gebaut');
  ok([-1, 12, 1.5, NaN, undefined].every(i => !L.canBuild(rich(), i) && L.buildCost(st, i) === Infinity), 'Index ungueltig');
  const b = rich(L.SHOPS[1].buildCost);
  ok(L.canBuild(b, 1) && L.build(b, 1) && b.shops[1].level === 1 && b.shops[1].staff === 1 && b.money === 0 && b.shops[1].tracks.join() === '0,0,0' && b.shops[1].price === 1, 'build Bäckerei');
  ok(!L.build(b, 1), 'build doppelt false');
  const h = rich(1e40);
  let hires = 0;
  const costs = [];
  for (;;) { const c = L.staffCost(h, 0); const q = L.maxQueue(h, 0); if (!L.hireStaff(h, 0)) break; costs.push(c); hires++; if (L.maxQueue(h, 0) !== q + 1) hires = -99; }
  ok(h.shops[0].staff === 5 && hires === 4 && L.staffCost(h, 0) === Infinity, 'hireStaff bis 5, je +1 Schlangenplatz');
  ok(costs.every((c, k) => k === 0 || c >= costs[k - 1] * 3), 'Mitarbeiterkosten steil');
  const h1 = L.createState();
  const cap1 = L.capacity(h1, 0);
  h1.shops[0].staff = 3;
  ok(near(L.capacity(h1, 0), cap1 * 3), 'Mitarbeiter bedienen parallel');
  const h2 = L.createState();
  h2.money = L.staffCost(h2, 0) - 0.01;
  ok(!L.hireStaff(h2, 0) && h2.shops[0].staff === 1, 'hireStaff ohne Geld false');
  ok(L.staffCost(h2, 1) === Infinity && !L.hireStaff(rich(), 1), 'staffCost ungebaut Infinity');
}

// ---------------------------------------------------------------- Preise
function runReal(st, seconds, dt = 0.2, onStep) {
  let t = 0;
  const m0 = st.lifetime;
  while (t < seconds) {
    t += dt;
    for (const ev of L.tick(st, dt)) if (ev.type === 'spawn') L.arrive(st, ev.shop);
    if (onStep) onStep(st, t);
  }
  return st.lifetime - m0;
}

function testPrice() {
  const s = L.createState();
  ok(!L.setPrice(s, 0, 3) && !L.setPrice(s, 0, -1) && !L.setPrice(s, 0, 1.5) && !L.setPrice(s, 0, '2') && !L.setPrice(s, 1, 2) && s.shops[0].price === 1, 'setPrice ungueltig false');
  const v = L.saleValue(s, 0), a = L.arrivalRate(s, 0);
  ok(L.setPrice(s, 0, 2) && s.shops[0].price === 2 && s.money === 0, 'setPrice kostenlos');
  ok(near(L.saleValue(s, 0), v * L.PRICE_MODES[2].value) && L.arrivalRate(s, 0) < a, 'Premium: Wert hoeher, Zustrom niedriger');
  L.setPrice(s, 0, 0);
  ok(near(L.saleValue(s, 0), v * L.PRICE_MODES[0].value) && L.arrivalRate(s, 0) > a, 'Guenstig: Wert niedriger, Zustrom hoeher');
  const P = L.PRICE_MODES;
  ok(P[0].value < 1 && P[0].arrival > 1 && P[0].gain > 1 && P[2].value > 1 && P[2].arrival < 1 && P[2].loss > 1 && P[1].value === 1 && P[1].arrival === 1, 'Faktoren wie spezifiziert');
  // Zufriedenheit: Guenstig steigt leichter, Premium sinkt staerker
  const g = [0, 1, 2].map(m => { const x = L.createState(); x.shops[0].spawn = 0; L.setPrice(x, 0, m); x.shops[0].happy = 0.5; L.arrive(x, 0); for (let k = 0; k < 40 && x.shops[0].sold === 0; k++) L.tick(x, 0.1); return x.shops[0].happy; });
  ok(g[0] > g[1] && g[1] > g[2], 'Zufriedenheit nach Bedienung: Guenstig > Normal > Premium');
  const lo = [0, 1, 2].map(m => { const x = L.createState(); L.setPrice(x, 0, m); x.shops[0].queue = L.maxQueue(x, 0); x.shops[0].happy = 0.5; L.arrive(x, 0); return x.shops[0].happy; });
  ok(lo[2] < lo[1] && lo[1] < lo[0], 'Abweisung: Premium verliert am meisten');
  // Situativ: Kundenueberschuss -> Premium
  const over = () => { const x = L.createState(); setTracks(x, 0, 0, 60, 0); x.shops[0].happy = 0.75; return x; };
  const adv1 = L.priceAdvice(over(), 0);
  const inc = [0, 1, 2].map(m => { const x = over(); L.setPrice(x, 0, m); runReal(x, 1200); return runReal(x, 1200); });
  info(`Kundenueberschuss (20 min eingeschwungen): Guenstig ${inc[0].toFixed(0)} / Normal ${inc[1].toFixed(0)} / Premium ${inc[2].toFixed(0)}; Tipp ${adv1.best}`);
  ok(inc[2] > inc[1] * 1.2 && inc[2] > inc[0] && adv1.best === 2, 'Laden mit Kundenueberschuss: Premium lohnt sich');
  // leere Schlange -> Guenstig
  const empty = () => { const x = L.createState(); setTracks(x, 0, 0, 0, 40); x.shops[0].staff = 3; x.shops[0].happy = 0.75; return x; };
  const adv2 = L.priceAdvice(empty(), 0);
  const inc2 = [0, 1, 2].map(m => { const x = empty(); L.setPrice(x, 0, m); runReal(x, 1200); return runReal(x, 1200); });
  info(`Leere Schlange (20 min eingeschwungen): Guenstig ${inc2[0].toFixed(0)} / Normal ${inc2[1].toFixed(0)} / Premium ${inc2[2].toFixed(0)}; Tipp ${adv2.best}`);
  ok(inc2[0] > inc2[1] * 1.05 && inc2[0] > inc2[2] && adv2.best === 0, 'Laden mit leerer Schlange: Guenstig lohnt sich');
  ok(L.priceAdvice(L.createState(), 1) === null, 'priceAdvice ungebaut null');
}

// ---------------------------------------------------------------- Zufriedenheit
function testHappy() {
  const s = L.createState();
  ok(L.happiness(s, 0) === 0.75 && L.happiness(s, 99) === 0, 'happiness Start 0,75');
  s.shops[0].queue = L.maxQueue(s, 0);
  const h0 = s.shops[0].happy;
  ok(!L.arrive(s, 0) && s.shops[0].happy < h0, 'Abweisung senkt Zufriedenheit');
  const w = L.createState(); w.shops[0].spawn = 0; w.shops[0].queue = L.maxQueue(w, 0); w.shops[0].happy = 0.6;
  w.shops[0].progress = -1e9; // niemand wird fertig
  L.tick(w, 1);
  ok(w.shops[0].happy < 0.6, 'lange Wartezeit senkt Zufriedenheit');
  const b = L.createState(); b.shops[0].spawn = 0; b.shops[0].happy = 0.6; L.arrive(b, 0);
  for (let k = 0; k < 40 && b.shops[0].sold === 0; k++) L.tick(b, 0.1);
  ok(b.shops[0].happy > 0.6 && b.shops[0].sold === 1, 'zuegige Bedienung erhoeht Zufriedenheit');
  const d = L.createState(); d.shops[0].spawn = 0; d.shops[0].happy = 0;
  for (let k = 0; k < 100; k++) L.tick(d, 1);
  const d1 = L.createState(); d1.shops[0].spawn = 0; d1.shops[0].happy = 1;
  for (let k = 0; k < 100; k++) L.tick(d1, 1);
  ok(d.shops[0].happy > 0.1 && d1.shops[0].happy < 0.95, 'driftet zum Grundwert');
  const pk = L.createState(); pk.shops[0].spawn = 0; pk.projects.park = 5; pk.shops[0].happy = 0.6;
  const np = L.createState(); np.shops[0].spawn = 0; np.shops[0].happy = 0.6;
  for (let k = 0; k < 300; k++) { L.tick(pk, 1); L.tick(np, 1); }
  ok(pk.shops[0].happy > np.shops[0].happy + 0.05 && L.projectEffect(pk, 'park') > L.projectEffect(np, 'park'), 'Stadtpark hebt Grundwert');
  const x = L.createState(); x.shops[0].happy = 0; const r0 = L.arrivalRate(x, 0); x.shops[0].happy = 1; const r1 = L.arrivalRate(x, 0);
  // (0,5 + happy) wirkt vor der weichen Saettigung: unten fast x3, nahe der Obergrenze weniger
  ok(r1 / r0 > 2.4 && r1 / r0 <= 3 + 1e-9, `Zustrom ~ (0,5 + happy) vor Saettigung (x${(r1 / r0).toFixed(2)})`);
  // Grenzen
  const e = L.createState(); e.shops[0].happy = 0.01; e.shops[0].queue = L.maxQueue(e, 0);
  for (let k = 0; k < 200; k++) L.arrive(e, 0);
  ok(e.shops[0].happy === 0, 'Zufriedenheit nicht unter 0');
  const u = L.createState(); u.shops[0].happy = 0.999; setTracks(u, 0, 0, 0, 100); u.shops[0].staff = 5;
  for (let k = 0; k < 500; k++) { L.arrive(u, 0); L.tick(u, 0.05); }
  ok(u.shops[0].happy <= 1 && u.shops[0].happy >= 0, 'Zufriedenheit nicht ueber 1');
  // Fest: sinkt nicht
  const f = L.createState(); f.money = 1e6; f.shops[0].queue = L.maxQueue(f, 0); f.shops[0].happy = 0.5;
  L.startFest(f);
  L.arrive(f, 0);
  ok(f.shops[0].happy === 0.5, 'waehrend Fest keine Abnahme durch Abweisung');
  // deterministisch
  const run = () => { const y = L.createState(); setTracks(y, 0, 0, 50, 0); runReal(y, 300); return y.shops[0].happy; };
  ok(run() === run(), 'Zufriedenheit deterministisch');
  // Trend-Funktion passt zur Richtung
  const t1 = L.createState(); setTracks(t1, 0, 0, 80, 0); t1.shops[0].happy = 0.9;
  ok(L.happyTrend(t1, 0) < 0, 'happyTrend negativ bei Ueberlast');
  const t2 = L.createState(); t2.shops[0].happy = 0.3;
  ok(L.happyTrend(t2, 0) > 0, 'happyTrend positiv bei zuegiger Bedienung');
  const eqh = L.happyEquilibrium(t1, 0, 1);
  ok(eqh >= 0 && eqh <= 1 && t1.shops[0].happy === 0.9 && t1.shops[0].price === 1, 'happyEquilibrium in [0,1], ohne Seiteneffekt');
}

// ---------------------------------------------------------------- Projekte
function testProjects() {
  const s = L.createState();
  ok(L.PROJECTS.every(p => L.projectLevel(s, p.id) === 0 && L.projectCost(s, p.id) > 0 && !L.buyProject(s, p.id)), 'Projekte ohne Geld nicht');
  ok(L.projectCost(s, 'x') === Infinity && !L.buyProject(rich(), 'x') && L.projectLevel(s, '__proto__') === 0 && L.projectPreview(s, 'toString') === null && L.projectEffect(s, 'constructor') === 0, 'unbekanntes Projekt');
  ok(L.PROJECTS.every(p => L.projectCost(s, p.id) >= 1000), 'Projekte teuer');
  for (const p of L.PROJECTS) {
    const r = L.createState();
    const c = L.projectCost(r, p.id);
    r.money = c;
    const pv = L.projectPreview(r, p.id);
    ok(L.buyProject(r, p.id) && r.money === 0 && L.projectLevel(r, p.id) === 1 && near(L.projectEffect(r, p.id), pv.after) && pv.after > pv.before && L.projectCost(r, p.id) > c * 2, `Projekt ${p.id} kaufen`);
    r.money = 1e300;
    while (L.buyProject(r, p.id));
    ok(L.projectLevel(r, p.id) === p.max && L.projectCost(r, p.id) === Infinity && L.projectPreview(r, p.id).after === L.projectPreview(r, p.id).before, `Projekt ${p.id} begrenzt auf ${p.max}`);
  }
  const a = L.createState(); const ra = L.arrivalRate(a, 0); a.projects.ads = 3;
  ok(L.arrivalRate(a, 0) > ra, 'Stadtwerbung: mehr Kunden');
  const b = L.createState(); const pb = L.population(b); b.projects.bus = 2;
  ok(L.population(b) > pb && L.arrivalRate(b, 0) > ra, 'Buslinie: mehr Einwohner/Kunden');
  const sc = L.createState(); const cs = L.capacity(sc, 0); sc.projects.school = 2;
  ok(L.capacity(sc, 0) > cs, 'Berufsschule: schneller');
  const bk = L.createState();
  ok(near(L.offlineEfficiency(bk), 0.3) && L.offlineCap(bk) === 30 * 60, 'Sparkasse 0: 30 %, 30 min');
  bk.projects.bank = L.PROJECTS.find(p => p.id === 'bank').max;
  ok(near(L.offlineEfficiency(bk), 0.8) && near(L.offlineCap(bk), 30 * 60), 'Sparkasse max: 80 %, weiter 30 min');
  // Populationsfaktor mit Exponent < 1
  const p1 = L.createState(); const r1 = L.arrivalRate(p1, 0); p1.projects.bus = 10; p1.shops[0].happy = 0.75;
  ok(L.arrivalRate(p1, 0) / r1 < L.population(p1) / L.population(L.createState()), 'Einwohner wirken mit Exponent < 1');
}

// ---------------------------------------------------------------- Stadtfest
function testFest() {
  const s = L.createState();
  const fs = L.festState(s);
  ok(fs.active === false && fs.left === 0 && fs.cooldown === 0 && fs.ready === true && fs.cost >= L.FEST_MIN_COST, 'festState Start');
  ok(!L.startFest(s) && s.fest.left === 0, 'Fest ohne Geld nicht');
  const r = L.createState(); setTracks(r, 0, 60, 30, 30);
  ok(near(L.festCost(r), Math.max(L.FEST_MIN_COST, L.incomePerSecond(r) * L.FEST_INCOME_SECONDS)) && L.FEST_INCOME_SECONDS >= 20 && L.FEST_INCOME_SECONDS <= 60, 'festCost ~ 30-60 s Einnahmen');
  const v0f = L.saleValue(r, 0);
  r.shops[0].happy = 0.2;
  r.money = L.festCost(r);
  const a0b = L.arrivalRate(r, 0);
  ok(L.startFest(r) && r.money === 0 && r.fest.left === L.FEST_DURATION, 'Fest starten');
  ok(L.arrivalRate(r, 0) > a0b * 1.4 && L.festState(r).active && !L.festState(r).ready, 'Fest: Zustrom ~x2');
  ok(near(L.saleValue(r, 0), v0f * L.FEST_VALUE) && L.arrivalRate(r, 0) <= L.ARRIVAL_MAX * L.FEST_CAP, 'Fest: Festpreise, Zustrom-Obergrenze');
  ok(L.FEST_DURATION >= 60 && L.FEST_DURATION <= 120 && L.FEST_COOLDOWN >= 900, 'Dauer ~90 s, Abklingzeit ~20 min');
  r.money = 1e30;
  ok(!L.startFest(r), 'kein zweites Fest waehrend aktiv');
  let endEv = 0, endAt = -1;
  for (let k = 1; k <= 1000; k++) { const ev = L.tick(r, 0.1); for (const e of ev) if (e.type === 'fest' && e.active === false) { endEv++; endAt = k * 0.1; } }
  ok(endEv === 1 && Math.abs(endAt - L.FEST_DURATION) < 0.15 && !L.festState(r).active, `Fest-Ende-Event nach ${endAt.toFixed(1)} s`);
  ok(!L.startFest(r) && L.festState(r).cooldown > L.FEST_COOLDOWN - 20 && !L.festState(r).ready, 'Abklingzeit laeuft');
  for (let k = 0; k < L.FEST_COOLDOWN + 10; k++) L.tick(r, 1);
  ok(L.festState(r).ready && L.festState(r).cooldown === 0 && L.startFest(r), 'nach Abklingzeit wieder bereit');
  const o = L.createState(); o.money = 1e6; L.startFest(o);
  L.applyOffline(o, 300);
  ok(o.fest.left === 0 && near(o.fest.cooldown, L.FEST_DURATION + L.FEST_COOLDOWN - 300), 'offline: Fest beendet, Abklingzeit reduziert');
  L.applyOffline(o, 1e6);
  ok(o.fest.cooldown === 0 && L.festState(o).ready, 'offline: Abklingzeit abgelaufen');
  // Kosten waehrend Fest unveraendert (ohne Fest-Bonus berechnet)
  const c = L.createState(); setTracks(c, 0, 50, 20, 20); const fc = L.festCost(c); c.money = fc * 2; L.startFest(c);
  ok(near(L.festCost(c), fc), 'festCost ohne Fest-Bonus');
}

// ---------------------------------------------------------------- Stadtteile
function testDistricts() {
  const s = rich(1e30);
  const r = L.districtRequirements(s);
  ok(r && r.district === 1 && r.cost === L.districtCost(s) && r.items.length >= 4 && r.items.every(x => typeof x.text === 'string' && typeof x.have === 'number' && typeof x.need === 'number' && typeof x.done === 'boolean'), 'districtRequirements Form');
  ok(!L.canUnlockDistrict(s) && !L.unlockDistrict(s) && s.districts === 1, 'trotz Geld nicht freischaltbar ohne Kriterien');
  L.build(s, 1); L.build(s, 2);
  ok(!L.unlockDistrict(s), 'nur gebaut reicht nicht');
  const need = L.DISTRICTS[1].req.level;
  for (const i of [0, 1, 2]) setTracks(s, i, need, 0, 0);
  const lowest = L.districtRequirements(s).items.find(x => /Stufe/.test(x.text));
  ok(lowest && lowest.done, 'Stufen-Kriterium erfuellt');
  const pop = L.districtRequirements(s).items.find(x => x.text === 'Einwohner');
  if (!pop.done) for (const i of [0, 1, 2]) setTracks(s, i, need, 40, 40);
  ok(L.canUnlockDistrict(s), 'alle Kriterien erfuellt');
  const poor = JSON.parse(JSON.stringify(s)); poor.money = L.districtCost(s) - 1;
  ok(!L.canUnlockDistrict(poor) && L.districtRequirements(poor).items.find(x => x.text === 'Geld').done === false, 'Geld-Kriterium');
  const m0 = s.money;
  ok(L.unlockDistrict(s) && s.districts === 2 && near(s.money, m0 - L.DISTRICTS[1].unlockCost), 'Marktviertel freischalten');
  ok(L.canBuild(s, 3) && !L.canBuild(s, 6), 'Reihenfolge: Neustadt noch gesperrt');
  for (const i of [3, 4, 5]) { L.build(s, i); setTracks(s, i, 100, 100, 100); }
  const r2 = L.districtRequirements(s);
  const busItem = r2.items.find(x => /Buslinie/.test(x.text));
  ok(busItem && !busItem.done && !L.unlockDistrict(s), 'Neustadt braucht Buslinie');
  s.projects.bus = L.DISTRICTS[2].req.projects.bus;
  ok(L.unlockDistrict(s) && s.districts === 3, 'Neustadt freischalten');
  for (const i of [6, 7, 8]) { L.build(s, i); setTracks(s, i, 100, 100, 100); }
  ok(!L.unlockDistrict(s), 'Hafen-City braucht Projekte');
  for (const id in L.DISTRICTS[3].req.projects) s.projects[id] = L.DISTRICTS[3].req.projects[id];
  ok(L.unlockDistrict(s) && s.districts === 4, 'Hafen-City freischalten');
  ok(L.districtRequirements(s) === null && L.districtCost(s) === Infinity && !L.canUnlockDistrict(s) && !L.unlockDistrict(s), 'kein 5. Stadtteil');
  ok(L.canBuild(s, 11) && L.build(s, 11) && sane(s), 'Raumfahrt-Shop baubar');
  ok(L.DISTRICTS.slice(2).every(d => Object.keys(d.req.projects).length >= 1), 'spaetere Stadtteile brauchen Stadtprojekte');
  const p0 = L.population(L.createState()), q = L.createState(); q.districts = 2;
  ok(L.population(q) > p0, 'Stadtteil erhoeht Einwohner');
}

// ---------------------------------------------------------------- Tick
function testTick() {
  const st = L.createState();
  st.shops[0].spawn = 0;
  ok(L.tick(st, 0).length === 0 && L.tick(st, -1).length === 0 && L.tick(st, NaN).length === 0 && L.tick(st, Infinity).length === 0, 'tick ungueltiges dt -> keine Events');
  ok(st.shops[0].spawn === 0 && st.money === 0 && st.playTime === 0, 'tick ungueltiges dt -> keine Aenderung');
  let spawns = 0, expect = 0;
  for (let k = 0; k < 1000; k++) { expect += L.arrivalRate(st, 0) * 0.1; spawns += L.tick(st, 0.1).filter(e => e.type === 'spawn' && e.shop === 0).length; }
  ok(Math.abs(spawns - expect) <= 1, `spawn-Rate passt (${spawns} vs ${expect.toFixed(1)})`);
  ok(st.money === 0 && near(st.playTime, 100), 'spawn bringt kein Geld, playTime zaehlt');
  const s = L.createState();
  s.shops[0].spawn = 0;
  const mq = L.maxQueue(s, 0);
  let acc = 0;
  for (let k = 0; k < mq + 3; k++) if (L.arrive(s, 0)) acc++;
  ok(acc === mq && s.shops[0].queue === mq, 'arrive bis maxQueue');
  ok(!L.arrive(s, 1) && !L.arrive(s, -1) && !L.arrive(s, 12), 'arrive ungebaut/ungueltig false');
  const st0 = L.serviceTime(s, 0);
  let ev = L.tick(s, st0 * 0.25);
  ok(ev.filter(e => e.type === 'sale').length === 0 && near(s.shops[0].progress, st0 * 0.25), 'progress waechst');
  s.shops[0].staff = 5;
  setTracks(s, 0, 0, 0, 60);
  const st1 = L.serviceTime(s, 0);
  s.shops[0].progress = 0;
  ev = L.tick(s, 1);
  const sales = ev.filter(e => e.type === 'sale');
  const expected = Math.min(mq, Math.floor(5 / st1 + 1e-9));
  ok(sales.length === expected && sales.length > 1, `Mehrfachverkaeufe pro tick (${sales.length})`);
  ok(sales.every(e => e.shop === 0 && near(e.amount, L.saleValue(s, 0))) && near(s.money, sales.length * L.saleValue(s, 0)), 'sale-Betraege gutgeschrieben');
  ok(s.shops[0].sold === sales.length && near(s.lifetime, s.money), 'sold/lifetime');
  ok(s.shops[0].queue === mq - sales.length, 'queue verringert');
  const c = L.createState();
  c.shops[0].spawn = 0;
  L.arrive(c, 0);
  L.tick(c, 1000);
  ok(c.shops[0].sold <= 1 && c.money <= L.saleValue(c, 0) + 1e-9 && c.playTime === 1, 'grosses dt auf 1 s gekappt');
  const e = L.createState();
  e.shops[0].spawn = 0;
  L.tick(e, 0.5);
  ok(e.shops[0].progress === 0, 'kein progress ohne queue');
  // incomePerSecond stimmt mit echter Simulation ueberein
  const x = L.createState(); setTracks(x, 0, 20, 10, 10);
  for (let k = 0; k < 3000; k++) for (const ev2 of L.tick(x, 0.2)) if (ev2.type === 'spawn') L.arrive(x, ev2.shop);
  const exp = L.incomePerSecond(x) * 600;
  const real = runReal(x, 600);
  ok(Math.abs(real - exp) / exp < 0.15, `incomePerSecond ~ echte Einnahmen (${real.toFixed(0)} vs ${exp.toFixed(0)})`);
  const y = L.createState();
  ok(near(L.incomePerSecond(y), Math.min(L.arrivalRate(y, 0), L.capacity(y, 0)) * L.saleValue(y, 0)), 'incomePerSecond Formel');
  ok(near(L.customersPerSecond(y), L.arrivalRate(y, 0)), 'customersPerSecond');
}

// ---------------------------------------------------------------- Antippen
function testTap() {
  const s = L.createState();
  s.shops[0].spawn = 0;
  const t = L.tapShop(s, 0);
  ok(t.boosted === false && near(t.tip, L.saleValue(s, 0) * L.TIP_FACTOR) && near(s.money, t.tip) && t.tip > 0, 'Trinkgeld bei leerer Schlange');
  const t2 = L.tapShop(s, 0);
  ok(t2.tip === 0 && t2.boosted === false, 'Abklingzeit');
  L.tick(s, L.TAP_COOLDOWN);
  ok(L.tapShop(s, 0).tip > 0, 'Trinkgeld nach Abklingzeit wieder');
  L.tick(s, L.TAP_COOLDOWN);
  L.arrive(s, 0); L.arrive(s, 0);
  const p0 = s.shops[0].progress;
  const b = L.tapShop(s, 0);
  ok(b.boosted && b.tip === 0 && s.shops[0].progress > p0, 'tap beschleunigt');
  const st = L.serviceTime(s, 0);
  for (let k = 0; k < 50; k++) { L.tick(s, 0.0001); s.shops[0].tipCd = 0; L.tapShop(s, 0); }
  ok(s.shops[0].progress <= st + 1e-9, 'tap nie mehr als aktueller Kunde');
  ok(L.tapShop(s, 3).boosted === false && L.tapShop(s, 3).tip === 0 && L.tapShop(s, -1).tip === 0, 'tap ungebaut');
  const scen = [
    ['Start', () => L.createState()],
    ['Ueberlast', () => { const x = L.createState(); setTracks(x, 0, 10, 50, 0); return x; }],
    ['leer', () => { const x = L.createState(); setTracks(x, 0, 10, 0, 40); x.shops[0].staff = 2; return x; }]
  ];
  for (const [name, mk] of scen) {
    const honest = mk(), spam = mk();
    const a = runReal(honest, 600, 0.1);
    const b2 = runReal(spam, 600, 0.1, x => { for (let q = 0; q < 2; q++) L.tapShop(x, 0); });
    info(`Tap-Spam 20/s ueber 10 min (${name}): ${b2.toFixed(1)} vs ehrlich ${a.toFixed(1)} (Faktor ${(b2 / a).toFixed(2)})`);
    ok(b2 >= a && b2 <= a * 1.4, `Tap-Spam hoechstens x1,4 (${name})`);
  }
}

// ---------------------------------------------------------------- Offline
function testOffline() {
  const s = L.createState();
  setTracks(s, 0, 30, 10, 10);
  s.shops[0].queue = 3; s.shops[0].progress = 0.2; s.shops[0].spawn = 0.7; s.shops[0].tipCd = 0.5;
  const ips = L.incomePerSecond(s);
  ok(ips > 0, 'incomePerSecond > 0');
  const m = L.applyOffline(s, 100);
  ok(near(m, ips * 100 * 0.3) && near(s.money, m) && near(s.lifetime, m), 'Offline 30 %');
  ok(s.shops[0].queue === 0 && s.shops[0].progress === 0 && s.shops[0].spawn === 0 && s.shops[0].tipCd === 0, 'Offline setzt queue/progress/spawn zurueck');
  const s2 = L.createState();
  ok(near(L.applyOffline(s2, 1e9), L.incomePerSecond(s2) * L.OFFLINE_CAP * 0.3), 'Offline gekappt auf 30 min');
  const s2b = L.createState(); const ips2 = L.incomePerSecond(s2b);
  ok(near(L.applyOffline(s2b, 3 * 24 * 3600), ips2 * 30 * 60 * 0.3), 'Offline 3 Tage = 30 min');
  const s3 = L.createState(); s3.projects.bank = 5;
  ok(near(L.applyOffline(s3, 1e9), L.incomePerSecond(s3) * 30 * 60 * 0.8), 'Sparkasse max: 30 min, 80 %');
  const s4 = L.createState(); s4.projects.bank = 2;
  ok(near(L.applyOffline(s4, 1200), L.incomePerSecond(s4) * 1200 * L.offlineEfficiency(s4)) && L.offlineEfficiency(s4) > 0.3 && L.offlineEfficiency(s4) < 0.8, 'Sparkasse Zwischenstufe');
  ok(L.applyOffline(L.createState(), -5) === 0 && L.applyOffline(L.createState(), NaN) === 0 && L.applyOffline(L.createState(), Infinity) === 0, 'Offline ungueltige Sekunden 0');
  const f = L.createState(); f.money = 1e9; const before = L.incomePerSecond(f); L.startFest(f);
  const during = L.incomePerSecond(f); const got = L.applyOffline(f, 100);
  ok(during > before && near(got, before * 100 * 0.3, 1e-6) && f.fest.left === 0, 'Offline ohne Fest-Bonus');
  ok(L.createState().playTime === 0 && (() => { const p = L.createState(); L.applyOffline(p, 1000); return p.playTime === 0; })(), 'Offline zaehlt keine Spielzeit');
}

// ---------------------------------------------------------------- Speichern
function testSerialize() {
  const s = rich(1e9);
  s.districts = 2;
  L.build(s, 1); L.build(s, 3); L.upgradeTrack(s, 0, 0, 20); L.upgradeTrack(s, 0, 1, 7); L.upgradeTrack(s, 3, 2, 3); L.hireStaff(s, 0);
  L.setPrice(s, 1, 2); s.shops[1].happy = 0.33; s.projects.ads = 2; s.projects.bank = 1; s.playTime = 1234.5;
  L.startFest(s); L.tick(s, 0.5);
  s.shops[0].queue = 3; s.shops[0].sold = 42; s.lifetime = 2e9;
  const raw = L.serialize(s);
  ok(typeof raw === 'string' && JSON.parse(raw).version === 2, 'serialize string v2');
  const d = L.deserialize(raw);
  ok(d && d.money === s.money && d.lifetime === s.lifetime && d.districts === 2 && d.shops[0].tracks.join() === '20,7,0' && d.shops[0].level === 28 && d.shops[0].staff === 2 && d.shops[3].level === 4 && d.shops[0].sold === 42, 'Roundtrip Laeden');
  ok(d.shops[1].price === 2 && near(d.shops[1].happy, s.shops[1].happy) && d.projects.ads === 2 && d.projects.bank === 1 && near(d.playTime, s.playTime) && near(d.fest.left, s.fest.left) && near(d.fest.cooldown, s.fest.cooldown), 'Roundtrip Preis/Zufriedenheit/Projekte/Fest/playTime');
  ok(d.shops.every(x => x.queue === 0 && x.progress === 0 && x.spawn === 0), 'queue/progress/spawn nach Laden 0');
  ok(sane(d) && L.serialize(d).length > 0, 'Roundtrip sane');
  const bad = ['', '{', 'null', '42', '"x"', '[]', 'true', '{"version":3}', '{"version":"2"}', undefined, null, '{"__proto__":{"x":1}}'];
  ok(bad.every(b => L.deserialize(b) === null), 'kaputte Eingaben -> null');
  const v1 = JSON.stringify({ version: 1, money: 100, lifetime: 100, districts: 2, ads: 1, shops: [{ level: 50, staff: 2 }], lastSaved: 0 });
  ok(L.deserialize(v1) === null, 'v1-Spielstand -> null');
  const evil = L.deserialize(JSON.stringify({ version: 2, money: -5, lifetime: 'x', districts: 99, playTime: -1, projects: { ads: 99, bus: -2, park: 2.7, school: 'x', bank: 1e9 }, fest: { left: 1e9, cooldown: -5 },
    shops: [{ built: true, tracks: [-1, 1e9, 2.5], staff: 99, price: 7, happy: 3 }, { built: true, tracks: [100, 100, 100], staff: 0, price: -1, happy: -1 }, 'x', null, { built: 'yes', tracks: [NaN, 5, 5] }], lastSaved: 1e20 }));
  ok(evil && sane(evil) && evil.money === 0 && evil.districts === 4 && evil.playTime === 0, 'boesartige Grundwerte korrigiert');
  ok(evil.shops[0].tracks.join() === '0,100,2' && evil.shops[0].level === 103 && evil.shops[0].staff === 5 && evil.shops[0].price === 2 && evil.shops[0].happy === 1, 'boesartige Ladenwerte gekappt, level neu berechnet');
  ok(evil.shops[1].level === 301 && evil.shops[1].staff === 1 && evil.shops[1].price === 0 && evil.shops[1].happy === 0 && evil.shops[4].built === false && evil.shops[4].level === 0 && evil.lastSaved <= Date.now(), 'weitere Werte gekappt');
  ok(evil.projects.ads === 10 && evil.projects.bus === 0 && evil.projects.park === 2 && evil.projects.school === 0 && evil.projects.bank === 5, 'Projekte gekappt');
  ok(evil.fest.left === L.FEST_DURATION && evil.fest.cooldown === L.FEST_DURATION, 'Fest-Werte begrenzt');
  const lockedRaw = { version: 2, money: 10, lifetime: 10, districts: 1, shops: L.SHOPS.map(() => ({ built: true, tracks: [5, 5, 5], staff: 2, queue: 9, progress: 9, sold: 1 })), lastSaved: 0 };
  const locked = L.deserialize(JSON.stringify(lockedRaw));
  ok(locked && locked.shops.slice(3).every(x => x.level === 0 && x.staff === 0 && x.tracks.join() === '0,0,0' && !x.built) && locked.shops[2].level === 16 && sane(locked), 'Laden in gesperrtem Stadtteil entfernt');
  const few = L.deserialize(JSON.stringify({ version: 2, money: 1e400, districts: 2.7, shops: [{ built: false }] }));
  ok(few && few.shops.length === 12 && few.shops[0].level === 1 && few.shops[0].built && few.districts === 2 && few.money === 0 && sane(few), 'fehlende Laeden/Infinity korrigiert, Limonadenstand immer gebaut');
  const strs = L.deserialize(JSON.stringify({ version: 2, money: '100', districts: '3', shops: [{ built: true, tracks: ['50', 3, 3], staff: '3' }] }));
  ok(strs && strs.money === 0 && strs.districts === 1 && strs.shops[0].tracks.join() === '0,3,3' && strs.shops[0].staff === 1, 'Strings statt Zahlen abgelehnt');
  const proto = L.deserialize('{"version":2,"__proto__":{"money":5},"projects":{"__proto__":{"ads":5}},"shops":[{"__proto__":{"built":true}},{"__proto__":{"built":true,"tracks":[9,9,9]}}]}');
  ok(proto && sane(proto) && proto.money === 0 && proto.projects.ads === 0 && proto.shops[1].built === false && ({}).money === undefined && ({}).built === undefined, 'Prototype-Pollution wirkungslos');
  const obj = L.deserialize({ version: 2, money: 7 });
  ok(obj && obj.money === 7, 'deserialize akzeptiert Objekt');
}

// ---------------------------------------------------------------- Format
function testFormat() {
  const f = L.format;
  eq(f(0), '0', 'format 0'); eq(f(999), '999', 'format 999'); eq(f(999.99), '999', 'format 999.99 abgerundet');
  eq(f(999.2, true), '1,00 Tsd.', 'format 999.2 aufgerundet'); eq(f(1000), '1,00 Tsd.', 'format 1000'); eq(f(1234), '1,23 Tsd.', 'format 1234');
  eq(f(1239, true), '1,24 Tsd.', 'format 1239 auf'); eq(f(4.5e6), '4,50 Mio.', 'format 4,5 Mio.'); eq(f(999999), '999,99 Tsd.', 'format 999999 ab');
  eq(f(999999, true), '1,00 Mio.', 'format 999999 auf'); eq(f(2.5e9), '2,50 Mrd.', 'format Mrd.'); eq(f(7e12), '7,00 Bio.', 'format Bio.');
  eq(f(1.15e3), '1,15 Tsd.', 'format 1150 Rundungsfehler'); eq(f(NaN), '0', 'format NaN'); eq(f(Infinity), '∞', 'format Infinity');
  eq(f(undefined), '0', 'format undefined'); eq(f(0.7), '0', 'format 0.7 ab'); eq(f(0.2, true), '1', 'format 0.2 auf'); eq(f(-1500), '-1,50 Tsd.', 'format negativ');
  ok(/e\d+$/.test(f(1e40)) && f(1e300).length < 16, 'format riesig: ' + f(1e40));
  let good = true;
  for (let e = 0; e < 60; e += 0.37) { const s = f(Math.pow(10, e)); if (!s || s.includes('NaN') || s.includes('undefined')) good = false; }
  ok(good, 'format ohne NaN/undefined bis 1e60');
  const t = L.formatTime;
  eq(t(0.5), '0,5 s', 'formatTime 0,5 s'); eq(t(12), '12 s', 'formatTime 12 s'); eq(t(185), '3 min 5 s', 'formatTime 3 min 5 s');
  eq(t(7800), '2 h 10 min', 'formatTime 2 h 10 min'); eq(t(120), '2 min', 'formatTime 2 min'); eq(t(0), '0 s', 'formatTime 0');
  eq(t(NaN), '0 s', 'formatTime NaN'); eq(t(-3), '0 s', 'formatTime negativ'); eq(t(Infinity), '∞', 'formatTime Infinity'); eq(t(3600), '1 h', 'formatTime 1 h');
}

// ---------------------------------------------------------------- Fuzzing
function testFuzz() {
  const rnd = mulberry(1234);
  let good = true, steps = 0, why = '';
  const T = () => Math.floor(rnd() * 5) - 1;
  for (let run = 0; run < 30 && good; run++) {
    let s = L.createState();
    s.money = Math.pow(10, rnd() * 14);
    for (let k = 0; k < 1500; k++) {
      steps++;
      const i = Math.floor(rnd() * 14) - 1;
      const a = Math.floor(rnd() * 18);
      const pid = L.PROJECTS[Math.floor(rnd() * 6)]?.id || 'nope';
      if (a === 0) L.build(s, i);
      else if (a === 1) L.upgradeTrack(s, i, T(), Math.floor(rnd() * 30) - 3);
      else if (a === 2) L.hireStaff(s, i);
      else if (a === 3) L.unlockDistrict(s);
      else if (a === 4) L.buyProject(s, pid);
      else if (a === 5) L.arrive(s, i);
      else if (a === 6) L.tapShop(s, i);
      else if (a === 7) L.tick(s, [0.016, 0.1, 1, 5, -1, NaN, 0][Math.floor(rnd() * 7)]);
      else if (a === 8) { const t = T(); const n = L.maxTrackUpgrades(s, i, t); if (n) L.upgradeTrack(s, i, t, n); }
      else if (a === 9) s.money += Math.pow(10, rnd() * 16);
      else if (a === 10 && rnd() < 0.05) { s = L.deserialize(L.serialize(s)); if (!s) { good = false; why = 'deserialize'; break; } }
      else if (a === 11 && rnd() < 0.02) L.applyOffline(s, rnd() * 1e5);
      else if (a === 12) L.setPrice(s, i, Math.floor(rnd() * 5) - 1);
      else if (a === 13) L.startFest(s);
      else if (a === 14) { L.districtRequirements(s); L.festState(s); L.priceAdvice(s, Math.max(0, i)); }
      else if (a === 15) for (let q = 0; q < 20; q++) { for (const ev of L.tick(s, 0.25)) if (ev.type === 'spawn') L.arrive(s, ev.shop); }
      else if (a === 16 && rnd() < 0.05) { s.districts = Math.min(4, s.districts + 1); }
      else if (a === 17) { const t = T(); L.trackPreview(s, i, t, 5); L.nextPerk(s, i, t); }
      const j = Math.max(0, Math.min(11, i));
      for (const fn of [L.arrivalRate, L.serviceTime, L.saleValue, L.staffCost, L.buildCost, L.shopIncome, L.capacity, L.happiness]) { const v = fn(s, j); if (Number.isNaN(v) || v < 0) { good = false; why = fn.name; } }
      for (let t = 0; t < 3; t++) { const v = L.trackCost(s, j, t); if (Number.isNaN(v) || v < 0) { good = false; why = 'trackCost'; } }
      if (!Number.isFinite(L.incomePerSecond(s)) || !Number.isFinite(L.festCost(s)) || !sane(s)) { good = false; why = why || 'sane'; break; }
    }
  }
  ok(good && steps >= 40000, `Fuzz ${steps} Schritte ohne NaN/negative Werte, Invarianten ok ${why}`);
}

// ---------------------------------------------------------------- Exploits (Regression)
// echte Ticks; Kunden kommen wie im Spiel erst nach walk() s Laufweg im Laden an
function runWalk(st, seconds, walk, onStep) {
  const m0 = st.lifetime, pend = [];
  let t = 0;
  while (t < seconds) {
    t += 0.2;
    if (onStep) onStep(st, t);
    for (const ev of L.tick(st, 0.2)) if (ev.type === 'spawn') pend.push({ at: t + walk(), i: ev.shop });
    pend.sort((a, b) => a.at - b.at);
    while (pend.length && pend[0].at <= t) L.arrive(st, pend.shift().i);
  }
  return st.lifetime - m0;
}

function testExploits() {
  const P = L.PRICE_MODES;
  // Preiserhoehung kostet Zufriedenheit, Preissenkung nicht
  const h = L.createState(); h.shops[0].happy = 0.8;
  ok(L.setPrice(h, 0, 0) && h.shops[0].happy === 0.8, 'Preissenkung ohne Zufriedenheitsverlust');
  ok(L.setPrice(h, 0, 2) && near(h.shops[0].happy, 0.8 - L.PRICE_HIKE * (P[2].value / P[0].value - 1)), 'Preiserhoehung senkt Zufriedenheit (PRICE_HIKE)');
  const h2 = h.shops[0].happy;
  ok(L.setPrice(h, 0, 2) && h.shops[0].happy === h2, 'gleiche Preisstufe erneut: keine Strafe');
  h.shops[0].happy = 0.01; L.setPrice(h, 0, 0); L.setPrice(h, 0, 2);
  ok(h.shops[0].happy === 0, 'Preiserhoehung: Zufriedenheit nicht unter 0');
  ok(L.PRICE_HIKE * (P[1].value / P[0].value - 1) < 0.03, 'einzelner Wechsel Guenstig -> Normal kostet kaum etwas');

  // Preis-Ping-Pong (billig anlocken, teuer verkaufen) lohnt sich nicht
  const scen = [
    ['Start', () => L.createState()],
    ['ausgewogen', () => { const x = L.createState(); setTracks(x, 0, 10, 20, 10); x.shops[0].staff = 2; return x; }],
    ['leer', () => { const x = L.createState(); setTracks(x, 0, 0, 0, 40); x.shops[0].staff = 3; return x; }],
    ['Ueberlast', () => { const x = L.createState(); setTracks(x, 0, 0, 60, 0); return x; }],
    ['gesaettigt+leer', () => { const x = L.createState(); setTracks(x, 0, 20, 60, 50); x.shops[0].staff = 3; return x; }]
  ];
  for (const [name, mk] of scen) {
    for (const [wn, walkF] of [['Laufweg 6 s', () => () => 6], ['Laufweg 4-12 s', () => { const r = mulberry(99); return () => 4 + 8 * r(); }]]) {
      let honest = 0;
      for (let m = 0; m < 3; m++) { const x = mk(); L.setPrice(x, 0, m); const w = walkF(); runWalk(x, 600, w); honest = Math.max(honest, runWalk(x, 1200, w)); }
      let best = 0, how = '';
      for (const [a, b] of [[0, 2], [1, 2], [0, 1]]) for (const per of [3, 6, 10, 30]) {
        const x = mk(); L.setPrice(x, 0, a);
        const sw = (st, t) => { const want = Math.floor(t / per) % 2 ? b : a; if (st.shops[0].price !== want) L.setPrice(st, 0, want); };
        const w = walkF(); runWalk(x, 600, w, sw);
        const v = runWalk(x, 1200, w, sw);
        if (v > best) { best = v; how = `${P[a].name}/${P[b].name} alle ${per} s`; }
      }
      info(`Preis-Ping-Pong (${name}, ${wn}): bestes ${best.toFixed(0)} (${how}) vs. beste feste Stufe ${honest.toFixed(0)} = x${(best / honest).toFixed(3)}`);
      // fester Laufweg + sekundengenaues Umschalten ist der theoretische Worst Case (im Spiel streuen die Laufwege)
      const lim = wn === 'Laufweg 6 s' ? 1.1 : 1.05;
      ok(best <= honest * lim, `Preis-Ping-Pong bringt hoechstens +${Math.round((lim - 1) * 100)} % (${name}, ${wn})`);
    }
  }

  // Offline: vorher mit Guenstig Zufriedenheit hochpumpen und kurz vor dem Gehen teurer stellen lohnt nicht
  for (const [name, mk] of scen) {
    let honest = 0, trick = 0;
    for (let m = 0; m < 3; m++) { const x = mk(); L.setPrice(x, 0, m); runReal(x, 1200); honest = Math.max(honest, L.applyOffline(x, 3600)); }
    for (const m of [1, 2]) { const x = mk(); L.setPrice(x, 0, 0); runReal(x, 1200); L.setPrice(x, 0, m); trick = Math.max(trick, L.applyOffline(x, 3600)); }
    ok(trick <= honest * 1.03, `Offline-Trick (Zufriedenheit pumpen, dann teurer) bringt nichts (${name}: x${(trick / honest).toFixed(3)})`);
  }

  // Stadtfest nicht stapelbar, Abklingzeit greift
  const f = L.createState(); f.money = 1e9;
  ok(L.startFest(f) && !L.startFest(f), 'Stadtfest nicht doppelt startbar');
  runReal(f, L.FEST_DURATION + L.FEST_COOLDOWN - 5, 1);
  ok(!L.startFest(f), 'Stadtfest erst nach Abklingzeit wieder');
  runReal(f, 10, 1);
  ok(L.startFest(f), 'Stadtfest nach Abklingzeit wieder moeglich');
}

// ---------------------------------------------------------------- Simulation (greedy-Spieler)
const PHASES = [[0, 600], [600, 3600], [3600, 7200], [7200, 6 * 3600], [6 * 3600, 15 * 3600], [15 * 3600, 30 * 3600], [30 * 3600, 60 * 3600]];

export function makePlayer(st) {
  const ips = () => L.incomePerSecond(st);
  const withShop = (i, mut) => {
    const s = st.shops[i];
    const save = { ...s, tracks: s.tracks.slice() };
    mut(s);
    s.level = s.built ? 1 + s.tracks[0] + s.tracks[1] + s.tracks[2] : 0;
    let v = 0;
    for (let m = 0; m < 3; m++) { s.price = m; v = Math.max(v, ips()); } // mit der danach besten Preisstrategie
    Object.assign(st.shops[i], save);
    return v;
  };
  const withProject = (id, extra) => {
    st.projects[id]++;
    const saved = st.shops.map(s => s.happy);
    if (extra) extra();
    const v = ips();
    st.projects[id]--;
    st.shops.forEach((s, k) => { s.happy = saved[k]; });
    return v;
  };
  function plan() {
    const base = Math.max(ips(), 1e-9);
    const o = [];
    const req = L.districtRequirements(st);
    const needLevel = new Set(), needProj = new Set();
    let reqOk = false;
    if (req) {
      const d = L.DISTRICTS[st.districts], prev = L.DISTRICTS[st.districts - 1];
      const allBuilt = prev.shops.every(i => st.shops[i].built);
      for (const i of prev.shops) if (allBuilt && st.shops[i].level < d.req.level) needLevel.add(i);
      for (const id in d.req.projects) if (L.projectLevel(st, id) < d.req.projects[id]) needProj.add(id);
      reqOk = req.items.every(x => x.done || x.text === 'Geld');
    }
    for (let i = 0; i < 12; i++) {
      const s = st.shops[i];
      if (!s.built) {
        if (L.shopUnlocked(st, i)) {
          const g = withShop(i, x => { x.built = true; x.staff = 1; x.happy = 0.75; x.price = 1; x.tracks = [0, 0, 0]; }) - base;
          const c = L.buildCost(st, i);
          o.push({ kind: 'build', i, cost: c, gain: g, score: c / base + c / Math.max(g, 1e-12) * 0.5, act: () => L.build(st, i) });
        }
        continue;
      }
      for (let t = 0; t < 3; t++) {
        const c = L.trackCost(st, i, t, 1);
        if (!Number.isFinite(c)) continue;
        const g = withShop(i, x => { x.tracks[t]++; }) - base;
        let score = c / base + c / Math.max(g, 1e-12);
        // Stadtteil-Bedingung "jeder Laden mind. Stufe X": jede Stufe zaehlt, auch ohne direkten Ertrag
        if (needLevel.has(i)) score = Math.min(score * 0.5, c / base * 2);
        o.push({ kind: 'track', i, t, cost: c, gain: needLevel.has(i) ? Math.max(g, 1e-9) : g, score, act: () => L.upgradeTrack(st, i, t, 1) });
      }
      const cs = L.staffCost(st, i);
      if (Number.isFinite(cs)) {
        const g = withShop(i, x => { x.staff++; }) - base;
        o.push({ kind: 'staff', i, cost: cs, gain: g, score: cs / base + cs / Math.max(g, 1e-12), act: () => L.hireStaff(st, i) });
      }
    }
    for (const p of L.PROJECTS) {
      const c = L.projectCost(st, p.id);
      if (!Number.isFinite(c)) continue;
      let g;
      if (p.id === 'bank') g = base * 0.03;
      else if (p.id === 'park') g = withProject('park', () => st.shops.forEach(s => { s.happy = Math.min(1, s.happy + p.per); })) - base;
      else g = withProject(p.id) - base;
      let score = c / base + c / Math.max(g, 1e-12);
      if (needProj.has(p.id)) score *= 0.25;
      o.push({ kind: 'project', id: p.id, cost: c, gain: g, score, act: () => L.buyProject(st, p.id) });
    }
    if (req && reqOk) o.push({ kind: 'district', cost: req.cost, gain: Infinity, score: req.cost / base * 0.5, act: () => L.unlockDistrict(st) });
    let best = null, cheapest = Infinity;
    for (const x of o) {
      if (x.gain > 0 && x.kind !== 'district') cheapest = Math.min(cheapest, x.cost);
      if (x.gain > 0 && (!best || x.score < best.score)) best = x;
    }
    // Zwischenkaeufe: kleine Kaeufe, die sich vor dem Erreichen des Sparziels amortisieren
    const fillers = o.filter(x => x.gain > 0 && x.kind !== 'district' && x !== best).sort((a, b) => a.cost / a.gain - b.cost / b.gain);
    return { best, cheapest, fillers };
  }
  function prices() {
    let changed = 0;
    for (let i = 0; i < 12; i++) {
      if (!st.shops[i].built) continue;
      const a = L.priceAdvice(st, i);
      if (a && a.best !== st.shops[i].price) { L.setPrice(st, i, a.best); changed++; }
    }
    return changed;
  }
  function fest() {
    const f = L.festState(st);
    if (!f.ready || st.money < f.cost) return false;
    const b = ips();
    st.fest.left = 1;
    const w = ips();
    st.fest.left = 0;
    if ((w - b) * L.FEST_DURATION > f.cost) return L.startFest(st);
    return false;
  }
  return { plan, prices, fest };
}

export function simulate(opts = {}) {
  const tickEnd = opts.tickEnd ?? 7200, end = opts.end ?? 60 * 3600, dtT = opts.dtTick ?? 0.2, dtE = opts.dtEv ?? 5;
  const st = L.createState();
  const P = makePlayer(st);
  const r = { buys: [], builds: {}, districts: {}, gaps: PHASES.map(() => 0), gapAt: PHASES.map(() => 0), snaps: [], fests: 0, maxCps: 0, priceTime: [0, 0, 0], finite: true, firstBuy: -1, sane: true };
  let t = 0, p = P.plan(), lastPossible = 0, nextPlan = 2, nextPrice = 30, nextSnap = 60;
  const phaseOf = x => { for (let k = 0; k < PHASES.length; k++) if (x < PHASES[k][1]) return k; return PHASES.length - 1; };
  const doBuys = () => {
    let n = 0;
    if (st.money >= p.cheapest) lastPossible = t;
    while (p.best && n < 200) {
      let b = p.best;
      if (st.money < b.cost) {
        const ips = Math.max(L.incomePerSecond(st), 1e-9), wait = (b.cost - st.money) / ips;
        b = p.fillers.find(x => x.cost <= st.money && x.cost <= 0.1 * p.best.cost && x.cost / x.gain < wait);
        if (!b) break;
      }
      const dBefore = st.districts;
      const res = b.act();
      if (!res) break;
      n++;
      r.buys.push({ t, kind: b.kind, i: b.i });
      if (r.firstBuy < 0) r.firstBuy = t;
      if (b.kind === 'build') r.builds[b.i] = t;
      if (st.districts > dBefore) r.districts[st.districts - 1] = t;
      P.prices();
      p = P.plan();
    }
    return n;
  };
  const step = dt => {
    if (st.money >= p.cheapest) lastPossible = t;
    else { const k = phaseOf(t); if (t - lastPossible > r.gaps[k]) { r.gaps[k] = t - lastPossible; r.gapAt[k] = t; } }
    for (let i = 0; i < 12; i++) if (st.shops[i].built) r.priceTime[st.shops[i].price] += dt;
    r.maxCps = Math.max(r.maxCps, L.customersPerSecond(st));
    if (t >= nextSnap) {
      nextSnap += t < 600 ? 60 : t < 3600 ? 600 : t < 7200 ? 1800 : t < 12 * 3600 ? 3600 : 3 * 3600;
      r.snaps.push({ t, money: st.money, ips: L.incomePerSecond(st), cps: L.customersPerSecond(st), d: st.districts, levels: st.shops.map(s => s.level).join('/'), staff: st.shops.map(s => s.staff).join(''), proj: L.PROJECTS.map(q => st.projects[q.id]).join('/'), price: st.shops.map(s => s.built ? 'GNP'[s.price] : '-').join(''), happy: st.shops.filter(s => s.built).map(s => s.happy.toFixed(2)).join('/') });
    }
    if (!Number.isFinite(st.money) || st.money < 0) r.finite = false;
  };
  // Phase 1: echte tick-Simulation
  while (t < tickEnd) {
    t += dtT;
    for (const ev of L.tick(st, dtT)) if (ev.type === 'spawn') L.arrive(st, ev.shop);
    if (t >= nextPrice) { nextPrice += 30; if (P.prices()) p = P.plan(); }
    if (P.fest()) { r.fests++; p = P.plan(); }
    if (t >= nextPlan) { nextPlan += 2; p = P.plan(); }
    doBuys();
    step(dtT);
  }
  // Phase 2: Erwartungswert-Simulation
  for (const s of st.shops) { s.queue = 0; s.progress = 0; s.spawn = 0; }
  while (t < end) {
    t += dtE;
    const sub = 5, h = dtE / sub;
    for (let k = 0; k < sub; k++) {
      st.money = Math.min(L.MAX_MONEY, st.money + L.incomePerSecond(st) * h);
      const tr = st.shops.map((s, i) => s.built ? L.happyTrend(st, i) : 0);
      st.shops.forEach((s, i) => { s.happy = Math.min(1, Math.max(0, s.happy + tr[i] * h)); });
      if (st.fest.left > 0) st.fest.left = Math.max(0, st.fest.left - h);
      st.fest.cooldown = Math.max(0, st.fest.cooldown - h);
      st.playTime += h;
    }
    if (t >= nextPrice) { nextPrice += 60; if (P.prices()) p = P.plan(); }
    if (P.fest()) { r.fests++; p = P.plan(); }
    if (t >= nextPlan) { nextPlan += 60; p = P.plan(); }
    doBuys();
    step(dtE);
  }
  r.st = st;
  r.sane = sane(st);
  return r;
}

const hm = x => (x < 3600 ? (x / 60).toFixed(1) + ' min' : (x / 3600).toFixed(2) + ' h');

function testBalance() {
  const t0 = performance.now();
  const r = simulate();
  const ms = performance.now() - t0;
  const st = r.st;
  info(`Simulation 60 h (2 h echte Ticks + Erwartungswert) in ${(ms / 1000).toFixed(1)} s`);
  const firstMin = r.buys.filter(b => b.t <= 60).length;
  info(`Erster Kauf nach ${r.firstBuy.toFixed(1)} s, Kaeufe in der 1. Minute: ${firstMin}, Zeitpunkte erste 10 Kaeufe: ${r.buys.slice(0, 10).map(b => b.t.toFixed(0) + 's').join(' ')}`);
  info('Bauten: ' + L.SHOPS.map((s, i) => `${s.name} ${r.builds[i] === undefined ? (i ? 'nie' : 'Start') : hm(r.builds[i])}`).join(', '));
  info('Stadtteile: ' + [1, 2, 3].map(d => `${L.DISTRICTS[d].name} ${r.districts[d] === undefined ? 'nie' : hm(r.districts[d])}`).join(', '));
  info('Phasen: ' + PHASES.map(([a, b], k) => { const n = r.buys.filter(x => x.t > a && x.t <= b).length; return `${hm(a)}-${hm(b)}: ${(n / ((b - a) / 3600)).toFixed(1)} Kaeufe/h, max ${r.gaps[k].toFixed(0)} s ohne bezahlbaren Kauf`; }).join(' | '));
  const kinds = {};
  for (const b of r.buys) kinds[b.kind] = (kinds[b.kind] || 0) + 1;
  info('Kaeufe gesamt: ' + JSON.stringify(kinds) + `, Stadtfeste: ${r.fests}`);
  const pt = r.priceTime, ps = pt[0] + pt[1] + pt[2];
  info(`Preisstrategien (Ladenzeit-Anteil): Guenstig ${(100 * pt[0] / ps).toFixed(0)} %, Normal ${(100 * pt[1] / ps).toFixed(0)} %, Premium ${(100 * pt[2] / ps).toFixed(0)} %`);
  for (const s of r.snaps) info(`t=${hm(s.t)} Geld=${L.format(s.money)} Einnahmen/s=${L.format(s.ips)} Kunden/s=${s.cps.toFixed(2)} Stadtteile=${s.d} Stufen=${s.levels} Personal=${s.staff} Projekte(ads/bus/park/school/bank)=${s.proj} Preise=${s.price} Zufr=${s.happy}`);
  info(`Ende: Gesamtstufen ${st.shops.map(s => s.level).join('/')}, Wege ${st.shops.map(s => s.tracks.join(':')).join(' ')}, Projekte ${JSON.stringify(st.projects)}, Kunden unterwegs max ~${(r.maxCps * L.WALK_TIME).toFixed(0)}`);
  const iv = (a, b) => { const x = r.buys.filter(q => q.t > a && q.t <= b); return x.length ? (b - a) / x.length : Infinity; };
  info(`mittlerer Kaufabstand: 0-10 min ${iv(0, 600).toFixed(0)} s, 1-2 h ${iv(3600, 7200).toFixed(0)} s, 6-15 h ${iv(6 * 3600, 15 * 3600).toFixed(0)} s, 30-60 h ${iv(30 * 3600, 60 * 3600).toFixed(0)} s`);
  const H = 3600, B = r.builds, D = r.districts;
  ok(r.firstBuy >= 10 && r.firstBuy <= 25, 'erster Kauf nach 10-25 s');
  ok(firstMin >= 2 && firstMin <= 3, '2-3 Kaeufe in der 1. Minute');
  ok(B[1] >= 180 && B[1] <= 360, 'Bäckerei nach 3-6 min');
  ok(B[2] >= 720 && B[2] <= 1500, 'Eisdiele nach 12-25 min');
  ok(D[1] >= 3600 && D[1] <= 6000, 'Marktviertel nach 60-100 min');
  ok(D[2] >= 5 * H && D[2] <= 9 * H, 'Neustadt nach 5-9 h');
  ok(D[3] >= 15 * H && D[3] <= 28 * H, 'Hafen-City nach 15-28 h');
  ok(B[11] >= 30 * H && B[11] <= 50 * H, 'Raumfahrt-Shop nach 30-50 h');
  const tot = st.shops.reduce((a, s) => a + s.tracks[0] + s.tracks[1] + s.tracks[2], 0);
  ok(tot < 0.8 * 36 * L.TRACK_MAX, `nach 60 h nicht alles ausgebaut (${tot} von ${36 * L.TRACK_MAX} Wege-Stufen)`);
  ok(r.gaps.slice(0, 3).every(g => g <= 180), 'erste 2 h: nie > 3 min ohne bezahlbaren Kauf');
  ok(r.gaps.slice(3).every(g => g <= 600), 'danach: nie > 10 min ohne bezahlbaren Kauf');
  ok(iv(0, 600) < iv(3600, 7200) && iv(3600, 7200) < iv(30 * H, 60 * H), 'Kaufabstaende werden laenger');
  const ipsAt = h => { const s = r.snaps.filter(x => x.t <= h * H).pop(); return s ? s.ips : 0; };
  ok(ipsAt(60) > ipsAt(20) && ipsAt(20) > ipsAt(2) && ipsAt(2) > ipsAt(0.5), 'Einnahmen wachsen ueber die Zeit');
  ok(r.maxCps * L.WALK_TIME <= 66 && 12 * L.ARRIVAL_MAX * L.FEST_CAP * L.WALK_TIME <= 66, 'max. ~60 Kunden gleichzeitig unterwegs (auch beim Fest)');
  ok(r.finite && r.sane && Number.isFinite(L.incomePerSecond(st)), 'Werte endlich, Zustand gueltig nach 60 h');
  ok(pt[0] > 0 && pt[2] > 0, 'Sim nutzt verschiedene Preisstrategien');
  ok(pt[0] >= 0.1 * ps && pt[2] >= 0.01 * ps && pt[1] >= 0.4 * ps, 'Preisstrategien: Guenstig >= 10 %, Premium >= 1 %, Normal >= 40 % der Ladenzeit');
  ok(L.PROJECTS.filter(q => st.projects[q.id] > 0).length >= 3, 'Sim kauft Stadtprojekte');
  ok(r.fests >= 10, 'Sim nutzt Stadtfest');
}

export function runAll(only) {
  out = []; passed = 0; failed = 0;
  const tests = [testApi, testTracks, testBuildStaff, testPrice, testHappy, testProjects, testFest, testDistricts, testTick, testTap, testOffline, testExploits, testSerialize, testFormat, testFuzz, testBalance];
  for (const t of tests) {
    if (only && !only.split(',').includes(t.name)) continue;
    try { t(); } catch (e) { failed++; out.push(`FAIL ${t.name} wirft: ${e && e.stack || e}`); }
  }
  const summary = `RESULT: ${passed} passed, ${failed} failed`;
  out.push(summary);
  return { lines: out, summary, passed, failed };
}
